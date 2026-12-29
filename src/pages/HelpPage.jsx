import { useAuth } from '../features/auth/AuthContext';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BellRing,
  Bot,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Cloud,
  Database,
  FilePlus2,
  FileText,
  HardDrive,
  History,
  MessageSquareText,
  Settings,
  ShieldCheck,
  Users,
} from 'lucide-react';
import PageHeader from '../components/common/PageHeader';

const sections = [
  ['Start here', 'start'],
  ['Account and workspace', 'access'],
  ['Create an Issue', 'create'],
  ['Issues register', 'issues'],
  ['Reports', 'reports'],
  ['Issue workspace', 'workspace'],
  ['Periodic work', 'periodic'],
  ['Reminders', 'reminders'],
  ['Settings', 'settings'],
  ['AI drafting', 'ai'],
  ['Local LLM', 'local-ai'],
  ['Data and sync', 'data'],
  ['Cloud AI', 'api'],
];

export default function HelpPage() {
  const { canUseAI } = useAuth();
  const scrollToTopic = (id) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <>
      <PageHeader title="How to use" description="A practical guide to access, Issue management, official records and data safety." />

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[220px_minmax(0,1fr)]">
        <nav className="surface min-w-0 overflow-hidden rounded-md p-2 lg:sticky lg:top-20" aria-label="Topics on this page">
          <div className="px-2 pb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">On this page</div>
          <div className="flex gap-1 overflow-x-auto lg:block">
            {sections.filter(([, id]) => canUseAI || !['ai', 'local-ai', 'api'].includes(id)).map(([label, id]) => (
              <button key={id} type="button" onClick={() => scrollToTopic(id)} className="block shrink-0 rounded px-3 py-2 text-left text-sm font-medium text-slate-600 hover:bg-teal-50 hover:text-teal-800 lg:w-full">
                {label}
              </button>
            ))}
          </div>
        </nav>

        <div className="min-w-0 space-y-5" style={{ overflowWrap: 'anywhere' }}>
          <HelpSection id="start" icon={CheckCircle2} title="Start with the basic workflow" tone="teal">
            <p className="mb-4 text-sm leading-6 text-slate-600">The application is designed around a simple official-work cycle. Create the matter, keep its present position visible, preserve the record behind it and use that context when preparing a communication.</p>
            <div className="grid gap-4 sm:grid-cols-3">
              <Step number="1" title="Create an Issue">Enter a clear title. Add the deadline, subject type, eFile number, stage or allocation only when they are useful.</Step>
              <Step number="2" title="Allocate and update">Assign the Issue to a saved officer and update its stage and current position as work progresses.</Step>
              <Step number="3" title="Preserve and use context">Record communications, eReceipts, references and summary updates. Use selected context to prepare a structured official draft.</Step>
            </div>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link to="/issues/new" className="inline-flex h-10 items-center gap-2 rounded-md bg-teal-700 px-3 text-sm font-semibold !text-white hover:bg-teal-800"><FilePlus2 className="h-4 w-4" />Create Issue</Link>
              <Link to="/settings" className="inline-flex h-10 items-center gap-2 rounded-md border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"><Settings className="h-4 w-4" />Open Settings</Link>
            </div>
          </HelpSection>

          <HelpSection id="access" icon={Users} title="Account and workspace access" tone="blue">
            <GuideLocation>Sign-in screen and the workspace name in the application header</GuideLocation>
            <GuideRows rows={[
              ['Create an account', 'Register with your email address and choose your own password. A new account remains pending and cannot open official work.'],
              ['Approval and placement', 'The System Administrator selects your primary workspace and starting role when approving the account. Both become active together.'],
              ['Shared or independent', 'People in the same workspace may see workspace-wide Issues according to their role. A separate office or team should use its own workspace so its register remains isolated.'],
              ['Check again', 'Use Check again on an approval or workspace-access screen after an administrator has changed your access. There is no need to create a second account.'],
              ['Across laptops', 'Sign in to the same account and workspace on another laptop to receive the complete Issue workspace, shared officer directory and saved drafting context.'],
              ['Why an Issue may be read only', 'Some Issues may be shared with you for viewing only. You can read their position and records, but editing controls are hidden. The Share & Access tab shows the reason for your access.'],
              ['Sign out', 'Use the account control in the header when leaving a shared computer. Signing out does not delete locally cached work.'],
            ]} />
          </HelpSection>

          <HelpSection id="create" icon={FilePlus2} title="Creating an Issue" tone="emerald">
            <GuideLocation link="/issues/new" label="Open Create Issue">Main navigation &gt; Create Issue</GuideLocation>
            <GuideRows className="mt-4" rows={[
              ['Title', 'The only essential description. Use a short, recognizable subject so the Issue is easy to find later.'],
              ['Current stage', 'Defaults to Pending. Change it during creation only when the matter is already at another stage.'],
              ['Assigned to', 'Optionally allocate the Issue to an officer already saved in Settings. Leave it blank when ownership is not yet decided.'],
              ['Division and visibility', 'When division sharing is in use, choose the division responsible for the Issue. Entire workspace shares it broadly, Owning division keeps routine access within that division, and Restricted uses named access only.'],
              ['Deadline and identifiers', 'Deadline, subject type, eFile number, category and priority are optional. Subject types include RTI, Parliamentary Matter, Audit, VIP Reference, Public Grievance, Court Case, Administrative, PMO and Cabinet Secretariat matters.'],
              ['After saving', 'The Issue opens in its workspace, where its position, communications, references and AI drafting context can be maintained.'],
            ]} />
          </HelpSection>

          <HelpSection id="issues" icon={ClipboardList} title="Using the Issues register" tone="cyan">
            <GuideLocation link="/issues" label="Open Issues">Main navigation &gt; Issues</GuideLocation>
            <GuideRows rows={[
              ['Dashboard indicators', 'Total, Pending, Overdue, In Progress and Awaiting Discussion show the current workload at a glance.'],
              ['Search', 'Searches Issue titles as well as recorded eReceipt and source-document details, including receipt number, subject and source.'],
              ['Current register', 'Shows active work, its current stage, assigned officer, age and deadline position.'],
              ['Register views', 'Use Current for active work, Scheduled for Issues waiting to return and Archived for retained inactive matters.'],
              ['Row actions', 'Use the archive icon to move an Issue out of the current register, the restore icon to bring it back and the delete icon only when the complete Issue record should be permanently removed.'],
              ['Deadline position', 'The table shows how many days have passed since creation and whether the matter is due on a future date or already overdue.'],
              ['Scheduled', 'Contains completed periodic Issues waiting for their next appearance date.'],
              ['Archive', 'Retains completed or inactive Issues outside the current register. Restore an archived Issue when fresh work or a new receipt arrives.'],
            ]} />
          </HelpSection>

          <HelpSection id="reports" icon={FileText} title="Creating a report" tone="teal">
            <GuideLocation link="/reports" label="Open Reports">Main navigation &gt; Reports</GuideLocation>
            <GuideRows rows={[
              ['Current position', 'Creates an as-on-date snapshot of the Issues currently visible in your register. This is the default and requires no setup.'],
              ['Attention required', 'Narrows the report to overdue and upcoming deadlines, matters awaiting input or discussion, and High or Critical priority Issues.'],
              ['Completed work', 'Shows completed Issues even when they have already been archived or scheduled to return later.'],
              ['Division', 'Use the division choice when a report is required for one division. The report can include only Issues your account is already permitted to see.'],
              ['Current-position text', 'Keep Include current position selected for a narrative report. Clear it for a shorter register-style statement.'],
              ['Period progress', 'Choose Weekly for the last seven calendar days, Monthly for month-to-date, or Custom dates for another inclusive period. The report uses milestones, communications, eReceipts and running-summary versions recorded in that period.'],
              ['Progress sections', 'The period report separates the opening position, milestone position updates, running summary, completed work, slippages and next-period priorities. Communications and summary-version events are not mixed into the developments timeline.'],
              ['Choose Issues', 'All eligible Issues are included initially. Clear an Issue checkbox to remove it from report totals, print, Word and CSV output.'],
              ['Choose report content', 'Use the four content controls to include or omit opening position, dated developments, the latest running summary available by the period end, and next-period priorities. These choices also control Word, CSV and AI input.'],
              ['Covering note and CSV', 'Add an optional submission note above the period report. Use CSV when the receiving officer needs a register-style table for further analysis.'],
              ['Improve with AI', 'After the factual report appears, choose Local LLM or Cloud API and select Improve with AI. The model creates a separate, clearer management-facing version; it does not alter the source report.'],
              ['Source versus AI version', 'Use Source report to verify facts and AI refinement to review the improved wording. Changing dates, division, Issue selection or source records discards an outdated AI version automatically.'],
              ['Cloud confirmation', 'Cloud refinement asks for confirmation before the selected report context leaves the workspace. The server rechecks access to every included Issue. Usage is logged, but the prompt and generated report text are not stored in the AI log.'],
              ['Warnings and official review', 'The application warns when an Issue title is missing or the model uses inferential wording. These checks are helpful but not exhaustive; verify all facts, dates, totals and conclusions against the source report.'],
              ['Exporting an AI version', 'Print and Word export use the version currently displayed. CSV always exports the deterministic period register.'],
              ['Print or edit in Word', 'Print the clean report view or download the editable .docx file for editing, noting and submission through the normal official process.'],
              ['AI availability', 'The present report is generated from recorded facts without AI. A later phase will allow optional Local LLM or Cloud API refinement while retaining the source report for verification.'],
            ]} />
          </HelpSection>

          <HelpSection id="workspace" icon={FileText} title="Inside an Issue" tone="amber">
            <GuideLocation link="/issues" label="Choose an Issue">Issues &gt; select an Issue from the table</GuideLocation>
            <div className="divide-y divide-slate-200 border-y border-slate-200">
              <WorkspaceRow icon={History} title="Current Position">Use the edit icon beside Present position in the Issue register for a quick update without opening the full Issue. Add update preserves the earlier position as a milestone; Correct latest is only for fixing the currently displayed entry. The full Current Position tab also manages stage, assignment and position history.</WorkspaceRow>
              <WorkspaceRow icon={FileText} title="Running Summary">Maintain one concise note containing the facts, decisions and pending work. Use Preview to check headings, lists or tables. Paste longer notings and select Summarize with AI to prepare a shorter version for review before saving.</WorkspaceRow>
              <WorkspaceRow icon={MessageSquareText} title="Record of Communication">Add incoming, outgoing and internal communications chronologically. Record the eReceipt number, source, subject, date, direction and useful details. The application stores the register entry, not the PDF.</WorkspaceRow>
              <WorkspaceRow icon={FileText} title="References">Create rules, O.M.s, instructions and other authorities once in the shared Reference Library. Paste text or import Word, text or selected PDF pages; scanned pages support English, Hindi and bilingual OCR. Save useful passages as extracts. In an Issue, attach the library entry and record why it matters or which extracts should enter AI context. Detaching it from one Issue does not delete the shared authority.</WorkspaceRow>
              <WorkspaceRow icon={FileText} title="Casework: Examine and Note">Open Casework from the main navigation and search for an Issue by title, eFile number or present position. From an open Issue, use Open Casework in the page header. Recent returns to saved Notes and Drafts; Awaiting lists matters awaiting input or discussion. In large cloud workspaces search is paged on the server and automatically falls back to the synchronized local copy when offline. Add Note opens a focused editor. Help me write uses four guided steps: choose the Note setup; define its objective and analytical emphasis; select the running summary, previous Notes, communications, references or temporary documents; then review the complete instruction and provider before preparing. Selectable PDF text is extracted directly, while scanned pages can be read locally with English, Hindi or bilingual OCR. Files and pasted text remain temporary and are not stored with the Issue. After a Note exists, Refine with AI follows one loop: describe the change, review the revision in the editor, then Accept changes or Restore original. Preview in editor can be turned off. Revision selection, the conversation and paragraph-level differences are grouped under History and change details. All AI wording remains unsaved until Save note is selected. Download Word creates an editable DOCX copy for further work outside the application. Notes remain editable after discussion, while earlier saved wording stays in history.</WorkspaceRow>
              <WorkspaceRow icon={Bot} title="Casework: Prepare Communication">Select Prepare communication on a Note to carry that Note, its linked records, the running summary and current position into Drafting. Start blank draft opens the editor immediately. Prepare with AI uses four guided steps: choose the format, signatory and recipient; define the outcome and document details; select Notes, communications, references and Issue context; then review the full brief, provider, warnings and prompt before preparing. In the editor, select body text before using Rewrite selection; use More and Prepare again with AI only when a new full draft is required.</WorkspaceRow>
              <WorkspaceRow icon={Users} title="Share & Access">See why you can open the Issue. If you have editing rights, choose its owning division and share it with a colleague or another division as Can view or Can edit.</WorkspaceRow>
            </div>
            <p className="mt-4 text-xs leading-5 text-slate-500">Use the running summary for the current understanding of the matter. Use milestones for position history, communications for the correspondence chain and references for the legal or rule position.</p>
          </HelpSection>

          <HelpSection id="periodic" icon={CalendarClock} title="Periodic and returning work" tone="cyan">
            <GuideLocation link="/issues" label="Choose an Issue">Issue workspace &gt; Current Position &gt; Schedule return</GuideLocation>
            <p className="text-sm leading-6 text-slate-700">For weekly, monthly or one-time future work, open <strong>Schedule return</strong> in Current Position and select the pattern and next appearance date. When the current cycle is completed, the Issue moves to Scheduled and returns to the current register as Pending on that date.</p>
            <p className="mt-3 text-sm leading-6 text-slate-600">A protected daily background job checks scheduled dates even when nobody has the application open. Use this for periodic returns, recurring reports and matters that should remain out of the active register until a known future date.</p>
          </HelpSection>

          <HelpSection id="reminders" icon={BellRing} title="Reminders and digests" tone="rose">
            <GuideLocation link="/settings" label="Open Settings">Settings &gt; Reminders and digests</GuideLocation>
            <GuideRows rows={[
              ['Notification inbox', 'The bell in the application header shows scheduled returns, upcoming deadlines, matters due today, overdue matters and workload digests. Open an Issue notification to go directly to it.'],
              ['Upcoming window', 'Choose how many days before a deadline the first upcoming reminder should be created. Due-today and overdue notices are handled separately.'],
              ['Digest', 'Choose a weekly digest, a monthly digest or no digest. The digest gives a short count of current, overdue, due-today and upcoming Issues.'],
              ['Email', 'Email is optional. It works only after the deployment administrator configures the protected email service; in-app notifications do not require email setup.'],
              ['Personal preferences', 'Reminder choices follow the signed-in user and do not change the notification preferences of other workspace members.'],
            ]} />
          </HelpSection>

          <HelpSection id="settings" icon={Settings} title="Using Settings" tone="blue">
            <GuideLocation link="/settings" label="Open Settings">Main navigation &gt; Settings</GuideLocation>
            <GuideRows rows={[
              ['Officers', 'Add the officers who may receive Issues or sign communications. Use the pencil to correct an entry and the delete icon only when the officer should be removed from current choices.'],
              ['Office profile', 'Enter the Ministry, Department, office address and other heading details used in generated communication. Select authorized signatories and save the default Word font, size, line spacing, paragraph spacing and margins.'],
              ['AI settings', 'Set up LM Studio for Local LLM use or choose the available Cloud API provider. These are defaults; Local or Cloud can also be changed immediately before drafting or summarizing.'],
              ['Reminders', 'Choose in-app or email notifications, the upcoming-deadline window and weekly or monthly digest. These preferences belong to your account.'],
              ['Data and backup', 'Check browser storage and download a JSON backup. Import replaces the current local copy, so use it only with the intended backup file.'],
            ]} />
          </HelpSection>

          {canUseAI && <HelpSection id="ai" icon={Bot} title="Preparing an AI-assisted draft" tone="violet">
            <GuideLocation link="/casework" label="Open Casework">Casework &gt; choose an Issue &gt; Prepare Communication</GuideLocation>
            <ol className="space-y-3">
              <Instruction number="1" title="Prepare the office profile">In Settings, enter the Ministry or Department, bilingual heading if required, place of issue and house-style notes. Select authorized signatories and the default document style.</Instruction>
              <Instruction number="2" title="Build reliable Issue context">Keep the running summary current and record only relevant communications and references. Better source material produces safer drafts.</Instruction>
              <Instruction number="3" title="Choose Local or Cloud AI">Use Local LLM when LM Studio is running on your laptop. Use Cloud API when your workspace provides Gemini or OpenAI. Cloud use asks for confirmation before selected official context leaves the workspace.</Instruction>
              <Instruction number="4" title="Review information used">Preparing a communication from a Note automatically includes that Note, its linked records, the running summary and current position. Open Information used only when you need to add or remove material.</Instruction>
              <Instruction number="5" title="Complete details while drafting">Open Draft tools beside the editor on desktop, or use its floating button on mobile. The Details tab lets you add or correct the communication number, date, subject, addressee, communication type and authorised signatory without regenerating the body.</Instruction>
              <Instruction number="6" title="Choose or change the format">Choose Letter, Office Memorandum, Order, Office Order or D.O. Letter from the template cards; More reveals specialized formats such as Notification, Endorsement and Press Communique. Hover or focus a card to choose Start blank or Prepare with AI. On touch devices both actions remain visible. Prepare with AI guides you through setup, objective, sources and final review. Advanced settings on the Review step lets you add your own drafting direction and inspect the exact prompt and approximate token size before sending it; protected factual and formatting rules remain read-only. In an open draft, change the format through the Details side tool; the substantive body is preserved.</Instruction>
              <Instruction number="7" title="Reuse wording and addresses">Switch Draft tools to Paragraph Bank to search without leaving the draft. Ordinary entries insert at the current cursor. Address / addressee entries populate the protected recipient block. Personal entries are private; shared entries are published by a workspace administrator.</Instruction>
              <Instruction number="8" title="Choose the drafting scope">Selected Issue context is used by default. Turn it off only when preparing a brief purpose-led draft that should not draw on the summary, communications or references.</Instruction>
              <Instruction number="9" title="Edit and format the body">The application protects the official heading, number, subject, recipient and signature from AI while keeping their values editable through Draft tools. Use undo, redo, bold, italic, underline, lists, tables and alignment in the body. Font, size, margins, line spacing, paragraph spacing and recipient indentation carry into Word export.</Instruction>
              <Instruction number="10" title="Review and save">Open Draft tools &gt; Review to find missing document details and unresolved placeholders. Verify every fact, citation, authority and approval, then use Save for routine changes. Use Save as separate version only when the current wording should be preserved independently. Record outgoing automatically preserves the issued copy.</Instruction>
            </ol>
            <div className="mt-5 flex gap-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-3 text-sm leading-6 text-amber-950"><ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" /><p>AI output is a drafting aid, not an official decision. The responsible officer remains accountable for factual accuracy, authority, tone, classification and approval.</p></div>
          </HelpSection>}

          {canUseAI && <HelpSection id="local-ai" icon={HardDrive} title="Using a Local LLM" tone="emerald">
            <GuideLocation link="/settings" label="Open Settings">Settings &gt; AI drafting</GuideLocation>
            <p className="text-sm leading-6 text-slate-700">Local AI is available now. The model runs through LM Studio on the user&apos;s own laptop; the hosted application does not run or pay for the model.</p>
            <div className="mt-4 rounded-md border border-slate-200 bg-slate-950 px-4 py-3 font-mono text-sm text-slate-100">
              <div>lms server stop</div>
              <div>lms server start --cors</div>
            </div>
            <GuideRows className="mt-4" rows={[
              ['Connect', 'Open Settings > AI drafting, choose Local LLM, use http://127.0.0.1:1234, test the connection and select a loaded model.'],
              ['Browser permission', 'When using the hosted application, allow localhost or local-network access if the browser asks.'],
              ['Model choice', 'A stronger instruct model generally follows official drafting constraints better. Small models should be used with conservative drafting and close review.'],
              ['Privacy boundary', 'Selected context is sent to LM Studio on that laptop. Stop the local server when it is not needed and do not expose it to the wider network without authentication.'],
            ]} />
          </HelpSection>}

          <HelpSection id="data" icon={Database} title="Data, cloud sync and backup" tone="rose">
            <GuideLocation link="/settings" label="Open Settings">Settings &gt; Data and backup</GuideLocation>
            <GuideRows rows={[
              ['Cloud-synced now', 'Issue details, officers, communications, eReceipts, references, milestones, summary versions, notes and their revision history, saved drafts and the scoped Paragraph Bank sync through Neon for authorized users.'],
              ['Local working copy', 'The browser keeps an IndexedDB copy so the interface remains responsive. When connected, newer cloud and local changes are reconciled in the background.'],
              ['Drafting settings', 'The official office profile and authorised signatories are shared with the workspace. LM Studio preferences follow the signed-in user.'],
              ['Saved drafts', 'Generation remains temporary until Save is selected. Save updates the current draft; Save as separate version intentionally preserves another copy. The five newest draft records are retained and become available on another laptop after cloud sync.'],
              ['Draft tools', 'The Details tab can complete the communication number, date, subject, addressee, communication type and signatory at any point; Paragraph Bank inserts reusable wording or addresses; Review finds missing structured details and unresolved placeholders. The body editor provides undo, redo, emphasis, lists, tables and alignment, with document-wide font, size, margins, paragraph spacing and recipient indentation controls.'],
              ['Record outgoing', 'After saving the final draft, use Record outgoing to preserve the issued version and add it to the communication chronology with its communication type and authorised signatory.'],
              ['Sync status', 'The cloud control in the application header shows the latest workspace sync result. Select it to retry after reconnecting or check for recent changes.'],
              ['Working offline', 'If the browser reports that the network is unavailable, a banner confirms that changes remain on the device. When the network returns, the application attempts cloud synchronization and the cloud control shows whether it succeeded.'],
              ['JSON backup', 'Export a backup regularly from Settings. Import replaces the current local database, so confirm that the selected file is the intended backup before proceeding.'],
              ['Hosted and localhost', 'The hosted application and localhost use separate browser caches. When both use the same cloud account and workspace they reconcile through Neon; a localhost build in Local mode requires export and import.'],
            ]} />
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Choice title="Shared workspace data" status="Cloud synced" icon={Cloud}>The complete Issue workspace, official profile, officers and saved drafts are shared subject to account and workspace access rules.</Choice>
              <Choice title="Local resilience" status="Backup still recommended" icon={HardDrive}>IndexedDB keeps a local working copy. JSON backup remains useful for recovery and data portability even though operational records synchronize.</Choice>
            </div>
          </HelpSection>

          {canUseAI && <HelpSection id="api" icon={Cloud} title="Cloud AI" tone="slate" badge="Provider account">
            <GuideLocation link="/settings" label="Choose an AI provider">Settings &gt; AI drafting &gt; Cloud API</GuideLocation>
            <p className="text-sm leading-6 text-slate-700">Approved workspace users can draft through OpenAI or Gemini after an administrator enables the provider and the server has its API key. Provider usage charges may apply.</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Choice title="Local LLM" status="Available now" icon={HardDrive}>Runs on the user&apos;s computer through LM Studio. There is no per-request API charge, but capability depends on the local model and hardware.</Choice>
              <Choice title="Cloud API" status="Administrator controlled" icon={Cloud}>Uses a protected server-side provider credential. Before every request, the application identifies the provider and asks for confirmation that the selected official context may be transmitted.</Choice>
            </div>
            <GuideRows className="mt-4" rows={[
              ['What is transmitted', 'For a new draft: the drafting brief and selected Issue context. For paragraph regeneration: the selected passage, surrounding draft, brief and relevant context.'],
              ['Gemini task choice', 'Simple uses the fastest model for routine work, Moderate is the default for most official drafting, and Hard uses stronger reasoning for complex matters. Hard may take longer and cost more when paid billing is enabled.'],
              ['What is logged', 'Provider, model, operation, status, token counts, estimated cost and character counts. The AI log does not store the official prompt or generated text.'],
              ['Limits', 'Workspace policy and individual overrides determine access. Daily user limits, monthly request limits and an optional workspace budget are checked before provider contact.'],
              ['API keys', 'Keys remain in protected Google Cloud Secret Manager and Cloud Run settings. They are never stored in browser settings, Neon user settings or VITE_ variables.'],
            ]} />
          </HelpSection>}
        </div>
      </div>
    </>
  );
}

function HelpSection({ id, icon: Icon, title, tone, badge, children }) {
  const tones = { teal: 'border-t-teal-600 text-teal-700', blue: 'border-t-blue-600 text-blue-700', amber: 'border-t-amber-500 text-amber-700', cyan: 'border-t-cyan-600 text-cyan-700', violet: 'border-t-violet-600 text-violet-700', emerald: 'border-t-emerald-600 text-emerald-700', slate: 'border-t-slate-500 text-slate-700', rose: 'border-t-rose-600 text-rose-700' };
  return <section id={id} className={`surface min-w-0 scroll-mt-20 overflow-hidden rounded-md border-t-4 p-4 sm:p-5 ${tones[tone]}`}><div className="mb-4 flex items-center gap-2 border-b border-slate-200 pb-3"><Icon className="h-5 w-5 shrink-0" /><h2 className="text-base font-semibold text-[#17333b]">{title}</h2>{badge && <span className="ml-auto rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">{badge}</span>}</div>{children}</section>;
}

function Step({ number, title, children }) {
  return <div className="border-l-2 border-teal-200 pl-3"><div className="flex items-center gap-2"><span className="flex h-6 w-6 items-center justify-center rounded-full bg-teal-700 text-xs font-bold text-white">{number}</span><h3 className="text-sm font-semibold text-slate-900">{title}</h3></div><p className="mt-2 text-sm leading-6 text-slate-600">{children}</p></div>;
}

function GuideRows({ rows, className = '' }) {
  return <dl className={`divide-y divide-slate-200 border-y border-slate-200 ${className}`}>{rows.map(([term, description]) => <div key={term} className="grid gap-1 py-3 sm:grid-cols-[170px_minmax(0,1fr)] sm:gap-4"><dt className="text-sm font-semibold text-slate-900">{term}</dt><dd className="text-sm leading-6 text-slate-600">{description}</dd></div>)}</dl>;
}

function WorkspaceRow({ icon: Icon, title, children }) {
  return <div className="grid gap-2 py-4 sm:grid-cols-[180px_minmax(0,1fr)] sm:gap-4"><div className="flex items-center gap-2 text-sm font-semibold text-slate-900"><Icon className="h-4 w-4 text-amber-700" />{title}</div><p className="text-sm leading-6 text-slate-600">{children}</p></div>;
}

function Instruction({ number, title, children }) {
  return <li className="grid grid-cols-[28px_minmax(0,1fr)] gap-3"><span className="flex h-7 w-7 items-center justify-center rounded-full bg-violet-100 text-xs font-bold text-violet-800">{number}</span><div><h3 className="text-sm font-semibold text-slate-900">{title}</h3><p className="mt-1 text-sm leading-6 text-slate-600">{children}</p></div></li>;
}

function Choice({ title, status, icon: Icon, children }) {
  return <div className="rounded-md border border-slate-200 bg-slate-50 p-3"><div className="flex items-center gap-2"><Icon className="h-4 w-4 text-slate-700" /><h3 className="text-sm font-semibold text-slate-900">{title}</h3></div><div className="mt-2 text-xs font-semibold uppercase tracking-wide text-slate-500">{status}</div><p className="mt-2 text-sm leading-6 text-slate-600">{children}</p></div>;
}

function GuideLocation({ link, label, children }) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
      <span><strong className="font-semibold text-slate-800">Where to find it:</strong> {children}</span>
      {link && <Link to={link} className="inline-flex items-center gap-1 font-semibold text-teal-700 hover:text-teal-900">{label}<ArrowRight className="h-3.5 w-3.5" /></Link>}
    </div>
  );
}
