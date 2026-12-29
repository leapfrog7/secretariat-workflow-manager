import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, BellRing, Bot, Building2, CheckCircle2, Database, Download, HardDrive, LoaderCircle, Pencil, Plus, RefreshCw, Save, ShieldCheck, Trash2, Type, Upload, Users } from 'lucide-react';
import PageHeader from '../components/common/PageHeader';
import LoadingState from '../components/common/LoadingState';
import ErrorState from '../components/common/ErrorState';
import { handleTabListKeyDown } from '../utils/tabKeyboardUtils';
import ConfirmDialog from '../components/common/ConfirmDialog';
import DisclosureSection from '../components/common/DisclosureSection';
import OfficerForm from '../components/officers/OfficerForm';
import GeminiTaskLevelControl from '../components/ai/GeminiTaskLevelControl';
import AIModeControl from '../components/ai/AIModeControl';
import AdaptiveSelect from '../components/common/AdaptiveSelect';
import { useToast } from '../components/common/ToastProvider';
import { APP_NAME, DB_NAME, DB_VERSION, DEFAULT_AI_PREFERENCES, DEFAULT_APPEARANCE_SETTINGS, DEFAULT_LOCAL_AI_SETTINGS, DEFAULT_OFFICE_PROFILE, DEFAULT_REMINDER_SETTINGS, DRAFT_FONT_OPTIONS } from '../constants/issueConstants';
import { getIssueStatistics } from '../db/issueRepository';
import {
  buildBackupPayload,
  downloadBackup,
  formatBytes,
  getBackupStatus,
  getBrowserStorageStatus,
  importDatabase,
  markBackupSuccessful,
  requestPersistentStorage,
  saveBackupToLocalFile,
  validateBackupPayload,
} from '../db/backupService';
import { deleteOfficer, getAllOfficers, getOfficerStatistics, saveOfficer } from '../db/officerRepository';
import { clearDemoIssues, loadDemoIssues } from '../db/seedData';
import { formatDateTime } from '../utils/dateUtils';
import { getSettings, saveSettings } from '../db/database';
import { normalizeLocalAISettings, testLMStudioModel } from '../services/lmStudioClient';
import { normalizeOfficeProfile } from '../utils/governmentDraftUtils';
import { queueCloudSettingsUpsert } from '../features/cloud/cloudSettingsSync';
import { useAuth } from '../features/auth/AuthContext';
import { getCloudAIStatus } from '../services/cloudAIClient';
import { applyTextSize, normalizeTextSize } from '../utils/appearanceUtils';
import PushNotificationSetting from '../components/notifications/PushNotificationSetting';

export default function SettingsPage() {
  const fileRef = useRef(null);
  const tabsRef = useRef(null);
  const { showToast } = useToast();
  const auth = useAuth();
  const canMutateWorkspace = auth.mode !== 'cloud' || auth.isWorkspaceAdmin;
  const [activeTab, setActiveTab] = useState('officers');
  const [state, setState] = useState({
    loading: true,
    busy: '',
    error: '',
    stats: null,
    pendingImport: null,
    confirmClearDemo: false,
    storageStatus: null,
    backupStatus: null,
    fileSystemAccessSupported: false,
    officers: [],
    officerForm: null,
    officerToDelete: null,
    officeProfile: DEFAULT_OFFICE_PROFILE,
    aiSettings: DEFAULT_LOCAL_AI_SETTINGS,
    aiPreferences: DEFAULT_AI_PREFERENCES,
    cloudProviders: [],
    cloudProvidersStatus: 'idle',
    cloudProvidersError: '',
    reminderSettings: DEFAULT_REMINDER_SETTINGS,
    appearance: DEFAULT_APPEARANCE_SETTINGS,
    aiModels: [],
    aiStatus: 'idle',
    aiMessage: '',
  });

  useEffect(() => {
    const active = tabsRef.current?.querySelector('[role="tab"][aria-selected="true"]');
    if (!active) return;
    active.scrollIntoView({
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      block: 'nearest',
      inline: 'nearest',
    });
  }, [activeTab]);

  const load = async () => {
    try {
      const [stats, officerStats, officers, storageStatus, backupStatus, settings] = await Promise.all([
        getIssueStatistics(),
        getOfficerStatistics(),
        getAllOfficers(),
        getBrowserStorageStatus(),
        getBackupStatus(),
        getSettings(),
      ]);
      const appearance = { ...DEFAULT_APPEARANCE_SETTINGS, ...(settings.appearance || {}) };
      applyTextSize(appearance.textSize);
      setState((current) => ({
        ...current,
        loading: false,
        error: '',
        stats,
        officerStats,
        officers,
        storageStatus,
        backupStatus,
        fileSystemAccessSupported: typeof window !== 'undefined' && 'showSaveFilePicker' in window,
        aiSettings: normalizeLocalAISettings(settings.localAI),
        aiPreferences: { ...DEFAULT_AI_PREFERENCES, ...(settings.aiPreferences || {}) },
        reminderSettings: { ...DEFAULT_REMINDER_SETTINGS, ...(settings.reminders || {}) },
        appearance,
        officeProfile: normalizeOfficeProfile(settings.officeProfile),
      }));
    } catch (error) {
      setState((current) => ({ ...current, loading: false, error: error.message }));
    }
  };

  useEffect(() => {
    load();
    window.addEventListener('swm:workspace-synced', load);
    return () => window.removeEventListener('swm:workspace-synced', load);
  }, []);

  const loadCloudProviders = async () => {
    if (!auth.workspace?.id) return;
    setState((current) => ({ ...current, cloudProvidersStatus: 'loading', cloudProvidersError: '' }));
    try {
      const { providers } = await getCloudAIStatus(auth.workspace.id);
      setState((current) => ({ ...current, cloudProviders: providers || [], cloudProvidersStatus: 'ready', cloudProvidersError: '' }));
    } catch (error) {
      setState((current) => ({ ...current, cloudProviders: [], cloudProvidersStatus: 'error', cloudProvidersError: error.message || 'Cloud provider availability could not be loaded.' }));
    }
  };

  useEffect(() => {
    if (!state.loading && auth.canUseAI && activeTab === 'ai' && state.aiPreferences.mode === 'cloud') {
      loadCloudProviders();
    }
  }, [activeTab, auth.workspace?.id, state.aiPreferences.mode, state.loading]);

  const exportData = async () => {
    try {
      setState((current) => ({ ...current, busy: 'export' }));
      const payload = await buildBackupPayload();
      downloadBackup(payload);
      await markBackupSuccessful();
      showToast('JSON backup downloaded.');
      await load();
    } catch (error) {
      showToast(error.message || 'Backup export failed.', 'error');
    } finally {
      setState((current) => ({ ...current, busy: '' }));
    }
  };

  const saveLocalFile = async () => {
    try {
      setState((current) => ({ ...current, busy: 'save-file' }));
      const payload = await buildBackupPayload();
      const result = await saveBackupToLocalFile(payload);
      await markBackupSuccessful();
      showToast(result.usedFallback ? 'File picker is not supported here. JSON backup downloaded instead.' : 'Backup saved to local file.');
      await load();
    } catch (error) {
      if (error.name === 'AbortError') return;
      showToast(error.message || 'Unable to save backup file.', 'error');
    } finally {
      setState((current) => ({ ...current, busy: '' }));
    }
  };

  const requestPersistence = async () => {
    try {
      setState((current) => ({ ...current, busy: 'persist' }));
      const granted = await requestPersistentStorage();
      showToast(granted ? 'Persistent storage granted by the browser.' : 'Persistent storage was not granted by the browser.', granted ? 'success' : 'warning');
      await load();
    } catch (error) {
      showToast(error.message || 'Unable to request persistent storage.', 'error');
    } finally {
      setState((current) => ({ ...current, busy: '' }));
    }
  };

  const chooseImport = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const payload = JSON.parse(await file.text());
      await validateBackupPayload(payload);
      setState((current) => ({ ...current, pendingImport: payload }));
    } catch (error) {
      showToast(error.message || 'Unable to read backup.', 'error');
    } finally {
      event.target.value = '';
    }
  };

  const confirmImport = async () => {
    if (!canMutateWorkspace) {
      showToast('View-only accounts cannot replace workspace data.', 'error');
      return;
    }
    try {
      await validateBackupPayload(state.pendingImport);
      const result = await importDatabase(state.pendingImport);
      showToast(`Imported backup with ${result.imported} Issues and ${result.officersImported || 0} officers.`);
      setState((current) => ({ ...current, pendingImport: null }));
      await load();
    } catch (error) {
      showToast(error.message || 'Import failed.', 'error');
    }
  };

  const loadDemo = async () => {
    if (!canMutateWorkspace) {
      showToast('View-only accounts cannot add demo Issues.', 'error');
      return;
    }
    try {
      setState((current) => ({ ...current, busy: 'demo-load' }));
      const result = await loadDemoIssues();
      showToast(result.loaded ? `Loaded ${result.count} demo Issues.` : 'Demo Issues are already loaded.');
      await load();
    } catch (error) {
      showToast(error.message || 'Unable to load demo Issues.', 'error');
    } finally {
      setState((current) => ({ ...current, busy: '' }));
    }
  };

  const clearDemo = async () => {
    if (!canMutateWorkspace) {
      showToast('View-only accounts cannot remove demo Issues.', 'error');
      return;
    }
    try {
      setState((current) => ({ ...current, busy: 'demo-clear' }));
      const result = await clearDemoIssues();
      showToast(`Cleared ${result.count} demo Issues.`);
      setState((current) => ({ ...current, confirmClearDemo: false }));
      await load();
    } catch (error) {
      showToast(error.message || 'Unable to clear demo Issues.', 'error');
    } finally {
      setState((current) => ({ ...current, busy: '' }));
    }
  };

  const saveOfficerDetails = async (officer) => {
    if (!canMutateWorkspace) {
      showToast('View-only accounts cannot change the officer directory.', 'error');
      return;
    }
    try {
      const saved = await saveOfficer(officer);
      showToast(saved.reusedExisting ? 'That officer is already in the directory.' : officer.id ? 'Officer updated.' : 'Officer added.');
      setState((current) => ({ ...current, officerForm: null }));
      await load();
    } catch (error) {
      showToast(error.message || 'Unable to save officer.', 'error');
      throw error;
    }
  };

  const confirmDeleteOfficer = async () => {
    const officer = state.officerToDelete;
    if (!officer) return;
    try {
      setState((current) => ({ ...current, busy: 'officer-delete' }));
      await deleteOfficer(officer.id);
      const settings = await getSettings();
      await queueCloudSettingsUpsert(settings, 'workspace');
      showToast(`${officer.name} deleted from the officer directory.`);
      setState((current) => ({ ...current, busy: '', officerToDelete: null, officerForm: current.officerForm?.officer?.id === officer.id ? null : current.officerForm }));
      await load();
    } catch (error) {
      setState((current) => ({ ...current, busy: '' }));
      showToast(error.message || 'Unable to delete the officer.', 'error');
    }
  };

  const testLocalAI = async () => {
    try {
      setState((current) => ({ ...current, busy: 'ai-test', aiStatus: 'testing', aiMessage: '' }));
      const result = await testLMStudioModel(state.aiSettings);
      setState((current) => ({
        ...current,
        busy: '',
        aiStatus: 'connected',
        aiMessage: `${result.model.name} is loaded and generated a test response.`,
        aiModels: result.models,
        aiSettings: { ...current.aiSettings, model: result.model.id },
      }));
    } catch (error) {
      setState((current) => ({ ...current, busy: '', aiStatus: 'error', aiMessage: error.message || 'Unable to connect to LM Studio.' }));
    }
  };

  const saveAISettings = async () => {
    try {
      setState((current) => ({ ...current, busy: 'ai-save' }));
      const settings = await getSettings();
      const saved = await saveSettings({
        ...settings,
        localAI: normalizeLocalAISettings(state.aiSettings),
        aiPreferences: { ...DEFAULT_AI_PREFERENCES, ...state.aiPreferences },
      });
      queueCloudSettingsUpsert(saved, 'user').catch(() => {});
      setState((current) => ({ ...current, busy: '', aiSettings: saved.localAI, aiPreferences: saved.aiPreferences }));
      showToast('AI preferences saved.');
    } catch (error) {
      setState((current) => ({ ...current, busy: '' }));
      showToast(error.message || 'Unable to save AI preferences.', 'error');
    }
  };

  const saveReminders = async () => {
    try {
      setState((current) => ({ ...current, busy: 'reminders-save' }));
      const settings = await getSettings();
      const reminders = {
        ...DEFAULT_REMINDER_SETTINGS,
        ...state.reminderSettings,
        upcomingDays: Math.min(30, Math.max(1, Number(state.reminderSettings.upcomingDays) || 7)),
      };
      const saved = await saveSettings({ ...settings, reminders });
      queueCloudSettingsUpsert(saved, 'user').catch(() => {});
      setState((current) => ({ ...current, busy: '', reminderSettings: saved.reminders }));
      showToast('Reminder preferences saved.');
    } catch (error) {
      setState((current) => ({ ...current, busy: '' }));
      showToast(error.message || 'Unable to save reminder preferences.', 'error');
    }
  };

  const selectTextSize = async (textSize) => {
    const previous = state.appearance.textSize;
    const appearance = { textSize: normalizeTextSize(textSize) };
    applyTextSize(appearance.textSize);
    setState((current) => ({ ...current, appearance, busy: 'appearance-save' }));
    try {
      const settings = await getSettings();
      const saved = await saveSettings({ ...settings, appearance });
      queueCloudSettingsUpsert(saved, 'user').catch(() => {});
      setState((current) => ({ ...current, appearance: saved.appearance, busy: '' }));
    } catch (error) {
      applyTextSize(previous);
      setState((current) => ({ ...current, appearance: { textSize: previous }, busy: '' }));
      showToast(error.message || 'Unable to save display preference.', 'error');
    }
  };

  const updateOfficeProfile = (field, value) => {
    setState((current) => ({ ...current, officeProfile: { ...current.officeProfile, [field]: value } }));
  };

  const updateDocumentStyle = (field, value) => {
    setState((current) => ({
      ...current,
      officeProfile: {
        ...current.officeProfile,
        documentStyle: { ...current.officeProfile.documentStyle, [field]: value },
      },
    }));
  };

  const toggleSignatory = (officerId) => {
    setState((current) => {
      const selected = current.officeProfile.authorizedSignatoryIds;
      return {
        ...current,
        officeProfile: {
          ...current.officeProfile,
          authorizedSignatoryIds: selected.includes(officerId) ? selected.filter((id) => id !== officerId) : [...selected, officerId],
        },
      };
    });
  };

  const saveOfficeProfile = async () => {
    if (!canMutateWorkspace) {
      showToast('View-only accounts cannot change the office profile.', 'error');
      return;
    }
    try {
      setState((current) => ({ ...current, busy: 'profile-save' }));
      const settings = await getSettings();
      const saved = await saveSettings({ ...settings, officeProfile: normalizeOfficeProfile(state.officeProfile) });
      await queueCloudSettingsUpsert(saved, 'workspace');
      setState((current) => ({ ...current, busy: '', officeProfile: saved.officeProfile }));
      showToast('Official drafting profile saved.');
    } catch (error) {
      setState((current) => ({ ...current, busy: '' }));
      showToast(error.message || 'Unable to save the drafting profile.', 'error');
    }
  };

  if (state.loading) return <LoadingState message="Loading settings..." variant="settings" />;
  if (state.error) return <ErrorState message={state.error} onRetry={load} />;

  const storage = state.storageStatus;
  const backup = state.backupStatus;
  const canDeleteOfficers = auth.mode !== 'cloud' || auth.isWorkspaceAdmin;
  const tabs = [

    { id: 'officers', label: 'Officers', icon: Users },
    { id: 'profile', label: 'Office profile', icon: Building2 },
    ...(auth.canUseAI ? [{ id: 'ai', label: 'AI settings', icon: Bot }] : []),
    { id: 'reminders', label: 'Reminders', icon: BellRing },
    { id: 'data', label: 'Data & backup', icon: Database },
     { id: 'display', label: 'Display', icon: Type },
  ];

  return (
    <>
      <PageHeader eyebrow="Your workspace" title="Settings" description="Manage each part of your workspace in one clearly separated place." />
      <div className="relative mb-5">
      <nav ref={tabsRef} className="mobile-scroll-strip overflow-x-auto rounded-[var(--swm-radius-lg)] border border-[var(--swm-border)] bg-[var(--swm-surface-muted)] p-1 pr-8 sm:pr-1" aria-label="Settings sections">
        <div className="flex min-w-max gap-1 pr-2 sm:pr-0" role="tablist" onKeyDown={handleTabListKeyDown}>
          {tabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              id={`settings-tab-${id}`}
              type="button"
              role="tab"
              onClick={() => setActiveTab(id)}
              aria-selected={activeTab === id}
              aria-controls="settings-tab-panel"
              tabIndex={activeTab === id ? 0 : -1}
              className={`inline-flex h-10 items-center gap-2 rounded-[var(--swm-radius-sm)] border px-3 text-sm font-semibold transition-colors ${activeTab === id ? 'border-[var(--swm-border)] bg-white text-teal-800 shadow-[var(--swm-shadow-xs)]' : 'border-transparent text-slate-500 hover:bg-white/60 hover:text-slate-800'}`}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          ))}
        </div>
      </nav>
      <span className="pointer-events-none absolute inset-y-px right-px w-9 rounded-r-[var(--swm-radius-lg)] bg-gradient-to-r from-transparent to-[var(--swm-surface-muted)] sm:hidden" aria-hidden="true" />
      </div>
      <div id="settings-tab-panel" role="tabpanel" aria-labelledby={`settings-tab-${activeTab}`} tabIndex={0}>
        {activeTab === 'display' && <section className="surface rounded-md border-t-4 border-t-teal-600 p-4 sm:p-5">
          <div className="flex items-start gap-3 border-b border-slate-200 pb-4">
            <Type className="mt-0.5 h-5 w-5 shrink-0 text-teal-700" aria-hidden="true" />
            <div>
              <h2 className="text-base font-semibold text-slate-950">Text size</h2>
              <p className="mt-1 text-sm leading-6 text-slate-600">Choose a comfortable reading size. The setting applies across the application and follows your account.</p>
            </div>
          </div>
          <fieldset className="mt-4">
            <legend className="sr-only">Application text size</legend>
            <div className="grid grid-cols-3 gap-2" role="group" aria-label="Application text size">
              {[
                { value: 'small', label: 'Small', sampleClass: 'text-xs' },
                { value: 'normal', label: 'Normal', sampleClass: 'text-sm' },
                { value: 'large', label: 'Large', sampleClass: 'text-base' },
              ].map((option) => {
                const selected = state.appearance.textSize === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={selected}
                    disabled={state.busy === 'appearance-save'}
                    onClick={() => selectTextSize(option.value)}
                    className={`flex min-h-20 flex-col items-center justify-center gap-1 rounded-md border px-2 py-3 transition-colors disabled:cursor-wait disabled:opacity-70 ${selected ? 'border-teal-600 bg-teal-50 text-teal-900 ring-1 ring-teal-600' : 'border-slate-300 bg-white text-slate-700 hover:border-teal-300 hover:bg-teal-50/50'}`}
                  >
                    <span className={`${option.sampleClass} font-semibold`}>Aa</span>
                    <span className="text-xs font-semibold">{option.label}</span>
                  </button>
                );
              })}
            </div>
            <p className="mt-3 text-xs leading-5 text-slate-500">Browser zoom and operating-system accessibility settings continue to work with this preference.</p>
          </fieldset>
        </section>}

        {activeTab === 'officers' && <section className="surface rounded-md border-t-4 border-t-teal-600 p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-950">Officers</h2>
              <p className="mt-1 text-sm text-slate-600">These names appear when an Issue is allocated.</p>
            </div>
            {!state.officerForm && canMutateWorkspace && (
              <button type="button" onClick={() => setState((current) => ({ ...current, officerForm: { mode: 'new', officer: null } }))} className="inline-flex h-10 items-center gap-2 rounded-md bg-teal-700 px-3 text-sm font-semibold text-white shadow-sm hover:bg-teal-800">
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add officer
              </button>
            )}
          </div>
          {state.officerForm && (
            <div className="mt-4">
              <OfficerForm key={state.officerForm.officer?.id || 'new'} initialOfficer={state.officerForm.officer} onSubmit={saveOfficerDetails} onCancel={() => setState((current) => ({ ...current, officerForm: null }))} />
            </div>
          )}
          <div className="mt-4 divide-y divide-slate-200 border-y border-slate-200">
            {state.officers.map((officer) => (
              <div key={officer.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium text-slate-900">{officer.name}</div>
                  {(officer.designation || !officer.isActive) && <div className="mt-0.5 text-xs text-slate-500">{officer.designation}{officer.designation && !officer.isActive ? ' - ' : ''}{!officer.isActive ? 'Inactive' : ''}</div>}
                </div>
                {canMutateWorkspace && <div className="flex shrink-0 items-center gap-1">
                  <button type="button" title="Edit officer" onClick={() => setState((current) => ({ ...current, officerForm: { mode: 'edit', officer } }))} className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-slate-300 text-slate-600 transition-colors hover:border-teal-300 hover:bg-teal-50 hover:text-teal-800">
                    <span className="sr-only">Edit {officer.name}</span>
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button type="button" title={canDeleteOfficers ? 'Delete officer' : 'Only a Workspace manager can delete cloud officers'} disabled={!canDeleteOfficers} onClick={() => setState((current) => ({ ...current, officerToDelete: officer }))} className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-slate-300 text-slate-500 transition-colors hover:border-red-300 hover:bg-red-50 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-40">
                    <span className="sr-only">Delete {officer.name}</span>
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>}
              </div>
            ))}
            {!state.officers.length && <p className="py-4 text-sm text-slate-500">No officers added.</p>}
          </div>
          {!canDeleteOfficers && <p className="mt-3 text-xs text-slate-500">Workspace officers can be edited here. Permanent deletion is limited to Workspace managers.</p>}
        </section>}

        {activeTab === 'profile' && <section className="surface rounded-md border-t-4 border-t-amber-500 p-4">
          <div className="flex items-start gap-2">
            <Building2 className="mt-0.5 h-5 w-5 text-amber-700" aria-hidden="true" />
            <div><h2 className="text-sm font-bold text-slate-950">Official drafting profile</h2><p className="mt-1 text-xs leading-5 text-slate-500">Office identity and officers authorized to sign generated communications.</p></div>
          </div>
          {!canMutateWorkspace && <p className="mt-3 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600">You can view this shared profile. Only a Workspace manager can change official identity, signatories and document defaults.</p>}
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <ProfileInput disabled={!canMutateWorkspace} label="Government heading" value={state.officeProfile.governmentName} onChange={(value) => updateOfficeProfile('governmentName', value)} />
            <ProfileInput disabled={!canMutateWorkspace} label="Government heading (Hindi transliteration)" value={state.officeProfile.governmentHindiName} onChange={(value) => updateOfficeProfile('governmentHindiName', value)} />
            <ProfileInput disabled={!canMutateWorkspace} label="Ministry" value={state.officeProfile.ministry} onChange={(value) => updateOfficeProfile('ministry', value)} />
            <ProfileInput disabled={!canMutateWorkspace} label="Department" value={state.officeProfile.department} onChange={(value) => updateOfficeProfile('department', value)} />
            <ProfileInput disabled={!canMutateWorkspace} label="Department (Hindi transliteration)" value={state.officeProfile.departmentHindiName} onChange={(value) => updateOfficeProfile('departmentHindiName', value)} />
            <ProfileInput disabled={!canMutateWorkspace} label="Division" value={state.officeProfile.division} onChange={(value) => updateOfficeProfile('division', value)} />
            <ProfileInput disabled={!canMutateWorkspace} label="Section" value={state.officeProfile.section} onChange={(value) => updateOfficeProfile('section', value)} />
            <ProfileInput disabled={!canMutateWorkspace} label="Place of issue" value={state.officeProfile.placeOfIssue} onChange={(value) => updateOfficeProfile('placeOfIssue', value)} />
            <label className="block sm:col-span-2 lg:col-span-3"><span className="mb-1 block text-sm font-medium text-slate-700">Office address <span className="font-normal text-slate-500">(optional)</span></span><textarea disabled={!canMutateWorkspace} rows={2} value={state.officeProfile.officeAddress} onChange={(event) => updateOfficeProfile('officeAddress', event.target.value)} className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm leading-5 text-slate-900 disabled:bg-slate-100 disabled:text-slate-600" /></label>
            <label className="block sm:col-span-2 lg:col-span-3"><span className="mb-1 block text-sm font-medium text-slate-700">House-style drafting notes <span className="font-normal text-slate-500">(optional)</span></span><textarea disabled={!canMutateWorkspace} rows={3} value={state.officeProfile.houseStyleNotes} onChange={(event) => updateOfficeProfile('houseStyleNotes', event.target.value)} placeholder="Example: Refer to the Ministry as this Ministry; use concise numbered paragraphs." className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm leading-5 text-slate-900 disabled:bg-slate-100 disabled:text-slate-600" /><span className="mt-1 block text-xs text-slate-500">Applied to the prose while the standard communication structure remains fixed.</span></label>
          </div>
          <fieldset className="mt-5 border-t border-slate-200 pt-4">
            <legend className="pr-2 text-sm font-semibold text-slate-800">Authorized signatories</legend>
            <p className="mt-1 text-xs text-slate-500">Only selected active officers will be offered in the drafting workspace.</p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {state.officers.filter((officer) => officer.isActive).map((officer) => (
                <label key={officer.id} className="flex cursor-pointer items-start gap-3 rounded-md border border-slate-200 bg-white px-3 py-3 hover:border-amber-300 hover:bg-amber-50">
                  <input disabled={!canMutateWorkspace} type="checkbox" checked={state.officeProfile.authorizedSignatoryIds.includes(officer.id)} onChange={() => toggleSignatory(officer.id)} className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-teal-700 disabled:cursor-not-allowed" />
                  <span className="min-w-0"><span className="block truncate text-sm font-medium text-slate-900">{officer.name}</span><span className="mt-0.5 block text-xs text-slate-500">{officer.designation || 'Designation not set'}</span></span>
                </label>
              ))}
              {!state.officers.some((officer) => officer.isActive) && <p className="text-sm text-slate-500 sm:col-span-2 lg:col-span-3">Add an active officer above before choosing signatories.</p>}
            </div>
          </fieldset>
          <fieldset className="mt-5 border-t border-slate-200 pt-4">
            <legend className="pr-2 text-sm font-semibold text-slate-800">Default document style</legend>
            <p className="mt-1 text-xs text-slate-500">Applied to new drafts and retained with each saved version. Template-controlled alignment and bold treatment remain fixed.</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
              <AdaptiveSelect
                label="Font"
                value={state.officeProfile.documentStyle.fontFamily}
                onChange={(value) => updateDocumentStyle('fontFamily', value)}
                options={DRAFT_FONT_OPTIONS}
                includeBlank={false}
                disabled={!canMutateWorkspace}
              />
              <AdaptiveSelect
                label="Font size"
                value={String(state.officeProfile.documentStyle.fontSize)}
                onChange={(value) => updateDocumentStyle('fontSize', Number(value))}
                options={[10, 11, 12, 13, 14].map(String)}
                includeBlank={false}
                disabled={!canMutateWorkspace}
              />
              <AdaptiveSelect
                label="Line spacing"
                value={String(state.officeProfile.documentStyle.lineSpacing)}
                onChange={(value) => updateDocumentStyle('lineSpacing', Number(value))}
                options={['1', '1.15', '1.5']}
                includeBlank={false}
                disabled={!canMutateWorkspace}
              />
              <AdaptiveSelect
                label="After paragraph"
                value={String(state.officeProfile.documentStyle.paragraphSpacing)}
                onChange={(value) => updateDocumentStyle('paragraphSpacing', Number(value))}
                options={[0, 6, 8, 12].map((value) => ({ value: String(value), label: `${value} pt` }))}
                includeBlank={false}
                disabled={!canMutateWorkspace}
              />
              <AdaptiveSelect
                label="Margins"
                value={state.officeProfile.documentStyle.margins}
                onChange={(value) => updateDocumentStyle('margins', value)}
                options={[{ value: 'standard', label: 'Normal (2.54 cm)' }, { value: 'narrow', label: 'Narrow (1.27 cm)' }]}
                includeBlank={false}
                disabled={!canMutateWorkspace}
              />
              <AdaptiveSelect
                label="Recipient indent"
                value={state.officeProfile.documentStyle.recipientIndent || 'standard'}
                onChange={(value) => updateDocumentStyle('recipientIndent', value)}
                options={[
                  { value: 'none', label: 'None' },
                  { value: 'small', label: 'Small' },
                  { value: 'standard', label: 'Standard' },
                  { value: 'wide', label: 'Wide' },
                ]}
                includeBlank={false}
                disabled={!canMutateWorkspace}
              />
            </div>
          </fieldset>
          {canMutateWorkspace && <div className="mt-4 flex justify-end"><button type="button" onClick={saveOfficeProfile} disabled={state.busy === 'profile-save'} className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-md bg-teal-700 px-4 text-sm font-semibold text-white shadow-sm hover:bg-teal-800 disabled:bg-slate-400 sm:h-10 sm:w-auto">{state.busy === 'profile-save' ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}{state.busy === 'profile-save' ? 'Saving profile...' : 'Save drafting profile'}</button></div>}
        </section>}

        {auth.canUseAI && activeTab === 'ai' && <section className="surface rounded-md border-t-4 border-t-cyan-600 p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2"><Bot className="h-5 w-5 text-cyan-700" /><h2 className="text-sm font-semibold text-slate-950">AI drafting</h2></div>
              <p className="mt-1 text-sm text-slate-600">Choose whether drafting runs on this computer or through an approved workspace provider.</p>
            </div>
            {state.aiPreferences.mode === 'local' && <AIStatus status={state.aiStatus} />}
          </div>
          <div className="mt-4"><AIModeControl value={state.aiPreferences.mode} cloudDisabled={!auth.workspace} onChange={(mode) => setState((current) => ({ ...current, aiPreferences: { ...current.aiPreferences, mode } }))} /></div>

          {state.aiPreferences.mode === 'local' ? <>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="block"><span className="mb-1 block text-sm font-medium text-slate-700">Server connection</span><input value={state.aiSettings.baseUrl} onChange={(event) => setState((current) => ({ ...current, aiStatus: 'idle', aiMessage: '', aiSettings: { ...current.aiSettings, baseUrl: event.target.value } }))} className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900" /></label>
              <AdaptiveSelect label="Model" value={state.aiSettings.model} onChange={(model) => setState((current) => ({ ...current, aiStatus: 'idle', aiMessage: '', aiSettings: { ...current.aiSettings, model } }))} includeBlank={false} options={(state.aiModels.length ? state.aiModels : [{ id: state.aiSettings.model, name: state.aiSettings.model, loaded: null }]).map((model) => ({ value: model.id, label: `${model.name}${model.params ? ` (${model.params})` : ''}${model.loaded === true ? ' - loaded' : model.loaded === false ? ' - not loaded' : ''}` }))} />
            </div>
            {state.aiMessage && <p className={`mt-3 text-sm ${state.aiStatus === 'error' ? 'text-red-700' : 'text-emerald-700'}`}>{state.aiMessage}</p>}
            {typeof window !== 'undefined' && window.location.hostname.endsWith('github.io') && <p className="mt-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-900">On the hosted app, start LM Studio locally with <code className="font-mono font-semibold">lms server start --cors</code>, load a model, then test this connection. Your browser may ask for permission to access localhost.</p>}
          </> : <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {state.cloudProvidersStatus === 'loading' && <div className="flex items-center gap-2 rounded-md border border-cyan-200 bg-cyan-50 px-3 py-3 text-sm text-cyan-900 sm:col-span-2"><LoaderCircle className="h-4 w-4 animate-spin" />Checking available cloud providers...</div>}
            {state.cloudProvidersStatus === 'error' && <div className="flex flex-col gap-3 rounded-md border border-red-200 bg-red-50 px-3 py-3 text-sm text-red-800 sm:col-span-2 sm:flex-row sm:items-center sm:justify-between"><span>{state.cloudProvidersError}</span><button type="button" onClick={loadCloudProviders} className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-md border border-red-300 bg-white px-3 text-xs font-semibold text-red-800 hover:bg-red-100"><RefreshCw className="h-4 w-4" />Retry connection</button></div>}
            {['gemini', 'openai'].map((providerId) => {
              const provider = state.cloudProviders.find((item) => item.provider === providerId);
              const selected = state.aiPreferences.cloudProvider === providerId;
              return <button key={providerId} type="button" disabled={!provider?.enabled || !provider?.keyConfigured} onClick={() => setState((current) => ({ ...current, aiPreferences: { ...current.aiPreferences, cloudProvider: providerId } }))} className={`flex min-h-20 items-center justify-between gap-3 rounded-md border px-4 py-3 text-left disabled:cursor-not-allowed disabled:opacity-55 ${selected ? 'border-cyan-500 bg-cyan-50' : 'border-slate-200 bg-white'}`}><span><span className="block text-sm font-semibold text-slate-900">{providerId === 'gemini' ? 'Gemini' : 'OpenAI'}</span><span className="mt-1 block text-xs text-slate-500">{providerId === 'gemini' ? 'Choose task complexity below' : provider?.model || 'Not configured by an administrator'}</span></span><span className={`text-xs font-semibold ${provider?.enabled && provider?.keyConfigured ? 'text-emerald-700' : 'text-slate-500'}`}>{provider?.enabled && provider?.keyConfigured ? 'Available' : 'Unavailable'}</span></button>;
            })}
            {state.aiPreferences.cloudProvider === 'gemini' && (
              <div className="rounded-md border border-slate-200 bg-slate-50 p-3 sm:col-span-2">
                <GeminiTaskLevelControl
                  value={state.aiPreferences.geminiTaskLevel}
                  onChange={(value) => setState((current) => ({ ...current, aiPreferences: { ...current.aiPreferences, geminiTaskLevel: value } }))}
                />
                <p className="mt-2 text-xs leading-5 text-slate-500">Moderate suits most official communication. Simple is faster for routine work; Hard uses stronger reasoning and may take longer or consume more paid tokens later.</p>
              </div>
            )}
            <p className="text-xs leading-5 text-slate-500 sm:col-span-2">Cloud providers are controlled by Workspace managers. The provider API key remains on the server and is never sent to this browser.</p>
          </div>}
          <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            {state.aiPreferences.mode === 'local' && <button type="button" onClick={testLocalAI} disabled={state.busy === 'ai-test'} className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-md border border-cyan-200 bg-cyan-50 px-3 text-sm font-semibold text-cyan-900 hover:bg-cyan-100 disabled:opacity-60 sm:w-auto">{state.busy === 'ai-test' ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}{state.busy === 'ai-test' ? 'Testing...' : 'Test connection'}</button>}
            <button type="button" onClick={saveAISettings} disabled={state.busy === 'ai-save'} className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-md bg-teal-700 px-3 text-sm font-semibold text-white hover:bg-teal-800 disabled:bg-slate-400 sm:w-auto">{state.busy === 'ai-save' ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}{state.busy === 'ai-save' ? 'Saving preference...' : 'Save AI preference'}</button>
          </div>
        </section>}

        {activeTab === 'reminders' && <section className="surface rounded-md border-t-4 border-t-rose-600 p-4">
          <div className="flex items-start gap-2">
            <BellRing className="mt-0.5 h-5 w-5 text-rose-700" aria-hidden="true" />
            <div><h2 className="text-sm font-bold text-slate-950">Reminders and digests</h2><p className="mt-1 text-xs leading-5 text-slate-500">Choose how this account is notified about scheduled returns and deadlines.</p></div>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <ReminderToggle label="In-app notifications" description="Show reminders in the notification inbox." checked={state.reminderSettings.inAppEnabled} onChange={(value) => setState((current) => ({ ...current, reminderSettings: { ...current.reminderSettings, inAppEnabled: value } }))} />
            <ReminderToggle label="Email notifications" description="Send reminders to the signed-in email when server email delivery is configured." checked={state.reminderSettings.emailEnabled} onChange={(value) => setState((current) => ({ ...current, reminderSettings: { ...current.reminderSettings, emailEnabled: value } }))} />
            <PushNotificationSetting />
          </div>
          <div className="mt-4 grid gap-4 border-t border-slate-200 pt-4 sm:grid-cols-2">
            <label className="block"><span className="mb-1 block text-sm font-medium text-slate-700">Upcoming deadline window</span><div className="flex items-center gap-2"><input type="number" min="1" max="30" value={state.reminderSettings.upcomingDays} onChange={(event) => setState((current) => ({ ...current, reminderSettings: { ...current.reminderSettings, upcomingDays: event.target.value } }))} className="h-10 w-24 rounded-md border border-slate-300 bg-white px-3 text-sm tabular-nums text-slate-900" /><span className="text-sm text-slate-500">days</span></div></label>
            <fieldset><legend className="mb-1 text-sm font-medium text-slate-700">Workload digest</legend><div className="inline-flex rounded-md border border-slate-300 bg-white p-1">{[['none', 'None'], ['weekly', 'Weekly'], ['monthly', 'Monthly']].map(([value, label]) => <button key={value} type="button" onClick={() => setState((current) => ({ ...current, reminderSettings: { ...current.reminderSettings, digestFrequency: value } }))} className={`h-8 rounded px-3 text-xs font-semibold ${state.reminderSettings.digestFrequency === value ? 'bg-[#17333b] text-white' : 'text-slate-600 hover:bg-slate-100'}`}>{label}</button>)}</div></fieldset>
          </div>
          <div className="mt-4 flex justify-end"><button type="button" onClick={saveReminders} disabled={state.busy === 'reminders-save'} className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-md bg-teal-700 px-4 text-sm font-semibold text-white hover:bg-teal-800 disabled:bg-slate-400 sm:h-10 sm:w-auto">{state.busy === 'reminders-save' ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}{state.busy === 'reminders-save' ? 'Saving reminders...' : 'Save reminders'}</button></div>
        </section>}

        {activeTab === 'data' && <DisclosureSection title="Data and backup" description="Storage, backup, restore and demo data.">
          <div className="grid gap-4 lg:grid-cols-2">
        <section className="border-b border-slate-200 pb-5">
          <div className="mb-3 flex items-center gap-2">
            <Database className="h-4 w-4 text-blue-700" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-slate-950">Database information</h2>
          </div>
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <Info label="Total Issues" value={state.stats.total} />
            <Info label="Unarchived Issues" value={state.stats.active} />
            <Info label="Archived Issues" value={state.stats.archived} />
            <Info label="Completed Issues" value={state.stats.completed} />
            <Info label="Demo Issues" value={state.stats.demo} />
            <Info label="Officers" value={state.officerStats.total} />
            <Info label="Active Officers" value={state.officerStats.active} />
            <Info label="Database name" value={DB_NAME} />
            <Info label="Schema version" value={DB_VERSION} />
            <Info label="Application" value={APP_NAME} />
          </dl>
        </section>

        <section className="border-b border-slate-200 pb-5">
          <div className="mb-3 flex items-center gap-2">
            <HardDrive className="h-4 w-4 text-blue-700" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-slate-950">Browser storage</h2>
          </div>
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <Info label="Persistent storage" value={!storage?.supported ? 'Not supported' : storage.persisted ? 'Granted' : 'Not granted'} />
            <Info label="Estimated usage" value={formatBytes(storage?.usage)} />
            <Info label="Estimated quota" value={formatBytes(storage?.quota)} />
          </dl>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={requestPersistence}
              disabled={!storage?.supported || storage.persisted || state.busy === 'persist'}
              className="inline-flex items-center gap-2 rounded-md border border-slate-300 px-3 py-2 text-sm font-medium hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {state.busy === 'persist' ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" aria-hidden="true" />}
              {state.busy === 'persist' ? 'Requesting...' : storage?.persisted ? 'Persistence granted' : 'Request persistence'}
            </button>
          </div>
          <p className="mt-3 text-sm text-slate-600">
            Persistent storage reduces the chance of automatic browser eviction. It does not protect against deliberate clearing of site data, so external backups are required for recovery.
          </p>
        </section>

        <section className="border-b border-slate-200 pb-5 lg:col-span-2">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-950">Backup and restore</h2>
              <p className="mt-1 text-sm text-slate-600">Backups include all Issues, officers and related local data.</p>
            </div>
            <StatusPill warning={backup?.backupWarning} />
          </div>

          <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
            <Info label="Last successful backup" value={backup?.lastBackupText || 'No successful backup recorded'} />
            <Info label="Backup date" value={formatDateTime(backup?.lastBackupAt)} />
            <Info label="Local file save" value={state.fileSystemAccessSupported ? 'Supported' : 'Falls back to download'} />
          </dl>

          {backup?.backupWarning ? (
            <div className="mt-4 flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <p>No recent external backup is recorded. Create a JSON backup now and keep it outside the browser.</p>
            </div>
          ) : null}

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={exportData}
              disabled={state.busy === 'export'}
              className="inline-flex items-center gap-2 rounded-md border border-slate-300 px-3 py-2 text-sm font-medium hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {state.busy === 'export' ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" aria-hidden="true" />}
              {state.busy === 'export' ? 'Preparing backup...' : 'Download JSON backup'}
            </button>
            <button
              type="button"
              onClick={saveLocalFile}
              disabled={state.busy === 'save-file'}
              className="inline-flex items-center gap-2 rounded-md border border-slate-300 px-3 py-2 text-sm font-medium hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {state.busy === 'save-file' ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" aria-hidden="true" />}
              {state.busy === 'save-file' ? 'Saving backup...' : 'Save backup to local file'}
            </button>
            <button type="button" disabled={!canMutateWorkspace} onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-2 rounded-md border border-slate-300 px-3 py-2 text-sm font-medium hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50">
              <Upload className="h-4 w-4" aria-hidden="true" />
              Import JSON
            </button>
            <input ref={fileRef} type="file" accept="application/json,.json" onChange={chooseImport} className="hidden" />
          </div>
          <p className="mt-3 text-sm text-slate-600">Importing a backup replaces all current Issues after confirmation.</p>
        </section>

        <section className="lg:col-span-2">
          <h2 className="text-sm font-semibold text-slate-950">Demo data</h2>
          <p className="mt-1 text-sm text-slate-600">Demo Issues are fictional and loaded only from this page.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={loadDemo} disabled={!canMutateWorkspace || state.busy === 'demo-load'} className="inline-flex items-center justify-center gap-2 rounded-md bg-teal-700 px-3 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-70">
              {state.busy === 'demo-load' && <LoaderCircle className="h-4 w-4 animate-spin" />}{state.busy === 'demo-load' ? 'Loading demo Issues...' : 'Load demo Issues'}
            </button>
            <button type="button" disabled={!canMutateWorkspace} onClick={() => setState((current) => ({ ...current, confirmClearDemo: true }))} className="inline-flex items-center gap-2 rounded-md border border-red-300 px-3 py-2 text-sm font-medium text-red-800 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50">
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              Clear demo data
            </button>
          </div>
        </section>
          </div>
        </DisclosureSection>}
      </div>

      <ConfirmDialog
        open={Boolean(state.officerToDelete)}
        title="Delete officer?"
        message={state.officerToDelete ? `${state.officerToDelete.name} will be removed from the directory and cleared from current assignments. Historical milestone text will remain intact.` : ''}
        confirmLabel={state.busy === 'officer-delete' ? 'Deleting...' : 'Delete officer'}
        destructive
        onCancel={() => setState((current) => ({ ...current, officerToDelete: null }))}
        onConfirm={confirmDeleteOfficer}
      />
      <ConfirmDialog
        open={Boolean(state.pendingImport)}
        title="Import backup?"
        message="This will replace the current local database with the selected backup file."
        confirmLabel="Import and replace"
        destructive
        onCancel={() => setState((current) => ({ ...current, pendingImport: null }))}
        onConfirm={confirmImport}
      />
      <ConfirmDialog
        open={state.confirmClearDemo}
        title="Clear demo data?"
        message="Only Issues marked as demo data will be permanently removed."
        confirmLabel="Clear demo data"
        destructive
        onCancel={() => setState((current) => ({ ...current, confirmClearDemo: false }))}
        onConfirm={clearDemo}
      />
    </>
  );
}

function StatusPill({ warning }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
        warning ? 'bg-amber-50 text-amber-800 ring-1 ring-amber-200' : 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'
      }`}
    >
      {warning ? <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" /> : <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}
      {warning ? 'Backup needed' : 'Backup current'}
    </span>
  );
}

function Info({ label, value }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="mt-1 break-words text-sm font-medium text-slate-900">{value}</dd>
    </div>
  );
}

function ProfileInput({ label, value, onChange, disabled = false }) {
  return <label className="block"><span className="mb-1 block text-sm font-medium text-slate-700">{label}</span><input disabled={disabled} value={value || ''} onChange={(event) => onChange(event.target.value)} className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 disabled:bg-slate-100 disabled:text-slate-600" /></label>;
}

function ReminderToggle({ label, description, checked, onChange }) {
  return (
    <div className="flex items-start justify-between gap-4 rounded-md border border-slate-200 bg-slate-50 px-3 py-3">
      <div><div className="text-sm font-semibold text-slate-900">{label}</div><p className="mt-1 text-xs leading-5 text-slate-500">{description}</p></div>
      <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} className={`relative mt-0.5 h-6 w-11 shrink-0 overflow-hidden rounded-full transition-colors ${checked ? 'bg-teal-700' : 'bg-slate-300'}`}><span className={`absolute left-1 top-1 h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${checked ? 'translate-x-5' : 'translate-x-0'}`} /></button>
    </div>
  );
}

function AIStatus({ status }) {
  const label = status === 'connected' ? 'Connected' : status === 'testing' ? 'Testing' : status === 'error' ? 'Unavailable' : 'Not tested';
  return <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${status === 'connected' ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200' : status === 'error' ? 'bg-red-50 text-red-800 ring-1 ring-red-200' : 'bg-slate-100 text-slate-600'}`}>{label}</span>;
}
