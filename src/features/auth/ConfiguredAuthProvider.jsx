import { useEffect, useMemo, useState } from 'react';
import { ensureProfile, getProfile } from './accountApi';
import { AuthContext } from './AuthContext';
import { cloudClient } from './cloudClient';
import { configureCloudIssueSync, syncWorkspaceIssues } from '../cloud/cloudIssueSync';
import { configureCloudOfficerSync, syncWorkspaceOfficers } from '../cloud/cloudOfficerSync';
import { configureCloudIssueItemSync, syncWorkspaceIssueItems } from '../cloud/cloudIssueItemSync';
import { configureCloudSettingsSync, syncWorkspaceSettings } from '../cloud/cloudSettingsSync';
import { configureParagraphBankSync, syncParagraphBank } from '../drafting/paragraphBank/paragraphBankSync';
import { configureReferenceLibrarySync, syncReferenceLibrary } from '../cloud/referenceLibrarySync';
import { ensurePlatformWorkspace, listMyWorkspaces } from '../cloud/workspaceApi';
import { clearLocalWorkspaceData, commitLocalWorkspaceScope, prepareLocalWorkspaceScope } from '../cloud/localWorkspaceScope';
import { canEditWorkspace } from '../../utils/accessUtils';

async function synchronizeWorkspace(configuration) {
  await prepareLocalWorkspaceScope(configuration);
  const officers = await syncWorkspaceOfficers(configuration);
  const linkedConfiguration = { ...configuration, officerIdMap: officers.idMap };
  const issues = await syncWorkspaceIssues(linkedConfiguration);
  const items = await syncWorkspaceIssueItems(linkedConfiguration);
  const settings = await syncWorkspaceSettings(linkedConfiguration);
  let paragraphBank;
  let referenceLibrary;
  try {
    paragraphBank = await syncParagraphBank(linkedConfiguration);
  } catch (error) {
    paragraphBank = {
      available: false,
      error: error.message || 'Paragraph Bank synchronization is temporarily unavailable.',
    };
  }
  try { referenceLibrary = await syncReferenceLibrary(linkedConfiguration); } catch (error) { referenceLibrary = { available: false, error: error.message || 'Reference Library synchronization is unavailable.' }; }
  const result = { officers, issues, items, settings, paragraphBank, referenceLibrary, syncedAt: new Date().toISOString() };
  commitLocalWorkspaceScope(configuration);
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('swm:workspace-synced', { detail: result }));
  return result;
}

export default function ConfiguredAuthProvider({ children }) {
  const session = cloudClient.auth.useSession();
  const user = session.data?.user || null;
  const userId = user?.id || '';
  const userEmail = user?.email || '';
  const userName = user?.name || '';
  const [profileState, setProfileState] = useState({ userId: '', profile: null, loading: false, error: '' });
  const [workspaceState, setWorkspaceState] = useState({ userId: '', workspaces: [], workspace: null, loading: false, error: '', syncState: { status: 'idle', error: '', syncedAt: '' } });

  useEffect(() => {
    let active = true;

    if (!userId) {
      setProfileState({ userId: '', profile: null, loading: false, error: '' });
      return undefined;
    }

    const identity = { id: userId, email: userEmail, name: userName };
    setProfileState({ userId, profile: null, loading: true, error: '' });
    ensureProfile(identity)
      .then((profile) => {
        if (active) setProfileState({ userId, profile, loading: false, error: '' });
      })
      .catch((error) => {
        if (active) setProfileState({ userId, profile: null, loading: false, error: error.message || 'Unable to load account access.' });
      });

    return () => {
      active = false;
    };
  }, [userEmail, userId, userName]);

  useEffect(() => {
    let active = true;
    const profile = profileState.userId === userId ? profileState.profile : null;

    if (!userId || profile?.status !== 'active') {
      configureCloudIssueSync(null);
      configureCloudOfficerSync(null);
      configureCloudIssueItemSync(null);
      configureCloudSettingsSync(null);
      configureParagraphBankSync(null);
      configureReferenceLibrarySync(null);
      setWorkspaceState({ userId: '', workspaces: [], workspace: null, loading: false, error: '', syncState: { status: 'idle', error: '', syncedAt: '' } });
      return undefined;
    }

    async function initializeWorkspace() {
      setWorkspaceState((current) => ({ ...current, userId, loading: true, error: '' }));
      try {
        let workspaces = await listMyWorkspaces(userId);
        if (!active) return;
        if (!workspaces.length && profile.role === 'platform_admin') {
          await ensurePlatformWorkspace();
          if (!active) return;
          workspaces = await listMyWorkspaces(userId);
          if (!active) return;
        }
        const workspace = workspaces[0] || null;
        if (workspace) {
          const canEdit = canEditWorkspace(profile, workspace);
          const canManageOfficerDirectory = workspace.membership?.role === 'workspace_admin';
          const onStatus = (syncState) => {
            if (active) setWorkspaceState((current) => ({ ...current, syncState: { error: '', syncedAt: '', ...syncState } }));
          };
          await synchronizeWorkspace({ workspaceId: workspace.id, userId, canEdit, canManageOfficerDirectory, canManageWorkspaceSettings: canManageOfficerDirectory, isWorkspaceAdmin: canManageOfficerDirectory, divisionAccessEnabled: Boolean(workspace.division_access_enabled), onStatus });
          if (!active) return;
        }
        if (active) setWorkspaceState((current) => ({ ...current, userId, workspaces, workspace, loading: false, error: '' }));
      } catch (error) {
        if (active) setWorkspaceState((current) => ({ ...current, userId, loading: false, error: error.message || 'Unable to load workspace access.' }));
      }
    }

    initializeWorkspace();
    return () => {
      active = false;
      configureCloudIssueSync(null);
      configureCloudOfficerSync(null);
      configureCloudIssueItemSync(null);
      configureCloudSettingsSync(null);
      configureParagraphBankSync(null);
      configureReferenceLibrarySync(null);
    };
  }, [profileState.profile, profileState.userId, userId]);

  useEffect(() => {
    const profile = profileState.userId === userId ? profileState.profile : null;
    const workspace =
      workspaceState.userId === userId ? workspaceState.workspace : null;
    if (
      !userId ||
      profile?.status !== 'active' ||
      !workspace?.id ||
      typeof window === 'undefined'
    ) {
      return undefined;
    }

    let checking = false;
    async function revalidateWorkspace() {
      if (checking || document.visibilityState === 'hidden') return;
      checking = true;
      try {
        const workspaces = await listMyWorkspaces(userId);
        const current = workspaces.find((item) => item.id === workspace.id);
        if (
          !current ||
          current.membership?.role !== workspace.membership?.role ||
          current.membership?.status !== workspace.membership?.status
        ) {
          window.location.reload();
        }
      } catch {
        // A temporary network failure must not replace the existing offline view.
      } finally {
        checking = false;
      }
    }

    const interval = window.setInterval(revalidateWorkspace, 60_000);
    window.addEventListener('focus', revalidateWorkspace);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', revalidateWorkspace);
    };
  }, [
    profileState.profile,
    profileState.userId,
    userId,
    workspaceState.userId,
    workspaceState.workspace,
  ]);

  const workspaceId = workspaceState.userId === userId ? workspaceState.workspace?.id : '';
  const [paidScope, setPaidScope] = useState('');
  const scope = workspaceId && userId ? JSON.stringify([workspaceId, userId]) : '';
  useEffect(() => {
    if (!scope) return;
    let active = true;
    let request = 0;
    async function refresh() {
      const sequence = ++request;
      let allowed = false;
      try {
        const result = await cloudClient.rpc('has_paid_ai_access', { target_workspace_id: workspaceId });
        allowed = !result.error && result.data === true;
      } finally {
        if (active && sequence === request) setPaidScope(allowed ? scope : '');
      }
    }
    const check = () => { refresh().catch(() => {}); };
    check();
    window.addEventListener('focus', check);
    const timer = window.setInterval(check, 60000);
    return () => { active = false; window.clearInterval(timer); window.removeEventListener('focus', check); };
  }, [scope, workspaceId]);

  async function refreshProfile() {
    if (!user) return null;
    const profile = await getProfile(user.id);
    setProfileState({ userId: user.id, profile, loading: false, error: '' });
    return profile;
  }

  async function refreshWorkspaces() {
    if (!userId) return [];
    const workspaces = await listMyWorkspaces(userId);
    const workspace = workspaces[0] || null;
    setWorkspaceState((current) => ({ ...current, userId, workspaces, workspace, error: '' }));
    if (workspace) {
      const configuration = { workspaceId: workspace.id, userId, canEdit: canEditWorkspace(profileState.profile, workspace), canManageOfficerDirectory: workspace.membership?.role === 'workspace_admin', canManageWorkspaceSettings: workspace.membership?.role === 'workspace_admin', isWorkspaceAdmin: workspace.membership?.role === 'workspace_admin', divisionAccessEnabled: Boolean(workspace.division_access_enabled), onStatus: (syncState) => setWorkspaceState((current) => ({ ...current, syncState: { error: '', syncedAt: '', ...syncState } })) };
      configureCloudIssueSync(configuration);
      configureCloudOfficerSync(configuration);
      configureCloudIssueItemSync(configuration);
      configureCloudSettingsSync(configuration);
      configureParagraphBankSync(configuration);
      configureReferenceLibrarySync(configuration);
    }
    return workspaces;
  }

  async function syncNow() {
    const workspace = workspaceState.workspace;
    if (!workspace || !userId) return null;
    const configuration = {
      workspaceId: workspace.id,
      userId,
      canEdit: canEditWorkspace(profileState.profile, workspace),
      canManageOfficerDirectory: workspace.membership?.role === 'workspace_admin',
      canManageWorkspaceSettings: workspace.membership?.role === 'workspace_admin',
      isWorkspaceAdmin: workspace.membership?.role === 'workspace_admin',
      divisionAccessEnabled: Boolean(workspace.division_access_enabled),
      onStatus: (syncState) => setWorkspaceState((current) => ({ ...current, syncState: { error: '', syncedAt: '', ...syncState } })),
    };
    return synchronizeWorkspace(configuration);
  }

  async function signOut({ clearLocalData = false } = {}) {
    await cloudClient.auth.signOut();
    if (clearLocalData) await clearLocalWorkspaceData();
  }

  const value = useMemo(() => ({
    mode: 'cloud',
    canUseAI: Boolean(scope && paidScope === scope),
    loading: Boolean(session.isPending || (user && (profileState.loading || profileState.userId !== user.id || (profileState.profile?.status === 'active' && (workspaceState.loading || workspaceState.userId !== user.id))))),
    user,
    profile: profileState.userId === user?.id ? profileState.profile : null,
    workspace: workspaceState.userId === user?.id ? workspaceState.workspace : null,
    workspaces: workspaceState.userId === user?.id ? workspaceState.workspaces : [],
    syncState: workspaceState.syncState,
    isAdmin: profileState.profile?.role === 'platform_admin' && profileState.profile?.status === 'active',
    isWorkspaceAdmin: workspaceState.workspace?.membership?.role === 'workspace_admin',
    canEdit: canEditWorkspace(profileState.profile, workspaceState.workspace),
    error: profileState.error || workspaceState.error,
    refreshProfile,
    refreshWorkspaces,
    syncNow,
    signIn: (credentials) => cloudClient.auth.signIn.email(credentials),
    signUp: (details) => cloudClient.auth.signUp.email(details),
    requestPasswordReset: (details) => cloudClient.auth.requestPasswordReset(details),
    resetPassword: (details) => cloudClient.auth.resetPassword(details),
    signOut,
  }), [profileState, session.isPending, user, workspaceState, paidScope, scope]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
