import { AlertTriangle, CalendarClock, ChevronDown, ChevronRight, Download, Eye, FilePlus2, History, MessageSquare, RotateCcw, Send, ShieldCheck, Trash2, Upload, X } from 'lucide-react';
import { Fragment, useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { STATUS_LABEL, STATUS_TONE } from '../components/Drawer';
import { ScreenIntro } from '../components/Shell';
import { Btn, Callout, Card, Chip, Select, cn, td, th } from '../components/ui';
import { can, denyReason } from '../lib/access';
import { addDays, daysUntil, eligibleAssignees, isoDate } from '../lib/activity';
import { loadBlob, saveToDisk } from '../lib/docblobs';
import { ACTION_LABEL, ACTION_PERMISSION, NEEDS_REASON, availableActions, selfReviewWhy, type FlowAction } from '../lib/docflow';
import { ACCEPTED_EXTENSIONS, MAX_FILE_BYTES, branchOfFile, currentVersion, extOf, fileTarget, fmtDate, formatBytes, standardName, yearsLabel } from '../lib/docs';
import { ago } from '../lib/inbox';
import { offsetName } from '../lib/model';
import { OWNER_CHOICES } from '../lib/offices';
import { dueLabel, statusOf } from '../lib/tasks';
import { useActor, useStore } from '../store';
import type { DocComment, DocRecord, DocState, DocVersion } from '../types';
import { TONE } from './Pending';

const DOC_STATE: Record<DocState, { label: string; tone: 'slate' | 'sky' | 'green' | 'amber' | 'red' | 'navy' }> = {
  draft: { label: 'Draft', tone: 'slate' },
  submitted: { label: 'Submitted', tone: 'sky' },
  in_review: { label: 'In review', tone: 'sky' },
  changes_requested: { label: 'Changes requested', tone: 'amber' },
  approved: { label: 'Approved', tone: 'green' },
  verified: { label: 'Verified', tone: 'green' },
};

const KIND_CHIP: Record<Exclude<DocComment['kind'], 'comment'>, { label: string; tone: 'slate' | 'sky' | 'green' | 'amber' }> = {
  review_started: { label: 'Started review', tone: 'slate' },
  changes_requested: { label: 'Asked for changes', tone: 'amber' },
  approved: { label: 'Approved', tone: 'green' },
  verified: { label: 'Verified', tone: 'green' },
  resubmitted: { label: 'Resubmitted', tone: 'sky' },
};

const today = () => isoDate();
const ACCEPT_ATTR = ACCEPTED_EXTENSIONS.map((e) => `.${e}`).join(',');

function useUserName() {
  const users = useStore((s) => s.users);
  return (id: string) => (id === 'system' ? 'Sample data' : users.find((u) => u.id === id)?.displayName ?? 'Unknown user');
}

/** Shows one version: PDFs and images in the page, text as text, anything else as a download. */
function Preview({ doc, version, fileTitle, onClose }: { doc: DocRecord; version: DocVersion; fileTitle: string; onClose: () => void }) {
  const [url, setUrl] = useState<string | null>(null);
  const [text, setText] = useState<string | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'missing'>('loading');
  const isPdf = version.mime === 'application/pdf';
  const isImg = version.mime.startsWith('image/');
  const isText = version.mime.startsWith('text/');

  useEffect(() => {
    let made: string | null = null;
    let live = true;
    setState('loading'); setUrl(null); setText(null);
    loadBlob(doc, version, fileTitle).then(async (b) => {
      if (!live) return;
      if (!b) { setState('missing'); return; }
      if (isText) setText((await b.text()).slice(0, 20_000));
      else { made = URL.createObjectURL(b); setUrl(made); }
      setState('ready');
    });
    return () => { live = false; if (made) URL.revokeObjectURL(made); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc.id, version.id, fileTitle, isText]);

  return (
    <Card
      title={<span>Preview: {version.filename} <span className="font-normal text-slate-500">version {version.n}</span></span>}
      right={<Btn size="sm" variant="outline" onClick={onClose}><X size={13} aria-hidden /> Close</Btn>}
    >
      {state === 'loading' && <p className="text-sm text-slate-600">Opening…</p>}
      {state === 'missing' && <Callout tone="warn">The file could not be found in this browser's storage. It may have been cleared. Upload it again.</Callout>}
      {state === 'ready' && isPdf && url && <iframe title={`Preview of ${version.filename}`} src={url} className="h-[540px] w-full rounded border border-slate-200" />}
      {state === 'ready' && isImg && url && <img src={url} alt={`Preview of ${version.filename}`} className="max-h-[540px] max-w-full rounded border border-slate-200" />}
      {state === 'ready' && isText && text !== null && <pre className="max-h-[420px] overflow-auto whitespace-pre-wrap rounded border border-slate-200 bg-slate-50 p-3 text-xs">{text}</pre>}
      {state === 'ready' && !isPdf && !isImg && !isText && (
        <p className="text-sm text-slate-700">This kind of file cannot be shown in the browser. Use Download to open it in {extOf(version.filename).toUpperCase()} software.</p>
      )}
      {version.seeded && <p className="mt-2 text-xs text-slate-500">This is a generated sample page standing in for a real document.</p>}
    </Card>
  );
}

/** S11.2 File detail: requests, upload, documents with review and discussion, versions, preview and the recycle bin. */
export default function FileDetail() {
  const data = useStore((s) => s.data);
  const branch = useStore((s) => s.branch);
  const documents = useStore((s) => s.documents);
  const comments = useStore((s) => s.comments);
  const requests = useStore((s) => s.requests);
  const users = useStore((s) => s.users);
  const mutate = useStore((s) => s.mutate);
  const notify = useStore((s) => s.notify);
  const { uploadDocuments, addVersion, deleteDocument, restoreDocument, setOutdated, verifyFile, reviewDocument, addComment, createRequest, cancelRequest, log } = useStore.getState();
  const actor = useActor();
  const userName = useUserName();
  const [sp, setSp] = useSearchParams();

  const id = sp.get('f') ?? data.files[0].id;
  const idx = Math.max(0, data.files.findIndex((x) => x.id === id));
  const f = data.files[idx];
  const owner = branchOfFile(f, branch);
  const mine = useMemo(() => documents.filter((d) => d.fileId === f.id && d.branch === owner), [documents, f.id, owner]);
  const target = fileTarget(f, branch, actor);
  const docTarget = (d: DocRecord) => fileTarget(f, branch, actor, { uploaderId: d.createdBy, visitVisible: d.visitVisible });
  const canViewFile = can(actor, 'doc.view', target);
  // The status of every file is visible to everyone; the documents themselves follow the "view" permission, one by one.
  const live = mine.filter((d) => !d.deleted && can(actor, 'doc.view', docTarget(d)));
  const hidden = mine.filter((d) => !d.deleted).length - live.length;
  const bin = mine.filter((d) => d.deleted && can(actor, 'doc.view', docTarget(d)));
  const uploadWhy = denyReason(actor, 'doc.upload', target);
  const canAssign = can(actor, 'doc.assign', { branch: owner });
  const canReview = can(actor, 'doc.review', target);
  const verifyWhy = denyReason(actor, 'doc.verify', target);
  const waitingAll = mine.filter((d) => !d.deleted && (d.state === 'submitted' || d.state === 'in_review' || d.state === 'approved'));
  const waiting = waitingAll.length;
  const verifiable = waitingAll.filter((d) => !selfReviewWhy('verify', d.createdBy, actor.userId)).length;
  const fileRequests = requests.filter((r) => r.status === 'open' && r.fileId === f.id && r.branch === owner);

  const [years, setYears] = useState<number[]>([1, 2, 3]);
  const [description, setDescription] = useState('');
  const [docDate, setDocDate] = useState(today());
  const [personal, setPersonal] = useState(false);
  const [picked, setPicked] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'ok' | 'warn' | 'bad'; text: string } | null>(null);
  const [over, setOver] = useState(false);
  const [view, setView] = useState<{ doc: DocRecord; version: DocVersion } | null>(null);
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [talk, setTalk] = useState<Set<string>>(new Set());
  const [ask, setAsk] = useState<{ docId: string; action: FlowAction } | null>(null);
  const [reason, setReason] = useState('');
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [versionFor, setVersionFor] = useState<string | null>(null);
  const pickRef = useRef<HTMLInputElement>(null);
  const verRef = useRef<HTMLInputElement>(null);

  // request form
  const people = eligibleAssignees(users, f, branch).filter((u) => u.id !== actor.userId);
  const missingYears = [1, 2, 3].filter((y) => !f.coverage[y - 1]);
  const [rWho, setRWho] = useState('');
  const [rYears, setRYears] = useState<number[]>([]);
  const [rDue, setRDue] = useState(addDays(today(), 7));
  const [rNote, setRNote] = useState('');

  useEffect(() => { setView(null); setMsg(null); setPicked([]); setAsk(null); setReason(''); setRWho(''); setRYears([]); setRNote(''); }, [f.id]);

  const add = (list: FileList | File[] | null) => {
    // Copy now: the browser empties a FileList once the input is reset or the drop event ends, and React reads it later.
    const incoming = list ? Array.from(list) : [];
    if (incoming.length === 0) return;
    setPicked((cur) => {
      const next = [...cur];
      incoming.forEach((x) => { if (!next.some((y) => y.name === x.name && y.size === x.size)) next.push(x); });
      return next;
    });
  };
  const onDrop = (e: DragEvent) => { e.preventDefault(); setOver(false); if (!uploadWhy) add(e.dataTransfer.files); };

  const submit = async () => {
    setBusy(true); setMsg(null);
    const r = await uploadDocuments({ fileId: f.id, branch, years, files: picked, description, docDate, containsPersonalData: personal });
    setBusy(false);
    if (!r.ok) { setMsg({ tone: 'bad', text: r.message }); return; }
    setPicked([]); setDescription(''); setPersonal(false);
    notify(`${r.added.length} document${r.added.length === 1 ? '' : 's'} uploaded to ${f.id}.`);
    setMsg(r.skipped.length ? { tone: 'warn', text: `Uploaded ${r.added.length}. Skipped: ${r.skipped.join(' ')}` } : { tone: 'ok', text: `Uploaded ${r.added.length} document${r.added.length === 1 ? '' : 's'}. ${waiting + r.added.length} waiting for review.` });
  };

  const download = async (d: DocRecord, v: DocVersion) => {
    const b = await loadBlob(d, v, f.title);
    if (!b) { notify('That file is no longer in this browser\'s storage.'); return; }
    saveToDisk(b, v.filename);
    log('doc.download', `${d.branch}/${d.fileId}`, `${v.filename} v${v.n}`);
  };

  const onVersionPicked = async (file: File | undefined) => {
    const docId = versionFor;
    setVersionFor(null);
    if (verRef.current) verRef.current.value = '';
    if (!file || !docId) return;
    const r = await addVersion(docId, file);
    notify(r.ok ? 'New version added. It goes back for review.' : r.message);
  };

  const step = (d: DocRecord, a: FlowAction) => {
    if (NEEDS_REASON.includes(a)) { setAsk({ docId: d.id, action: a }); setReason(''); return; }
    const r = reviewDocument(d.id, a);
    notify(r.ok ? `${ACTION_LABEL[a]}: done.` : r.message);
  };
  const sendReason = () => {
    if (!ask) return;
    const r = reviewDocument(ask.docId, ask.action, reason);
    notify(r.ok ? 'Changes requested. The owner has been told.' : r.message);
    if (r.ok) { setAsk(null); setReason(''); }
  };
  const post = (d: DocRecord) => {
    const r = addComment(d.id, draft[d.id] ?? '');
    if (r.ok) setDraft((x) => ({ ...x, [d.id]: '' })); else notify(r.message);
  };
  const sendRequest = () => {
    const r = createRequest({ fileId: f.id, branch, years: rYears, assigneeId: rWho, due: rDue, note: rNote });
    notify(r.ok ? 'Request sent. It is in their bell and in their pending list.' : r.message);
    if (r.ok) { setRWho(''); setRYears([]); setRNote(''); }
  };

  const toggle = (set: Set<string>, id2: string, fn: (s: Set<string>) => void) => { const n = new Set(set); if (n.has(id2)) n.delete(id2); else n.add(id2); fn(n); };
  const patchFile = (fn: (x: typeof f) => void) => mutate((d) => { fn(d.files[idx]); });
  const firstExt = picked[0] ? extOf(picked[0].name) : 'pdf';

  return (
    <>
      <ScreenIntro id="S11.2" goal="Upload, review and track the documents for one evidence file." />
      <Select ariaLabel="Choose file" value={f.id} onChange={(v) => setSp({ s: 'S11.2', f: v })} options={data.files.map((x) => ({ value: x.id, label: `${x.id} · ${x.title.slice(0, 70)}` }))} className="max-w-full" />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title={<span>{f.id} · {f.scope} file</span>} right={<Chip tone={STATUS_TONE[f.status]}>{STATUS_LABEL[f.status]}</Chip>}>
          <p className="mb-3 text-sm text-slate-800">{f.title}</p>
          <dl className="grid grid-cols-2 gap-2 text-sm">
            <div><dt className="text-xs text-slate-600">Last updated</dt><dd>{f.updated}</dd></div>
            <div><dt className="text-xs text-slate-600">Documents</dt><dd>{f.evidence}</dd></div>
            <div><dt className="text-xs text-slate-600">Three-year coverage</dt><dd>{f.coverage.map((c, i) => `${offsetName(i + 1)} ${c ? '✓' : '✗'}`).join(' · ')}</dd></div>
            <div>
              <dt className="text-xs text-slate-600">Owner</dt>
              <dd><Select ariaLabel="Assign owner" disabled={!canAssign} value={f.owner} onChange={(v) => patchFile((x) => { x.owner = v; })} options={[{ value: '', label: 'Unassigned' }, ...Array.from(new Set([...OWNER_CHOICES, f.owner].filter(Boolean))).map((o) => ({ value: o, label: o }))]} /></dd>
            </div>
          </dl>
          {f.note && <p className="mt-2 text-xs text-red-800">{f.note}</p>}
          <label className="mt-3 block text-xs font-semibold text-slate-600">Note
            <textarea aria-label="Note" rows={2} value={f.note} disabled={!canAssign && !canReview} onChange={(e) => patchFile((x) => { x.note = e.target.value; })} className="mt-1 w-full rounded border border-slate-300 p-2 text-sm font-normal focus:border-sky focus:outline-none focus:ring-1 focus:ring-sky disabled:bg-slate-50" />
          </label>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Btn variant="outline" disabled={!!verifyWhy || verifiable === 0} title={verifyWhy ?? (waiting === 0 ? 'Nothing is waiting for verification' : verifiable === 0 ? 'You uploaded these documents, so someone else has to verify them' : undefined)}
              onClick={() => { const r = verifyFile(f.id, branch); notify(r.ok ? `${f.id} verified.` : r.message); }}>
              <ShieldCheck size={14} aria-hidden /> Verify {verifiable > 0 ? `${verifiable} waiting` : 'all'}
            </Btn>
            {verifyWhy && <span className="text-xs text-slate-500">{verifyWhy}</span>}
            {!verifyWhy && waiting > 0 && verifiable === 0 && <span className="text-xs text-slate-600">You uploaded {waiting === 1 ? 'this document' : 'these documents'}, so someone else has to verify {waiting === 1 ? 'it' : 'them'}.</span>}
            {!verifyWhy && waiting === 0 && <span className="text-xs text-slate-500">Nothing is waiting for verification.</span>}
          </div>
        </Card>

        <Card title="Upload documents">
          {uploadWhy ? (
            <Callout tone="info">{uploadWhy}{canViewFile ? ' You can still open and download the documents below.' : ''}</Callout>
          ) : (
            <div className="space-y-3 text-sm">
              <div
                onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={onDrop}
                className={cn('rounded-md border-2 border-dashed px-4 py-5 text-center', over ? 'border-sky bg-sky-50' : 'border-slate-300 bg-slate-50')}>
                <Upload size={20} className="mx-auto text-slate-500" aria-hidden />
                <p className="mt-1 text-slate-700">Drop files here, or</p>
                <Btn size="sm" variant="outline" className="mt-1" onClick={() => pickRef.current?.click()}><FilePlus2 size={13} aria-hidden /> Choose files</Btn>
                <input ref={pickRef} type="file" multiple accept={ACCEPT_ATTR} className="sr-only" aria-label="Choose files to upload" onChange={(e) => { add(e.target.files); e.target.value = ''; }} />
                <p className="mt-1 text-xs text-slate-500">PDF, Word, Excel, PowerPoint, CSV, text, PNG or JPG. Up to {formatBytes(MAX_FILE_BYTES)} each.</p>
              </div>

              {picked.length > 0 && (
                <ul className="divide-y divide-slate-100 rounded border border-slate-200 text-xs">
                  {picked.map((p) => (
                    <li key={p.name + p.size} className="flex items-center justify-between gap-2 px-2 py-1">
                      <span className="truncate">{p.name} <span className="text-slate-500">{formatBytes(p.size)}</span></span>
                      <button type="button" aria-label={`Remove ${p.name}`} onClick={() => setPicked((c) => c.filter((x) => x !== p))} className="text-slate-500 hover:text-red-700"><X size={13} aria-hidden /></button>
                    </li>
                  ))}
                </ul>
              )}
              {picked.length > 0 && years.length > 0 && <p className="text-xs text-slate-500">Suggested name for the file: <span className="font-mono">{standardName(owner, f.id, years, 1, firstExt)}</span></p>}

              <div className="flex flex-wrap items-center gap-3">
                <span className="text-xs font-semibold text-slate-600">Years covered:</span>
                {[1, 2, 3].map((k) => (
                  <label key={k} className="flex items-center gap-1">
                    <input type="checkbox" className="h-4 w-4 accent-[#2b5280]" checked={years.includes(k)} onChange={(e) => setYears((y) => (e.target.checked ? [...y, k] : y.filter((v) => v !== k)))} />{offsetName(k)}
                  </label>
                ))}
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-xs font-semibold text-slate-600">Date on the document
                  <input type="date" value={docDate} max={today()} onChange={(e) => setDocDate(e.target.value)} className="mt-1 w-full rounded border border-slate-300 px-2 py-1 text-sm font-normal focus:border-sky focus:outline-none focus:ring-1 focus:ring-sky" />
                </label>
                <label className="block text-xs font-semibold text-slate-600">Description (optional)
                  <input value={description} onChange={(e) => setDescription(e.target.value)} className="mt-1 w-full rounded border border-slate-300 px-2 py-1 text-sm font-normal focus:border-sky focus:outline-none focus:ring-1 focus:ring-sky" />
                </label>
              </div>
              <label className="flex items-start gap-2 text-xs text-slate-700">
                <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[#2b5280]" checked={personal} onChange={(e) => setPersonal(e.target.checked)} />
                <span>This file contains personal data, such as student names. It will be kept out of the visit pack.</span>
              </label>
              <Callout tone="warn">
                <span className="flex items-start gap-1.5"><AlertTriangle size={14} className="mt-0.5 shrink-0" aria-hidden /> Prefer files without student names or PAN numbers. Files stay in this browser only and are never read or sent anywhere.</span>
              </Callout>
              {msg && <Callout tone={msg.tone === 'bad' ? 'bad' : msg.tone === 'warn' ? 'warn' : 'ok'}>{msg.text}</Callout>}
              <Btn loading={busy} disabled={picked.length === 0 || years.length === 0} onClick={submit}>
                <Upload size={14} aria-hidden /> {busy ? 'Uploading…' : `Upload ${picked.length || ''} file${picked.length === 1 ? '' : 's'}`}
              </Btn>
            </div>
          )}
        </Card>
      </div>

      <Card title={`Requests for this file (${fileRequests.length})`}>
        {fileRequests.length === 0 ? (
          <p className="text-sm text-slate-600">Nobody has been asked to provide this file.{canAssign ? ' Ask someone below.' : ''}</p>
        ) : (
          <ul className="divide-y divide-slate-100 text-sm">
            {fileRequests.map((r) => {
              const days = daysUntil(r.due);
              const cancelWhy = denyReason(actor, 'doc.assign', { branch: r.branch });
              return (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <span className="min-w-0">
                    <strong>{userName(r.assigneeId)}</strong> <span className="text-slate-600">to provide {yearsLabel(r.years)}</span>
                    <span className="block text-xs text-slate-500">asked by {userName(r.createdBy)} {ago(r.createdAt)}{r.note ? ` · ${r.note}` : ''}</span>
                  </span>
                  <span className="flex items-center gap-2">
                    <Chip tone={TONE[statusOf(days)]}>{days < 0 ? '! ' : ''}{dueLabel(days)}</Chip>
                    {!cancelWhy && <Btn size="sm" variant="ghost" onClick={() => { const x = cancelRequest(r.id); notify(x.ok ? 'Request withdrawn.' : x.message); }}>Withdraw</Btn>}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
        {canAssign && (
          <div className="mt-4 space-y-3 border-t border-slate-100 pt-4 text-sm">
            <p className="flex items-center gap-1.5 font-semibold text-navy"><CalendarClock size={15} aria-hidden /> Ask someone to provide this file</p>
            <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto]">
              <label className="block text-xs font-semibold text-slate-600">Who
                <Select ariaLabel="Who should provide it" value={rWho} onChange={setRWho} options={[{ value: '', label: 'Choose a person…' }, ...people.map((u) => ({ value: u.id, label: u.displayName }))]} className="mt-1 w-full" />
              </label>
              <div className="text-xs font-semibold text-slate-600">Years
                <div className="mt-2 flex items-center gap-3 text-sm font-normal">
                  {[1, 2, 3].map((k) => (
                    <label key={k} className="flex items-center gap-1" title={missingYears.includes(k) ? 'Missing today' : 'Already covered'}>
                      <input type="checkbox" className="h-4 w-4 accent-[#2b5280]" checked={rYears.includes(k)} onChange={(e) => setRYears((y) => (e.target.checked ? [...y, k] : y.filter((v) => v !== k)))} />{offsetName(k)}{missingYears.includes(k) ? '' : ' ✓'}
                    </label>
                  ))}
                </div>
              </div>
              <label className="block text-xs font-semibold text-slate-600">Due
                <input type="date" aria-label="Due date" value={rDue} min={today()} onChange={(e) => setRDue(e.target.value)} className="mt-1 w-full rounded border border-slate-300 px-2 py-1 text-sm font-normal focus:border-sky focus:outline-none focus:ring-1 focus:ring-sky" />
              </label>
            </div>
            <label className="block text-xs font-semibold text-slate-600">Note (optional)
              <input value={rNote} onChange={(e) => setRNote(e.target.value)} placeholder="What you need, and why" className="mt-1 w-full rounded border border-slate-300 px-2 py-1 text-sm font-normal focus:border-sky focus:outline-none focus:ring-1 focus:ring-sky" />
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <Btn disabled={!rWho || rYears.length === 0} onClick={sendRequest}><Send size={14} aria-hidden /> Send request</Btn>
              <button type="button" className="text-xs font-semibold text-sky-700 hover:underline" onClick={() => setRYears(missingYears.length ? missingYears : [1, 2, 3])}>Select the missing years</button>
            </div>
          </div>
        )}
      </Card>

      <Card title={`Documents (${live.length})`} pad={false}>
        {live.length === 0 ? (
          <p className="p-4 text-sm text-slate-600">
            {hidden > 0 ? `This file has ${hidden} document${hidden === 1 ? '' : 's'}, but your role can see only its status, not the documents.` : `No documents yet. ${uploadWhy ? 'The owner of this file can upload them.' : 'Upload the first one above.'}`}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px]">
              <thead><tr>{['Document', 'Years', 'Version', 'Size', 'Uploaded by', 'Date', 'State', 'Actions'].map((h) => <th key={h} className={th}>{h}</th>)}</tr></thead>
              <tbody>
                {live.map((d) => {
                  const v = currentVersion(d);
                  const expanded = open.has(d.id);
                  const talking = talk.has(d.id);
                  const t = docTarget(d);
                  const delWhy = denyReason(actor, 'doc.delete', t);
                  const verWhy = denyReason(actor, 'doc.version', t);
                  const steps = availableActions(d.state).filter((a) => !denyReason(actor, ACTION_PERMISSION[a], t) && !(a === 'resubmit' && d.createdBy !== actor.userId && actor.role !== 'iqac') && !selfReviewWhy(a, d.createdBy, actor.userId));
                  const thread = comments.filter((c) => c.docId === d.id).sort((a, b) => a.at.localeCompare(b.at));
                  const canTalk = can(actor, 'doc.comment', t);
                  return (
                    <Fragment key={d.id}>
                      <tr>
                        <td className={cn(td, 'max-w-[260px]')}>
                          <button type="button" onClick={() => setView({ doc: d, version: v })} className="text-left font-medium text-sky-700 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-sky">{v.filename}</button>
                          {d.description && <span className="block text-xs text-slate-600">{d.description}</span>}
                          <span className="mt-0.5 flex flex-wrap gap-1">
                            {d.outdated && <Chip tone="amber">Outdated</Chip>}
                            {d.containsPersonalData && <Chip tone="red" title="Kept out of the visit pack">Personal data</Chip>}
                          </span>
                        </td>
                        <td className={cn(td, 'whitespace-nowrap text-xs')}>{yearsLabel(d.years)}</td>
                        <td className={td}>
                          <button type="button" onClick={() => toggle(open, d.id, setOpen)} aria-expanded={expanded} className="inline-flex items-center gap-1 text-xs text-slate-700 hover:text-navy focus:outline-none focus-visible:ring-2 focus-visible:ring-sky">
                            {expanded ? <ChevronDown size={13} aria-hidden /> : <ChevronRight size={13} aria-hidden />} v{v.n}{d.versions.length > 1 && <span className="text-slate-500"> of {d.versions.length}</span>}
                          </button>
                        </td>
                        <td className={cn(td, 'whitespace-nowrap text-xs')}>{formatBytes(v.size)}</td>
                        <td className={cn(td, 'text-xs')}>{userName(v.uploadedBy)}</td>
                        <td className={cn(td, 'whitespace-nowrap text-xs')}>{fmtDate(v.uploadedAt)}</td>
                        <td className={td}><Chip tone={DOC_STATE[d.state].tone}>{DOC_STATE[d.state].label}</Chip></td>
                        <td className={td}>
                          <span className="flex flex-wrap gap-1">
                            <Btn size="sm" variant="ghost" onClick={() => setView({ doc: d, version: v })} aria-label={`Preview ${v.filename}`}><Eye size={13} aria-hidden /> Preview</Btn>
                            <Btn size="sm" variant="ghost" onClick={() => download(d, v)} aria-label={`Download ${v.filename}`}><Download size={13} aria-hidden /> Download</Btn>
                            <Btn size="sm" variant="ghost" onClick={() => toggle(talk, d.id, setTalk)} aria-expanded={talking} aria-label={`Discussion for ${v.filename}`}><MessageSquare size={13} aria-hidden /> Discussion ({thread.filter((c) => c.kind === 'comment').length})</Btn>
                            <Btn size="sm" variant="ghost" disabled={!!verWhy} title={verWhy ?? undefined} onClick={() => { setVersionFor(d.id); verRef.current?.click(); }}><FilePlus2 size={13} aria-hidden /> New version</Btn>
                            {canReview && <Btn size="sm" variant="ghost" onClick={() => { const r = setOutdated(d.id, !d.outdated); notify(r.ok ? (d.outdated ? 'Marked as current.' : 'Marked as outdated.') : r.message); }}><History size={13} aria-hidden /> {d.outdated ? 'Mark current' : 'Mark outdated'}</Btn>}
                            <Btn size="sm" variant="danger" disabled={!!delWhy} title={delWhy ?? 'Moves to the recycle bin'} onClick={() => { const r = deleteDocument(d.id); notify(r.ok ? 'Moved to the recycle bin.' : r.message); }}><Trash2 size={13} aria-hidden /> Delete</Btn>
                          </span>
                          {steps.length > 0 && (
                            <span className="mt-1 flex flex-wrap items-center gap-1">
                              <span className="text-[11px] font-semibold text-slate-500">Next step:</span>
                              {steps.map((a) => <Btn key={a} size="sm" variant={a === 'request_changes' ? 'danger' : 'outline'} onClick={() => step(d, a)}>{ACTION_LABEL[a]}</Btn>)}
                            </span>
                          )}
                        </td>
                      </tr>
                      {ask?.docId === d.id && (
                        <tr>
                          <td colSpan={8} className="bg-amber-50 px-4 py-3">
                            <label className="block text-xs font-semibold text-amber-900">What needs to change? The owner will see this.
                              <textarea aria-label="Reason for requesting changes" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} className="mt-1 w-full rounded border border-amber-300 bg-white p-2 text-sm font-normal focus:border-sky focus:outline-none focus:ring-1 focus:ring-sky" />
                            </label>
                            <div className="mt-2 flex gap-2"><Btn size="sm" onClick={sendReason}><Send size={13} aria-hidden /> Request changes</Btn><Btn size="sm" variant="outline" onClick={() => setAsk(null)}>Cancel</Btn></div>
                          </td>
                        </tr>
                      )}
                      {talking && (
                        <tr>
                          <td colSpan={8} className="bg-slate-50 px-4 py-3">
                            <p className="mb-2 text-xs font-semibold text-slate-600">Discussion</p>
                            {thread.length === 0 ? <p className="text-xs text-slate-500">No messages yet.</p> : (
                              <ul className="space-y-2">
                                {thread.map((c) => (
                                  <li key={c.id} className="rounded border border-slate-200 bg-white p-2 text-sm">
                                    <p className="flex flex-wrap items-center gap-2 text-xs text-slate-500"><strong className="text-slate-800">{userName(c.authorId)}</strong>{c.kind !== 'comment' && <Chip tone={KIND_CHIP[c.kind].tone}>{KIND_CHIP[c.kind].label}</Chip>}<span>{ago(c.at)}</span></p>
                                    <p className="mt-0.5 text-slate-800">{c.body}</p>
                                  </li>
                                ))}
                              </ul>
                            )}
                            {canTalk ? (
                              <div className="mt-2 flex gap-2">
                                <textarea aria-label={`Write a comment on ${v.filename}`} rows={2} value={draft[d.id] ?? ''} onChange={(e) => setDraft((x) => ({ ...x, [d.id]: e.target.value }))} placeholder="Write a comment" className="w-full rounded border border-slate-300 p-2 text-sm focus:border-sky focus:outline-none focus:ring-1 focus:ring-sky" />
                                <Btn size="sm" disabled={!(draft[d.id] ?? '').trim()} onClick={() => post(d)}><Send size={13} aria-hidden /> Send</Btn>
                              </div>
                            ) : <p className="mt-2 text-xs text-slate-500">{denyReason(actor, 'doc.comment', t)}</p>}
                          </td>
                        </tr>
                      )}
                      {expanded && (
                        <tr>
                          <td colSpan={8} className="bg-slate-50 px-4 py-2">
                            <p className="mb-1 text-xs font-semibold text-slate-600">Version history</p>
                            <ul className="space-y-1 text-xs">
                              {[...d.versions].reverse().map((x) => (
                                <li key={x.id} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                                  <strong>v{x.n}</strong>
                                  <span>{x.filename}</span>
                                  <span className="text-slate-500">{formatBytes(x.size)} · {fmtDate(x.uploadedAt)} · {userName(x.uploadedBy)}</span>
                                  <span className="font-mono text-slate-500" title={`SHA-256 ${x.sha256}`}>{x.sha256.slice(0, 12)}…</span>
                                  {x.note && <span className="text-slate-700">“{x.note}”</span>}
                                  <button type="button" onClick={() => setView({ doc: d, version: x })} className="text-sky-700 hover:underline">Preview</button>
                                  <button type="button" onClick={() => download(d, x)} className="text-sky-700 hover:underline">Download</button>
                                </li>
                              ))}
                            </ul>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <input ref={verRef} type="file" accept={ACCEPT_ATTR} className="sr-only" aria-label="Choose the new version" onChange={(e) => onVersionPicked(e.target.files?.[0])} />
      </Card>

      {view && <Preview doc={view.doc} version={view.version} fileTitle={f.title} onClose={() => setView(null)} />}

      {bin.length > 0 && (
        <Card title={`Recycle bin (${bin.length})`}>
          <ul className="divide-y divide-slate-100 text-sm">
            {bin.map((d) => {
              const why = denyReason(actor, 'doc.delete', docTarget(d));
              return (
                <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <span>{currentVersion(d).filename} <span className="text-xs text-slate-500">deleted {fmtDate(d.deleted!.at)} by {userName(d.deleted!.by)}</span></span>
                  <Btn size="sm" variant="outline" disabled={!!why} title={why ?? undefined} onClick={() => { const r = restoreDocument(d.id); notify(r.ok ? 'Restored.' : r.message); }}><RotateCcw size={13} aria-hidden /> Restore</Btn>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </>
  );
}
