import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  Activity, ArrowDownToLine, ArrowDownUp, ArrowLeftRight, ArrowRight, BarChart3, Braces, Check, ChevronDown,
  ChevronRight, CircleAlert, Clipboard, Clock3, Database, FileCode2, FileJson, GitFork, Globe2, HardDrive,
  Link2, LockKeyhole, Minus, Pause, Play, Plus, Radio, Search, Shield, ShieldCheck, Sparkles, Terminal,
  Trash2, TriangleAlert, UploadCloud, X,
} from 'lucide-react'
import {
  defaultRules, demoSpans, fmt, indexFix, issueText, joinFix, liveSpan, makeSnapshot, parseCapture, readSnapshot,
  rulesList, sampleHar, sampleSql, subspans, totalTime, type Capture, type Plan, type Proof, type Rules, type Span,
} from './netlens'

const panel = 'rounded-xl border border-line bg-panel'
const button = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-3.5 font-medium transition-colors disabled:cursor-not-allowed disabled:text-zinc-500 disabled:opacity-70'
const outline = `${button} border border-line bg-[#16161a] text-zinc-200 enabled:hover:border-zinc-600 enabled:hover:bg-zinc-800`
const primary = `${button} border border-blue-400/25 bg-blue-600 text-white enabled:hover:bg-blue-500`
const quiet = `${button} text-muted hover:bg-white/5 hover:text-white`
const tag = 'inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-medium'
const greenTag = `${tag} border-emerald-500/25 bg-emerald-500/10 text-emerald-300`
const amberTag = `${tag} border-amber-500/25 bg-amber-500/10 text-amber-300`
const redTag = `${tag} border-red-500/25 bg-red-500/10 text-red-300`
const dimTag = `${tag} border-line bg-white/[.035] text-zinc-300`
const blueTag = `${tag} border-blue-500/25 bg-blue-500/10 text-blue-300`
const tabs = [
  { title: 'Import & Privacy Shield', icon: ShieldCheck, id: 'import' },
  { title: 'Trace Waterfall & Bottlenecks', icon: Activity, id: 'trace' },
  { title: 'SQL EXPLAIN Tree', icon: GitFork, id: 'sql' },
] as const
type Tab = typeof tabs[number]['id']
const filterOptions = ['All', 'Slow > 300ms', 'N+1 Suspect', 'Duplicate Calls', 'Large Payload'] as const
type Filter = typeof filterOptions[number]

function Brand() {
  return <div className="flex shrink-0 items-center gap-2.5">
    <span className="grid size-8 place-items-center rounded-[9px] border border-blue-400/30 bg-[#132448] text-blue-300 shadow-[0_0_18px_#3b82f626]">
      <svg viewBox="0 0 24 24" width="21" height="21" fill="none" aria-hidden="true"><path d="M12 2.8 21 18H3L12 2.8Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round"/><path d="m3.2 17.7 8.9-5 8.7 5M12 3.4v9.3l.1 5.2" stroke="currentColor" strokeWidth="1.15" strokeLinejoin="round"/></svg>
    </span>
    <span className="text-lg font-bold tracking-[-.055em]">NetLens</span>
    <span className={`${dimTag} hidden text-muted sm:inline-flex`}>Local-First</span>
  </div>
}

function CopyButton({ value, label = 'Copy', className = outline }: { value: string; label?: string; className?: string }) {
  const [state, setState] = useState<'idle' | 'ok' | 'fail'>('idle')
  useEffect(() => {
    if (state === 'idle') return
    const timer = window.setTimeout(() => setState('idle'), 1900)
    return () => window.clearTimeout(timer)
  }, [state])
  return <button type="button" className={className} onClick={async () => {
    try { await navigator.clipboard.writeText(value); setState('ok') } catch { setState('fail') }
  }}>{state === 'ok' ? <Check size={15} /> : <Clipboard size={15} />}<span aria-live="polite">{state === 'ok' ? 'Copied' : state === 'fail' ? 'Copy unavailable' : label}</span></button>
}

function Dialog({ title, children, close }: { title: string; children: ReactNode; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])
  return <dialog ref={ref} aria-labelledby="dialog-title" onCancel={e => { e.preventDefault(); close() }} onClick={e => { if (e.target === e.currentTarget) close() }}
    className="fixed inset-0 m-auto w-[min(94vw,620px)] rounded-2xl border border-line bg-panel p-0 text-zinc-100 shadow-2xl backdrop:bg-black/75 backdrop:backdrop-blur-sm">
    <div className="p-6">
      <div className="mb-4 flex items-center justify-between gap-4"><h2 id="dialog-title" className="text-xl font-semibold tracking-tight">{title}</h2><button type="button" onClick={close} aria-label="Close dialog" className={quiet}><X size={18}/></button></div>
      {children}
    </div>
  </dialog>
}

function DropArtwork() {
  return <svg aria-hidden="true" viewBox="0 0 1140 240" preserveAspectRatio="xMidYMid slice" className="pointer-events-none absolute inset-0 size-full" fill="none">
    <defs>
      <pattern id="dots" width="18" height="18" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="#6288ce" opacity=".34"/></pattern>
      <radialGradient id="dotFade"><stop offset=".18" stopColor="white" stopOpacity="0"/><stop offset=".74" stopColor="white" stopOpacity=".85"/><stop offset="1" stopColor="white" stopOpacity=".48"/></radialGradient>
      <mask id="dotsMask"><rect width="1140" height="240" fill="url(#dotFade)"/></mask>
      <linearGradient id="circuit"><stop stopColor="#2a528d" stopOpacity="0"/><stop offset=".6" stopColor="#4a78c7" stopOpacity=".47"/><stop offset="1" stopColor="#4a78c7" stopOpacity="0"/></linearGradient>
    </defs>
    <rect width="1140" height="240" fill="url(#dots)" mask="url(#dotsMask)"/>
    <g stroke="url(#circuit)">
      <path d="M15 65h109l26 26h91m-230 78h88l35-35h92m-45-115v35l38 38v53l38 38h80"/>
      <path d="M1130 56h-111l-28 28h-91m230 87h-87l-35-35h-60m-2-117v31l-35 36v62l-40 40h-54"/>
      <path d="M72 222h110l31-31h50m805 31H958l-31-31h-50"/>
    </g>
    <g fill="#5a85d5" opacity=".5"><circle cx="150" cy="91" r="2.5"/><circle cx="134" cy="134" r="2.5"/><circle cx="219" cy="145" r="2.5"/><circle cx="991" cy="84" r="2.5"/><circle cx="1008" cy="136" r="2.5"/><circle cx="911" cy="148" r="2.5"/></g>
    <g stroke="#4774b9" opacity=".4"><path d="M76 95v10m-5-5h10m980 4v10m-5-5h10M268 53v10m-5-5h10m595 145v10m-5-5h10"/><circle cx="1019" cy="49" r="4"/><circle cx="99" cy="174" r="4"/></g>
  </svg>
}

function CodeProof({ lines, rules, safe }: { lines: Proof[]; rules: Rules; safe: boolean }) {
  return <div className="min-h-[208px] overflow-auto px-3 py-3 sm:px-4">
    {lines.length === 0 ? <div className="p-3 text-muted">No headers or preview fields in this capture.</div> : lines.map((line, i) => {
      const redacted = Boolean(line.rule && rules[line.rule])
      return <div key={i} className={`flex min-h-[26px] min-w-max items-baseline rounded px-1.5 font-mono text-sm leading-[26px] ${redacted ? safe ? 'bg-emerald-500/10' : 'bg-red-500/10' : ''}`}>
        <span aria-hidden="true" className="mr-3 w-4 shrink-0 select-none text-right text-muted">{i + 1}</span>
        <code className="text-zinc-300">{line.label && <>{line.label} </>}<span className={redacted ? safe ? 'text-emerald-300' : 'text-red-300' : !line.label ? 'text-blue-300' : 'text-zinc-300'}>{safe && redacted ? line.safe : line.value}</span></code>
      </div>
    })}
  </div>
}

function ImportView({ capture, rules, setRules, load, jump, openPaste, importFile, error }: {
  capture: Capture; rules: Rules; setRules: (rules: Rules) => void; load: (c: Capture) => void; jump: () => void;
  openPaste: () => void; importFile: (file: File) => void; error: string;
}) {
  const fileInput = useRef<HTMLInputElement>(null)
  const [drag, setDrag] = useState(false)
  const [allProof, setAllProof] = useState(false)
  const redactions = capture.proof.filter(line => line.rule && rules[line.rule]).length
  const lines = allProof ? capture.proof.slice(0, 100) : capture.proof.slice(0, 7)
  return <div className="space-y-7">
    <section aria-label="Import a capture" className={`relative isolate overflow-hidden rounded-xl border border-dashed transition-colors ${drag ? 'border-blue-400 bg-[#172f55]' : 'border-[#335180] bg-[radial-gradient(ellipse_at_50%_0%,#14213c_0%,#0e1423_60%,#0c111c_100%)]'}`}
      onDragOver={e => { e.preventDefault(); setDrag(true) }} onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDrag(false) }} onDrop={e => {
        e.preventDefault(); setDrag(false)
        const file = e.dataTransfer.files[0]
        if (file) importFile(file)
      }}>
      <DropArtwork/>
      <div className="relative flex flex-col items-center px-4 py-[23px] text-center">
        <div className="mb-3 grid size-11 place-items-center rounded-xl border border-blue-400/30 bg-[#1a2e53] text-blue-300 shadow-[0_0_26px_#3b82f632]"><UploadCloud size={22}/></div>
        <h2 className="text-lg font-semibold tracking-[-.025em]">Drop a capture to get started</h2>
        <p className="mt-1.5 text-zinc-300">Drop a <button className="font-mono font-medium text-blue-300 underline decoration-blue-400/60 underline-offset-4 hover:text-white" onClick={() => fileInput.current?.click()}>.har file</button> or <button onClick={openPaste} className="font-medium text-blue-300 underline decoration-blue-400/60 underline-offset-4 hover:text-white">paste PostgreSQL EXPLAIN ANALYZE JSON</button>.</p>
        <div className="mt-3 flex flex-wrap justify-center gap-2.5">
          <button onClick={() => load(sampleHar)} className={`${outline} border-[#2e4163] bg-[#141e31]`}><FileCode2 size={16} className="text-blue-300"/>Load Sample: Slow E-commerce .har <span className="hidden text-muted sm:inline">(N+1 Issue)</span></button>
          <button onClick={() => load(sampleSql)} className={`${outline} border-[#2e4163] bg-[#141e31]`}><Database size={15} className="text-violet-300"/>Load Sample: Slow SQL EXPLAIN</button>
        </div>
        <p className="mt-3 flex items-center gap-1.5 text-sm text-muted"><LockKeyhole size={13} className="text-emerald-300"/> Processed 100% in your browser</p>
        <input ref={fileInput} type="file" accept=".har,.json,application/json" className="hidden" onChange={e => { if (e.target.files?.[0]) importFile(e.target.files[0]); e.target.value = '' }} />
      </div>
    </section>
    {error && <div role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-red-200">{error}</div>}
    <section aria-labelledby="privacy-title">
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5"><ShieldCheck size={19} className="text-emerald-400"/><h2 id="privacy-title" className="text-lg font-semibold tracking-[-.025em]">Privacy Redaction Proof</h2><span className={dimTag}>Before vs After</span></div>
          <p className="mt-1 text-muted">Compare the original capture with what’s safe to share.</p>
        </div>
        <div className={`${greenTag} px-3 py-2 text-sm`}><ShieldCheck size={15}/><span>{fmt(redactions)} sensitive fields redacted locally <span className="mx-1 text-emerald-400/70">•</span> 0 bytes sent to cloud</span></div>
      </div>
      <div className={`${panel} overflow-hidden`}>
        <div className="grid lg:grid-cols-2 lg:divide-x lg:divide-line">
          <div className="min-w-0 border-b border-line lg:border-b-0">
            <div className="flex min-h-[52px] items-center justify-between gap-3 border-b border-line bg-[#151518] px-4 py-2">
              <div className="flex items-center gap-2.5 font-semibold"><span className="size-2 rounded-full bg-red-400"/><span>Raw Local Input</span></div>
              <span className={`${dimTag} whitespace-nowrap`}><LockKeyhole size={12}/> Never uploaded</span>
            </div>
            <div className="flex min-h-[45px] items-center gap-2 border-b border-line bg-[#121215] px-4 text-muted"><FileJson size={15} className="shrink-0"/><span className="truncate font-mono text-sm" title={capture.name}>{capture.name}</span></div>
            <CodeProof lines={lines} rules={rules} safe={false}/>
          </div>
          <div className="min-w-0">
            <div className="flex min-h-[52px] items-center justify-between gap-3 border-b border-line bg-[#151518] px-4 py-2">
              <div className="flex items-center gap-2.5 font-semibold"><span className="size-2 rounded-full bg-emerald-400"/><span>Sanitized Snapshot</span></div>
              <span className={`${greenTag} whitespace-nowrap`}><Check size={12}/> Ready for AI / Share</span>
            </div>
            <div aria-label="Redaction rules" className="flex min-h-[45px] flex-wrap items-center gap-x-3 border-b border-line bg-[#121215] px-4">
              {rulesList.map(([key, label]) => <label key={key} className="flex min-h-11 cursor-pointer items-center gap-1.5 whitespace-nowrap text-sm text-zinc-300 hover:text-white" title={`Toggle ${label} redaction`}><input type="checkbox" checked={rules[key]} onChange={() => setRules({ ...rules, [key]: !rules[key] })} className="size-3.5 accent-emerald-400"/>{label}</label>)}
            </div>
            <CodeProof lines={lines} rules={rules} safe/>
          </div>
        </div>
        <div className="flex min-h-[51px] flex-wrap items-center justify-between gap-x-4 border-t border-line bg-[#101013] px-4">
          <p className="flex items-center gap-2 py-2 text-muted"><Shield size={15} className="shrink-0 text-emerald-400"/>{Object.values(rules).every(Boolean) ? 'All five redaction rules are active.' : 'Preview only: one or more rules are disabled.'}</p>
          {capture.proof.length > 7 && <button onClick={() => setAllProof(!allProof)} className={quiet} aria-expanded={allProof}>{allProof ? 'Show preview' : `View all ${Math.min(capture.proof.length, 100)} fields`}<ChevronDown size={15} className={allProof ? 'rotate-180' : ''}/></button>}
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3"><div className="flex min-w-0 items-center gap-2 text-muted"><span className="size-2 shrink-0 rounded-full bg-emerald-400"/><span className="truncate">{capture.demo ? 'Sample capture loaded' : capture.name}</span></div><button className={outline} onClick={jump}>Jump to Analysis <ArrowRight size={16} className="text-blue-300"/></button></div>
    </section>
  </div>
}

const timingLabels = ['DNS', 'Connect', 'TTFB', 'Download']
const timingColors = ['bg-violet-400', 'bg-sky-400', 'bg-blue-500', 'bg-teal-400']
const finding = {
  n1: ['Classic N+1 Query Pattern detected', '50 sequential SELECTs inside a loop make one route responsible for most of the wait.'],
  duplicate: ['Repeated request detected', 'The same method and route appear multiple times. Check whether batching or deduplication can remove the repeat work.'],
  heavy: ['Heavy response payload', 'The response is large enough to slow down the download phase. Check whether pagination, field projection, or compression can reduce it.'],
  error: ['Server error response', 'The server returned a 5xx response. Inspect application logs for the matching request before retrying.'],
}

function Inspector({ span, close }: { span?: Span; close?: () => void }) {
  if (!span) return <aside className={`${panel} grid min-h-62 place-items-center p-6 text-center text-muted`}>Select a request to inspect its timing and findings.</aside>
  const timing = span.timing ?? []
  const timingTotal = timing.reduce((a, b) => a + b, 0)
  const details = span.issue ? finding[span.issue] : undefined
  const demoFix = span.issue === 'n1' && span.demo
  return <aside className={`${panel} min-w-0 self-start overflow-hidden`}>
    <div className="flex min-h-[57px] items-center justify-between gap-2 border-b border-line px-4"><h2 className="flex items-center gap-2 font-semibold"><Terminal size={17} className="text-blue-300"/> Span Inspector</h2>{close ? <button className={quiet} aria-label="Close inspector" onClick={close}><X size={16}/></button> : <span className={dimTag}>HTTP</span>}</div>
    <div className="space-y-4 p-4">
      <div className="flex flex-wrap items-start gap-2 font-mono text-sm"><span className={blueTag}>{span.method}</span><span className="min-w-0 flex-1 break-all py-1">{span.route}</span><span className={span.status >= 500 ? redTag : greenTag}>{span.status || '—'}</span></div>
      <div className="grid grid-cols-3 gap-2 rounded-lg border border-line bg-canvas p-3">
        {[['Duration', `${fmt(span.ms)} ms`], ['SQL queries', fmt(span.sql)], ['Payload', `${fmt(span.bytes / 1000)} KB`]].map(([k, v]) => <div key={k}><p className="text-muted">{k}</p><p className="mt-1 break-words font-mono font-medium">{v}</p></div>)}
      </div>
      <div><h3 className="mb-2 font-medium">Timing breakdown</h3>{timingTotal > 0 ? <>
        <div className="flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-zinc-800" aria-hidden="true">{timing.map((n, i) => <span key={i} className={timingColors[i]} style={{ width: `${n / timingTotal * 100}%`, minWidth: n > 0 ? '3px' : 0 }}/>)}</div>
        <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 text-muted">{timingLabels.map((l, i) => <span className="flex items-center gap-1.5" key={l}><span className={`size-2 rounded-full ${timingColors[i]}`}/>{l} <span className="font-mono text-zinc-200">{fmt(timing[i] ?? 0)}ms</span></span>)}</div>
      </> : <p className="text-muted">No phase-level timing was recorded.</p>}</div>
      {details ? <div className={`rounded-lg border p-3 ${span.issue === 'n1' || span.issue === 'error' ? 'border-red-500/30 bg-red-500/[.08]' : 'border-amber-500/30 bg-amber-500/[.08]'}`}>
        <p className={`flex items-center gap-2 font-semibold ${span.issue === 'n1' || span.issue === 'error' ? 'text-red-300' : 'text-amber-300'}`}><TriangleAlert size={16}/>Rule Engine Finding</p><p className="mt-2 font-medium">{span.issue === 'n1' && !span.demo ? 'Possible N+1 query pattern' : details[0]}</p><p className="mt-1 text-zinc-300">{span.issue === 'n1' && !span.demo ? `${span.sql} SQL queries were recorded. Inspect query fingerprints before confirming repeated SELECTs.` : details[1]}</p>
      </div> : <p className="flex items-center gap-2 rounded-lg border border-emerald-500/25 bg-emerald-500/[.07] p-3 text-emerald-300"><Check size={16}/> No bottleneck rule triggered.</p>}
      {span.sql > 0 && <div className="space-y-2"><h3 className="font-medium">SQL spans</h3>{demoFix ? subspans.slice(1).map(([label, ms]) => <div key={label} className="flex items-start justify-between gap-2 rounded border border-line px-2 py-1.5 font-mono text-sm"><code className="break-words text-zinc-300">{label}</code><span className="shrink-0 text-muted">{fmt(ms)}ms</span></div>) : <p className="text-muted">Individual SQL statements were not included in this event.</p>}</div>}
      {demoFix && <div className="space-y-2.5 rounded-lg border border-blue-500/25 bg-blue-500/[.055] p-3">
        <h3 className="flex items-center gap-2 font-semibold"><Sparkles size={16} className="text-blue-300"/>AI Root-Cause &amp; Fix</h3>
        <p className="text-muted">Demo: AI only received sanitized summary: 180 tokens. No AI call is made by this app.</p>
        <p className="text-zinc-200">Fetch customer names in one JOIN instead of inside a loop. Estimated sample improvement: <strong className="text-emerald-300">1,240ms → ~45ms</strong>.</p>
        <pre className="overflow-auto rounded-md border border-line bg-canvas p-2.5 font-mono text-sm leading-6"><code><span className="text-red-300">- 50× SELECT name FROM customers…</span>{'\n'}<span className="text-emerald-300">{joinFix.split('\n').map(line => `+ ${line}`).join('\n')}</span></code></pre>
        <CopyButton value={`Review this synthetic N+1 fixture and suggest a test for the single-query fix:\n${joinFix}`} label="Copy Fix Prompt"/>
      </div>}
    </div>
  </aside>
}

function Issue({ span }: { span: Span }) {
  return span.issue ? <span className={span.issue === 'n1' || span.issue === 'error' ? redTag : amberTag}>{issueText(span)}</span> : <span className="text-muted">—</span>
}

function TraceView({ capture, onEmpty }: { capture: Capture; onEmpty: () => void }) {
  const [filter, setFilter] = useState<Filter>('All')
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState(capture.spans[0]?.id)
  const [expanded, setExpanded] = useState(Boolean(capture.spans[0]?.demo))
  const length = totalTime(capture.spans)
  const max = Math.max(1, length)
  const matches = capture.spans.filter(s => `${s.method} ${s.route}`.toLowerCase().includes(search.trim().toLowerCase()) &&
    (filter === 'All' || (filter === 'Slow > 300ms' && s.ms > 300) || (filter === 'N+1 Suspect' && s.issue === 'n1') ||
      (filter === 'Duplicate Calls' && s.issue === 'duplicate') || (filter === 'Large Payload' && s.issue === 'heavy')))
  const row = matches.find(s => s.id === selected) ?? matches[0]
  if (!capture.spans.length) return <Empty icon={<Activity size={25}/>} title="No HTTP traces in this capture" text="Import a HAR file or load the e-commerce demo to open a request waterfall." action="Open Import" onClick={onEmpty}/>
  const stats = [
    ['Total Load Time', `${fmt(length)}ms`, 'From first request to last', Clock3],
    ['Requests / Spans', `${fmt(capture.spans.length)} requests`, `${fmt(capture.spans.reduce((sum, s) => sum + s.sql, 0))} SQL spans`, ArrowDownUp],
    ['Critical Bottlenecks', `${fmt(capture.spans.filter(s => s.issue === 'n1' || s.issue === 'error' || s.issue === 'duplicate').length)} flagged`, 'Rule engine findings', CircleAlert],
    ['Est. Payload Saved', capture.demo ? '412 KB' : '—', capture.demo ? 'Potential reduction' : 'No estimate available', HardDrive],
  ] as const
  return <div className="space-y-5">
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{stats.map(([title,value,hint,Icon], i) => <div key={title} className={`${panel} p-4`}><p className="flex items-center gap-2 text-muted"><Icon size={16} className={i === 2 ? 'text-red-300' : 'text-blue-300'}/>{title}</p><p className={`mt-2 font-mono text-xl font-semibold tracking-tight ${i === 2 ? 'text-red-300' : ''}`}>{value}</p><p className="mt-1 text-muted">{hint}</p></div>)}</div>
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.85fr)_minmax(0,1fr)]">
      <section className={`${panel} min-w-0 overflow-hidden`}>
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-4"><h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight"><Activity className="text-blue-300" size={18}/>Request Waterfall</h2><label className="flex min-h-11 items-center gap-2 rounded-lg border border-line bg-canvas px-3 text-muted"><Search size={15}/><input value={search} onChange={e => setSearch(e.target.value)} className="w-36 bg-transparent text-zinc-100 placeholder:text-muted" placeholder="Search requests…" aria-label="Search requests"/></label></div>
        <div className="flex flex-wrap gap-1.5 px-4 py-3">{filterOptions.map(f => <button key={f} aria-pressed={filter === f} className={`${button} border px-2.5 ${filter === f ? 'border-blue-500/35 bg-blue-500/15 text-blue-200' : 'border-transparent text-muted hover:bg-white/5 hover:text-white'}`} onClick={() => setFilter(f)}>{f}</button>)}</div>
        <div className="overflow-x-auto">
          <div className="min-w-[620px]">
            <div className="grid grid-cols-[minmax(265px,1.13fr)_minmax(0,1fr)_86px] items-center border-y border-line bg-canvas px-4 py-2.5 text-muted"><span>Request</span><div className="flex justify-between gap-2 font-mono text-xs">{[0,.25,.5,.75,1].map(f => <span key={f}>{Math.round(length * f)}ms</span>)}</div><span className="text-right">Duration</span></div>
            <div className="max-h-[560px] overflow-y-auto">
              {matches.length === 0 && <p className="p-8 text-center text-muted">No requests match this filter.</p>}
              {matches.map(s => {
                const hasChildren = s.issue === 'n1' && s.demo
                const tint = s.issue === 'n1' || s.issue === 'error' ? 'bg-red-400' : s.issue ? 'bg-amber-400' : 'bg-emerald-400'
                return <div key={s.id} className="border-b border-line last:border-b-0">
                  <div className={`relative grid min-h-[55px] grid-cols-[minmax(265px,1.13fr)_minmax(0,1fr)_86px] items-center px-4 ${row?.id === s.id ? 'bg-blue-500/[.09]' : 'hover:bg-white/[.04]'}`}>
                    <button className="absolute inset-0 z-10 rounded-sm" onClick={() => setSelected(s.id)} aria-pressed={row?.id === s.id} aria-label={`Inspect ${s.method} ${s.route}`}/>
                    <div className="pointer-events-none flex min-w-0 items-center gap-1.5 pr-2">
                      {hasChildren ? <button aria-label={expanded ? 'Collapse SQL spans' : 'Expand SQL spans'} aria-expanded={expanded} onClick={() => setExpanded(!expanded)} className="pointer-events-auto relative z-20 -ml-2 grid size-11 shrink-0 place-items-center rounded hover:bg-white/10"><ChevronRight size={16} className={expanded ? 'rotate-90' : ''}/></button> : <span className="w-2 shrink-0"/>}
                      <div className="min-w-0"><p className="truncate font-mono" title={`${s.method} ${s.route}`}><span className="text-blue-300">{s.method}</span> {s.route}</p><div className="mt-0.5 flex items-center gap-2"><span className={`font-mono text-xs ${s.status >= 500 ? 'text-red-300' : 'text-emerald-300'}`}>{s.status}</span>{s.issue && <Issue span={s}/>}</div></div>
                    </div>
                    <div className="relative h-full bg-[linear-gradient(to_right,#27272a_1px,transparent_1px)] bg-[length:25%_100%]"><span className={`absolute top-1/2 h-2.5 min-w-1 -translate-y-1/2 rounded-sm ${tint}`} style={{ left: `${Math.min(99, s.start / max * 100)}%`, width: `${s.ms / max * 100}%` }}/></div>
                    <span className="text-right font-mono text-sm">{fmt(s.ms)}ms</span>
                  </div>
                  {hasChildren && expanded && <div className="bg-[#0d0d10] py-1.5">
                    {subspans.map(([label, ms], i) => <div key={label} className="grid min-h-9 grid-cols-[minmax(265px,1.13fr)_minmax(0,1fr)_86px] items-center px-4"><div className="flex min-w-0 items-center gap-2 pl-8 pr-3 font-mono text-sm"><span className="shrink-0 text-zinc-500">└</span>{i === 2 && <TriangleAlert size={14} className="shrink-0 text-amber-300"/>}<span className="truncate" title={label}>{label}</span></div><div className="relative h-full bg-[linear-gradient(to_right,#27272a_1px,transparent_1px)] bg-[length:25%_100%]"><span className={`absolute top-1/2 h-1.5 min-w-1 -translate-y-1/2 rounded ${i === 2 ? 'bg-red-400' : 'bg-blue-400'}`} style={{ left: `${(s.start + (i === 0 ? 0 : i === 1 ? 14 : 32)) / max * 100}%`, width: `${ms / max * 100}%` }}/></div><span className="text-right font-mono text-sm text-muted">{fmt(ms)}ms</span></div>)}
                  </div>}
                </div>
              })}
            </div>
          </div>
        </div>
        <p className="border-t border-line px-4 py-3 text-muted">Showing {matches.length} of {capture.spans.length} requests</p>
      </section>
      <Inspector span={row}/>
    </div>
  </div>
}

function Empty({ icon, title, text, action, onClick }: { icon: ReactNode; title: string; text: string; action?: string; onClick?: () => void }) {
  return <div className={`${panel} grid min-h-64 place-items-center p-6 text-center`}><div className="max-w-md"><div className="mx-auto mb-3 grid size-12 place-items-center rounded-xl border border-blue-500/30 bg-blue-500/10 text-blue-300">{icon}</div><h2 className="text-lg font-semibold">{title}</h2><p className="mb-4 mt-1 text-muted">{text}</p>{action && <button onClick={onClick} className={outline}>{action}<ArrowRight size={15}/></button>}</div></div>
}

function PlanBranch({ plan, rootMs, selected, onSelect }: { plan: Plan; rootMs: number; selected: string; onSelect: (p: Plan) => void }) {
  const percent = rootMs > 0 ? Math.round(plan.ms / rootMs * 100) : 0
  return <div className="flex min-w-64 flex-col items-center">
    <button onClick={() => onSelect(plan)} aria-pressed={plan.id === selected} className={`w-64 min-w-0 rounded-xl border p-3.5 text-left transition-colors hover:bg-[#1b1b23] ${plan.tone === 'bad' ? 'border-red-400/65 bg-[#1a1216] shadow-[0_0_20px_#ef444422]' : plan.tone === 'good' ? 'border-emerald-500/45 bg-[#101a17]' : 'border-[#35517c] bg-[#141b2b]'} ${plan.id === selected ? 'ring-2 ring-blue-400/70 ring-offset-2 ring-offset-canvas' : ''}`}>
      <span className={`mb-2 ${plan.tone === 'bad' ? redTag : plan.tone === 'good' ? greenTag : blueTag}`}>{plan.tone === 'bad' ? `BOTTLENECK: ${percent}% time` : plan.tone === 'good' ? 'Indexed access' : 'Execution node'}</span>
      <span className="block break-words font-mono font-semibold">{plan.title}</span>
      <span className="mt-2 block font-mono text-muted">actual: <span className="text-zinc-100">{fmt(plan.ms)}ms</span> · {fmt(plan.rows)} rows</span>
      {plan.removed > 0 && <span className="mt-1 block font-mono text-muted">rows removed: {fmt(plan.removed)}</span>}
      {plan.estimate !== plan.rows && <span className="mt-1 block font-mono text-amber-300">est: {fmt(plan.estimate)} vs actual: {fmt(plan.rows)}</span>}
    </button>
    {plan.children.length > 0 && <div className="relative flex gap-6 pt-9">
      <svg aria-hidden="true" className="absolute left-[calc(50%-1px)] top-0 h-[18px] w-[2px] text-[#687b9e]"><path d="M1 0v18" stroke="currentColor"/></svg>
      {plan.children.map((child, i) => <div key={child.id} className="relative">
        <svg aria-hidden="true" className="absolute -top-[18px] left-0 h-[18px] w-full overflow-visible text-[#687b9e]">
          <line x1="50%" x2="50%" y1="0" y2="18" stroke="currentColor"/>
          {i > 0 && <line x1="-24" x2="50%" y1="0" y2="0" stroke="currentColor"/>}
          {i < plan.children.length - 1 && <line x1="50%" x2="100%" y1="0" y2="0" stroke="currentColor"/>}
        </svg>
        <PlanBranch plan={child} rootMs={rootMs} selected={selected} onSelect={onSelect}/>
      </div>)}
    </div>}
  </div>
}

function SqlView({ capture, onEmpty }: { capture: Capture; onEmpty: () => void }) {
  const [selected, setSelected] = useState(capture.plan?.children.find(p => p.tone === 'bad') ?? capture.plan)
  const [zoom, setZoom] = useState(100)
  if (!capture.plan || !selected) return <Empty icon={<Database size={25}/>} title="No SQL plan in this capture" text="Paste an EXPLAIN plan or load the slow SQL example to explore execution nodes." action="Open Import" onClick={onEmpty}/>
  const denominator = Math.max(selected.estimate, selected.rows, 1)
  return <section className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.85fr)_minmax(0,1fr)]">
    <div className={`${panel} min-w-0 overflow-hidden`}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2"><h2 className="flex items-center gap-2 text-lg font-semibold"><GitFork size={18} className="text-blue-300"/>Execution Plan</h2><div className="flex items-center gap-1"><button className={quiet} aria-label="Zoom out" onClick={() => setZoom(z => Math.max(60, z - 10))}><Minus size={16}/></button><button className={`${quiet} font-mono`} onClick={() => setZoom(100)} title="Reset zoom">{zoom}%</button><button className={quiet} aria-label="Zoom in" onClick={() => setZoom(z => Math.min(140, z + 10))}><Plus size={16}/></button></div></div>
      <div tabIndex={0} aria-label="Scrollable SQL execution diagram" className="min-h-[385px] overflow-auto bg-[#0d0e13] bg-[radial-gradient(#304064_1px,transparent_1px)] bg-[length:20px_20px] p-6"><div className="mx-auto w-max py-3" style={{ zoom: zoom / 100 }}><PlanBranch plan={capture.plan} rootMs={capture.plan.ms} selected={selected.id} onSelect={setSelected}/></div></div>
      <p className="border-t border-line px-4 py-3 font-mono text-muted">EXPLAIN (ANALYZE, BUFFERS)</p>
    </div>
    <aside className={`${panel} min-w-0 overflow-hidden`}>
      <div className="flex min-h-[57px] items-center gap-2 border-b border-line px-4 font-semibold"><Database size={17} className="text-blue-300"/>SQL Inspector</div>
      <div className="space-y-4 p-4">
        <h3 className="break-words font-mono font-semibold">{selected.title}</h3>
        <div className="grid grid-cols-2 gap-2">{[['Buffer hits', selected.hits], ['Disk reads', selected.reads]].map(([label, n]) => <div key={label} className="rounded-lg border border-line bg-canvas p-3"><p className="text-muted">{label}</p><p className="mt-1 font-mono text-lg">{fmt(Number(n))}</p></div>)}</div>
        <div><h3 className="mb-2 font-medium">Row estimation</h3>{[['Estimated', selected.estimate], ['Actual', selected.rows]].map(([label, n], i) => <div key={label} className="mb-2"><div className="mb-1 flex justify-between text-muted">{label}<span className="font-mono text-zinc-200">{fmt(Number(n))}</span></div><div className="h-2 rounded-full bg-zinc-800"><div className={`h-full rounded-full ${i ? 'bg-blue-400' : 'bg-amber-400'}`} style={{ width: `${Number(n) / denominator * 100}%` }}/></div></div>)}</div>
        {capture.demo && selected.tone === 'bad' && <div className="space-y-2.5 rounded-lg border border-blue-500/25 bg-blue-500/[.06] p-3"><h3 className="flex items-center gap-2 font-semibold"><Sparkles size={16} className="text-blue-300"/>Suggested index</h3><p className="text-muted">Test on a representative workload before applying.</p><pre className="overflow-auto whitespace-pre-wrap break-words rounded border border-line bg-canvas p-2 font-mono text-sm text-emerald-300">{indexFix}</pre><CopyButton value={indexFix} label="Copy SQL Fix"/></div>}
      </div>
    </aside>
  </section>
}

const ingest = 'http://localhost:3001/api/ingest'
const snippets = {
  'Next.js': `import { NextResponse } from 'next/server';\nexport function middleware(req, event) {\n  event.waitUntil(fetch('${ingest}', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({method:req.method, route:req.nextUrl.pathname}) }).catch(() => {}));\n  return NextResponse.next();\n}`,
  Flask: `@app.after_request\ndef netlens(response):\n    try: requests.post('${ingest}', json={'method': request.method, 'route': request.path, 'status': response.status_code}, timeout=0.05)\n    except requests.RequestException: pass\n    return response`,
  'ASP.NET': `app.Use(async (ctx, next) => {\n  var timer = System.Diagnostics.Stopwatch.StartNew();\n  try { await next(); } finally {\n    try { await client.PostAsJsonAsync("${ingest}", new { method = ctx.Request.Method, route = ctx.Request.Path.Value, status = ctx.Response.StatusCode, duration = timer.ElapsedMilliseconds }); } catch (HttpRequestException) { }\n  } });`,
}
type Lang = keyof typeof snippets
const seedFeed = (): Span[] => demoSpans.slice(0, 5).map((s, i) => ({ ...s, time: new Date(Date.now() - (i + 1) * 8500).toLocaleTimeString('en-GB', { hour12: false }) }))

function LiveView({ feed, paused, setPaused, simulate, clear, newest, selected, setSelected, listener }: {
  feed: Span[]; paused: boolean; setPaused: (p: boolean) => void; simulate: () => void; clear: () => void; newest: string;
  selected?: Span; setSelected: (s: Span | undefined) => void; listener: boolean;
}) {
  const [open, setOpen] = useState(true)
  const [lang, setLang] = useState<Lang>('Next.js')
  return <div className="space-y-4">
    <div className={`${panel} flex flex-wrap items-center justify-between gap-3 p-3`}>
      <div className="flex flex-wrap items-center gap-2.5"><code className="break-all rounded-md border border-line bg-canvas px-2.5 py-2 font-mono text-blue-200">POST {ingest}</code>
        <span className={paused ? amberTag : listener ? greenTag : blueTag}><span className={`size-2 rounded-full ${paused ? 'bg-amber-400' : listener ? 'bg-emerald-400' : 'bg-blue-400'}`}/>{paused ? 'Paused' : listener ? 'Listening (polling 1.5s)' : 'Demo · checking localhost (1.5s)'}</span></div>
      <div className="flex flex-wrap gap-2"><button className={outline} onClick={() => setPaused(!paused)} aria-pressed={paused}>{paused ? <Play size={15}/> : <Pause size={15}/>} {paused ? 'Resume Stream' : 'Pause Stream'}</button><button className={outline} onClick={clear}><Trash2 size={15}/>Clear Feed</button><button className={primary} onClick={simulate} disabled={paused}><Plus size={16}/>Simulate Live Request</button></div>
    </div>
    <section className={`${panel} overflow-hidden`}>
      <button onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="quick-connect" className="flex min-h-12 w-full items-center justify-between gap-2 px-4 py-2 text-left hover:bg-white/5"><span className="flex items-center gap-2 font-semibold"><Braces size={18} className="text-blue-300"/>Quick Connect <span className="hidden font-normal text-muted sm:inline">· Add 5 lines of Middleware</span></span><ChevronDown size={17} className={open ? 'rotate-180' : ''}/></button>
      {open && <div id="quick-connect" className="border-t border-line p-3.5">
        <p className="mb-2 text-muted">Optional: configure a local collector to accept POST events and return a JSON event array from <code className="break-all text-blue-200">GET http://localhost:3001/api/events</code>. Allow this app’s origin in the collector’s CORS settings. The browser will not forward captures to a hosted service.</p>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2"><div className="flex flex-wrap gap-1" aria-label="Middleware language">{(Object.keys(snippets) as Lang[]).map(l => <button key={l} aria-pressed={l === lang} onClick={() => setLang(l)} className={`${button} ${l === lang ? 'bg-blue-500/15 text-blue-200' : 'text-muted hover:bg-white/5'}`}>{l}</button>)}</div><CopyButton key={lang} value={snippets[lang]}/></div>
        <pre className="overflow-auto rounded-lg border border-line bg-canvas p-3 font-mono text-sm leading-6 text-blue-200"><code>{snippets[lang]}</code></pre>
        <p className="mt-2 text-muted">{lang === 'Next.js' ? 'This middleware emits request starts. Include status, duration, and sqlCount from your server instrumentation for complete spans.' : lang === 'Flask' ? 'Requires Flask’s request and the requests package. Add duration and sqlCount from your app instrumentation.' : 'Provide an injected HttpClient and enable System.Net.Http.Json. Add sqlCount from your database instrumentation.'}</p>
      </div>}
    </section>
    <div className={`grid items-start gap-4 ${selected ? 'xl:grid-cols-[minmax(0,1.85fr)_minmax(0,1fr)]' : ''}`}>
      <section className={`${panel} min-w-0 overflow-hidden`}>
        <div className="flex min-h-[57px] items-center justify-between gap-2 border-b border-line px-4"><h2 className="flex items-center gap-2 text-lg font-semibold"><Radio size={18} className="text-emerald-300"/>Live Request Stream</h2><span className={dimTag}>{feed.length} events</span></div>
        {feed.length ? <div className="overflow-x-auto"><table className="w-full min-w-[660px] text-left"><thead className="bg-canvas text-muted"><tr>{['Time','Method','Route','Duration','SQL queries','Issue','Status'].map(x => <th key={x} className="px-3 py-3 font-medium">{x}</th>)}</tr></thead><tbody>{feed.map(s => <tr key={s.id} className={`border-t border-line font-mono ${s.id === newest ? 'animate-new-row' : ''} ${s.id === selected?.id ? 'bg-blue-500/10' : 'hover:bg-white/[.04]'}`} onClick={() => setSelected(s)}>
          <td className="px-3 text-muted">{s.time ?? '—'}</td><td className="px-3 text-blue-300">{s.method}</td><td className="px-3"><button className="min-h-11 text-left hover:text-blue-200" aria-label={`Inspect ${s.method} ${s.route} at ${s.time ?? 'unknown time'}`} onClick={e => { e.stopPropagation(); setSelected(s) }}>{s.route}</button></td><td className="whitespace-nowrap px-3">{fmt(s.ms)}ms</td><td className={`px-3 ${s.sql > 10 ? 'font-semibold text-red-300' : ''}`}>{s.sql}</td><td className="whitespace-nowrap px-3 font-sans"><Issue span={s}/></td><td className={`px-3 ${s.status >= 500 ? 'text-red-300' : 'text-emerald-300'}`}>{s.status || '—'}</td>
        </tr>)}</tbody></table></div> : <div className="py-9 text-center text-muted"><Radio className="mx-auto mb-3 text-blue-300" size={23}/><p className="font-semibold text-zinc-200">No events in the feed</p><p className="mt-1">{paused ? 'Resume the stream to receive new events.' : 'Simulate a request or connect your local collector.'}</p></div>}
      </section>
      {selected && <Inspector span={selected} close={() => setSelected(undefined)}/>}
    </div>
  </div>
}

const shared = readSnapshot(location.hash)
export default function App() {
  const [mode, setMode] = useState<'public' | 'live'>('public')
  const [tab, setTab] = useState<Tab>(shared ? shared.kind === 'sql' ? 'sql' : 'trace' : 'import')
  const [capture, setCapture] = useState<Capture>(shared ?? sampleHar)
  const [revision, setRevision] = useState(0)
  const [rules, setRules] = useState<Rules>(defaultRules)
  const [modal, setModal] = useState<'share' | 'paste'>()
  const [paste, setPaste] = useState('')
  const [error, setError] = useState('')
  const [pasteError, setPasteError] = useState('')
  const [feed, setFeed] = useState(seedFeed)
  const [paused, setPaused] = useState(false)
  const [listener, setListener] = useState(false)
  const [newest, setNewest] = useState('')
  const [selected, setSelected] = useState<Span>()
  const requestIndex = useRef(0)
  const seen = useRef(new Set<string>())
  const pageTab = tabs.find(t => t.id === tab) ?? tabs[0]
  const load = (c: Capture) => { setCapture(c); setRevision(r => r + 1); setError('') }
  const jump = () => setTab(capture.kind === 'har' ? 'trace' : 'sql')
  const importFile = async (file: File) => {
    try {
      if (file.size > 15_000_000) throw new Error('This capture exceeds the 15 MB local import limit.')
      load(parseCapture(await file.text(), file.name))
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to open this capture.') }
  }
  const simulate = () => {
    if (paused) return
    const i = requestIndex.current++
    const entry: Span = { ...[demoSpans[3], demoSpans[0], { id: 'error', method: 'POST', route: '/api/checkout', status: 500, ms: 684, start: 0, bytes: 840, sql: 4, issue: 'error' as const, timing: [4, 9, 661, 10] }][i % 3], id: `sim-${i}`, time: new Date().toLocaleTimeString('en-GB', { hour12: false }) }
    setNewest(entry.id)
    setFeed(prev => [entry, ...prev].slice(0, 150))
  }
  useEffect(() => {
    if (mode !== 'live' || paused || shared) return
    let active = true, busy = false
    let controller: AbortController | undefined
    let deadline: number | undefined
    const poll = async () => {
      if (!active || busy) return
      busy = true
      controller = new AbortController()
      deadline = window.setTimeout(() => controller?.abort(), 1350)
      try {
        const result = await fetch('http://localhost:3001/api/events', { signal: controller.signal, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' })
        if (!result.ok) throw new Error('Collector unavailable')
        const data: unknown = await result.json()
        if (!active) return
        const rows = Array.isArray(data) ? data : (data as { events?: unknown[] } | null)?.events
        if (!Array.isArray(rows)) throw new Error('Unexpected collector response')
        setListener(true)
        const batch: Span[] = []
        rows.slice(-150).forEach(entry => {
          const s = liveSpan(entry, '')
          if (!s) return
          const id = `local-${String(entry.id ?? `${entry.time ?? ''}|${s.method}|${s.route}|${s.status}|${s.ms}|${s.sql}`).slice(0, 400)}`
          if (seen.current.has(id)) return
          seen.current.add(id); batch.unshift({ ...s, id })
        })
        if (seen.current.size > 5000) seen.current = new Set(Array.from(seen.current).slice(-2000))
        if (batch.length) { setNewest(batch[0].id); setFeed(prev => [...batch, ...prev].slice(0, 150)) }
      } catch { if (active) setListener(false) }
      finally { window.clearTimeout(deadline); busy = false }
    }
    void poll()
    const timer = window.setInterval(poll, 1500)
    return () => { active = false; controller?.abort(); window.clearTimeout(deadline); window.clearInterval(timer) }
  }, [mode, paused])
  const titles = {
    import: 'Import & Privacy Shield',
    trace: 'Trace Waterfall & Bottlenecks',
    sql: 'SQL EXPLAIN Tree',
  }
  const descriptions = {
    import: 'Inspect network captures and query plans. Keep sensitive data on your machine.',
    trace: 'Follow each request from start to finish and isolate what slows it down.',
    sql: 'Explore your PostgreSQL execution plan and spot expensive operations.',
  }
  const allRules = Object.values(rules).every(Boolean)
  const shareCapture = mode === 'live' ? { name: 'live', kind: 'har' as const, spans: feed, proof: [] } : capture
  const snapshotLink = modal === 'share' ? makeSnapshot(shareCapture) : ''
  return <div className="flex min-h-screen flex-col">
    <header className="fixed inset-x-0 top-0 z-30 border-b border-line bg-canvas/95 backdrop-blur">
      <div className="mx-auto grid min-h-14 max-w-[1536px] grid-cols-[1fr_auto] items-center gap-x-3 px-4 sm:px-7 lg:grid-cols-[1fr_auto_1fr]">
        <Brand/>
        {!shared && <div role="group" aria-label="Analyzer mode" className="order-last col-span-2 my-1 flex w-fit justify-self-center rounded-lg border border-line bg-[#121216] p-0.5 lg:order-none lg:col-span-1">
          <button aria-pressed={mode === 'public'} onClick={() => setMode('public')} className={`flex min-h-11 items-center gap-2 rounded-md px-3 font-medium transition-colors ${mode === 'public' ? 'bg-[#24242b] text-white shadow-sm' : 'text-muted hover:text-white'}`}><Globe2 size={15} className={mode === 'public' ? 'text-blue-300' : ''}/>Public Analyzer</button>
          <button aria-pressed={mode === 'live'} onClick={() => setMode('live')} className={`flex min-h-11 items-center gap-2 rounded-md px-3 font-medium transition-colors ${mode === 'live' ? 'bg-[#24242b] text-white shadow-sm' : 'text-muted hover:text-white'}`}><span className="size-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d39995]"/>Local Live Stream</button>
        </div>}
        <div className={`flex items-center justify-end gap-2 ${shared ? 'lg:col-start-3' : ''}`}>
          <span className={`${allRules ? greenTag : amberTag} hidden whitespace-nowrap min-[1240px]:inline-flex`}><ShieldCheck size={13}/>{allRules ? 'Client-Side Redaction Active' : 'Some Redaction Rules Off'}</span>
          {shared ? <span className={blueTag}><LockKeyhole size={13}/>Read-only snapshot</span> : <button className={`${primary} whitespace-nowrap`} onClick={() => setModal('share')} disabled={mode === 'live' && !feed.length}><Link2 size={16}/><span className="hidden sm:inline">Share Safe Snapshot</span><span className="sm:hidden">Share Snapshot</span></button>}
        </div>
      </div>
    </header>

    <main className="mx-auto w-full max-w-[1392px] flex-1 px-4 pb-8 pt-[127px] sm:px-8 lg:px-12 lg:pt-[95px]">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-x-5 gap-y-3">
        <div>
          <p className="mb-3 flex items-center gap-2.5 text-xs font-semibold tracking-[.14em] text-muted"><span className="inline-flex items-center gap-1.5"><Terminal size={14} className="text-blue-300"/>WORKSPACE</span><ChevronRight size={13}/><span className="text-blue-300">{shared ? 'SAFE SNAPSHOT' : mode === 'public' ? 'PUBLIC ANALYZER' : 'LOCAL LIVE STREAM'}</span></p>
          <h1 className="text-[clamp(1.8rem,3vw,2.5rem)] font-bold leading-[1.12] tracking-[-.055em]">{mode === 'live' ? 'Local Live Stream' : titles[tab]}</h1>
          <p className="mt-2 text-[15px] leading-relaxed text-muted">{shared ? 'Read-only performance metrics. Original URLs, headers, identifiers, and query text are omitted.' : mode === 'live' ? 'Inspect request timing and SQL activity from your development server.' : descriptions[tab]}</p>
        </div>
        {mode === 'public' && !shared && <div className="flex max-w-full flex-wrap items-center gap-2 self-end rounded-lg border border-line bg-panel px-3 py-2" title={capture.name}><FileJson size={15} className="shrink-0 text-blue-300"/><span className="max-w-[230px] truncate font-mono text-sm text-zinc-300">{capture.name}</span><span className={capture.demo ? blueTag : greenTag}>{capture.demo ? 'Sample' : 'Local'}</span></div>}
      </div>

      {mode === 'public' && <nav aria-label="Workspace views" className="mb-5 flex flex-wrap gap-x-4 border-b border-line sm:gap-x-7">
        {tabs.filter(t => !shared || t.id !== 'import').map((t, i) => <button key={t.id} aria-current={t.id === tab ? 'page' : undefined} onClick={() => setTab(t.id)} className={`relative -mb-px flex min-h-12 items-center gap-2 border-b-2 px-1.5 font-medium transition-colors ${t.id === tab ? 'border-blue-400 text-blue-200' : 'border-transparent text-muted hover:text-zinc-100'}`}><t.icon size={16}/><span className="hidden text-xs text-muted sm:inline">{i + 1}.</span>{t.title}</button>)}
      </nav>}

      <div key={`${mode}-${mode === 'public' ? pageTab.id : ''}`} className="animate-enter">
        {mode === 'live' ? <LiveView feed={feed} paused={paused} setPaused={setPaused} simulate={simulate} clear={() => { setFeed([]); setSelected(undefined); setNewest('') }} newest={newest} selected={selected} setSelected={setSelected} listener={listener}/>
          : tab === 'import' ? <ImportView key={revision} capture={capture} rules={rules} setRules={setRules} load={load} jump={jump} openPaste={() => { setPasteError(''); setModal('paste') }} importFile={importFile} error={error}/>
          : tab === 'trace' ? <TraceView key={revision} capture={capture} onEmpty={() => setTab(shared ? 'sql' : 'import')}/>
          : <SqlView key={revision} capture={capture} onEmpty={() => setTab(shared ? 'trace' : 'import')}/>}
      </div>
    </main>
    <footer className="border-t border-line"><div className="mx-auto flex max-w-[1392px] flex-wrap items-center justify-between gap-2 px-4 py-3.5 text-muted sm:px-8 lg:px-12"><span className="flex items-center gap-2"><span className="size-1.5 rounded-full bg-emerald-400"/> {shared ? 'Read-only view' : 'Local processing active'} <span className="text-zinc-500">/</span> NetLens workspace</span><span className="flex items-center gap-2"><LockKeyhole size={13}/> No capture uploads · No telemetry</span></div></footer>

    {modal === 'paste' && <Dialog title="Paste PostgreSQL EXPLAIN JSON" close={() => setModal(undefined)}><form className="space-y-4" onSubmit={e => { e.preventDefault(); try { const c = parseCapture(paste, 'pasted-explain.json'); if (c.kind !== 'sql') throw new Error('Paste a PostgreSQL EXPLAIN plan here, or import the HAR as a file.'); load(c); setPaste(''); setModal(undefined) } catch (err) { setPasteError(err instanceof Error ? err.message : 'Invalid capture') } }}><p className="text-muted">Use output from <code className="text-blue-200">EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)</code>. It stays in this browser.</p><textarea autoFocus aria-label="EXPLAIN JSON" className="min-h-52 w-full rounded-lg border border-line bg-canvas p-3 font-mono placeholder:text-muted" value={paste} onChange={e => { setPaste(e.target.value); setPasteError('') }} placeholder={'[\n  { "Plan": { "Node Type": "Hash Join", … } }\n]'}/>{pasteError && <p role="alert" className="text-red-300">{pasteError}</p>}<div className="flex justify-end"><button className={primary} disabled={!paste.trim()}><ArrowDownToLine size={16}/>Import Plan</button></div></form></Dialog>}
    {modal === 'share' && <Dialog title="Share Safe Snapshot" close={() => setModal(undefined)}><div className="space-y-4"><span className={greenTag}><ShieldCheck size={15}/>Verified: 0 secrets included</span><p className="text-muted">This read-only link contains only allowlisted metrics and labels. It excludes raw routes, headers, request bodies, file names, and SQL text regardless of preview checkbox settings.</p><label className="block space-y-2"><span className="font-medium">Read-only link</span><input readOnly value={snapshotLink} onFocus={e => e.target.select()} className="min-h-11 w-full rounded-lg border border-line bg-canvas px-3 font-mono text-blue-200"/></label><div className="flex flex-wrap items-center justify-between gap-2"><a href={snapshotLink} className={quiet} target="_blank" rel="noreferrer">Open read-only preview <ArrowRight size={15}/></a><CopyButton value={snapshotLink} label="Copy Link" className={primary}/></div><p className="flex items-center gap-2 text-muted"><LockKeyhole size={14}/>The snapshot is encoded in the link, not uploaded.</p></div></Dialog>}
  </div>
}
