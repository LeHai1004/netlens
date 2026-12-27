export const rulesList = [
  ['auth', 'JWT/Bearer'], ['cookie', 'Cookies'], ['key', 'API Keys'], ['contact', 'Emails/Phones'], ['query', 'Query Params'],
] as const
type Rule = typeof rulesList[number][0]
export type Rules = Record<Rule, boolean>
export const defaultRules: Rules = { auth: true, cookie: true, key: true, contact: true, query: true }
export type Proof = { label: string; value: string; safe?: string; rule?: Rule }
export type Span = {
  id: string; method: string; route: string; status: number; ms: number; start: number; bytes: number; sql: number;
  issue?: 'n1' | 'duplicate' | 'heavy' | 'error'; timing?: number[]; time?: string; demo?: boolean;
}
export type Plan = { id: string; title: string; ms: number; rows: number; estimate: number; removed: number; hits: number; reads: number; children: Plan[]; tone?: 'bad' | 'good' }
export type Capture = { name: string; kind: 'har' | 'sql'; demo?: boolean; spans: Span[]; proof: Proof[]; plan?: Plan }

const primary: Span[] = [
  { id: 'orders', method: 'GET', route: '/orders', status: 200, ms: 1240, start: 20, bytes: 28200, sql: 51, issue: 'n1', timing: [8, 17, 1198, 17], demo: true },
  { id: 'analytics', method: 'POST', route: '/api/analytics', status: 200, ms: 420, start: 380, bytes: 2000, sql: 2, issue: 'duplicate', timing: [5, 10, 392, 13], demo: true },
  { id: 'export', method: 'GET', route: '/api/products/export', status: 200, ms: 385, start: 920, bytes: 612000, sql: 3, issue: 'heavy', timing: [4, 6, 83, 292], demo: true },
  { id: 'profile', method: 'GET', route: '/api/profile', status: 200, ms: 42, start: 60, bytes: 1600, sql: 1, timing: [3, 6, 26, 7], demo: true },
  { id: 'asset', method: 'GET', route: '/assets/app.js', status: 200, ms: 68, start: 125, bytes: 145000, sql: 0, timing: [3, 4, 18, 43], demo: true },
]
const extras = ['/api/cart','/api/flags','/assets/logo.svg','/assets/styles.css','/api/categories','/assets/font.woff2','/assets/banner.webp','/api/notifications','/api/config','/assets/vendor.js','/assets/icon.svg','/assets/product-01.webp','/assets/product-02.webp','/assets/product-03.webp','/assets/product-04.webp','/assets/product-05.webp','/assets/product-06.webp','/api/health','/favicon.ico']
export const demoSpans: Span[] = [...primary, ...extras.map((route, i) => ({ id: `extra-${i}`, method: 'GET', route, status: 200, ms: i === 18 ? 80 : 18 + (i * 31) % 97, start: i === 18 ? 1760 : 145 + i * 71, bytes: 2000 + i * 923, sql: i === 0 ? 1 : 0 }))]
const baseNode = { removed: 0, hits: 0, reads: 0, children: [] }
export const demoPlan: Plan = { ...baseNode, id: 'join', title: 'Hash Join', ms: 892.4, rows: 12400, estimate: 450, hits: 3683, reads: 2907, children: [
  { ...baseNode, id: 'scan', title: 'Seq Scan on public.orders', ms: 751.2, rows: 12400, estimate: 450, removed: 482000, hits: 3218, reads: 2876, tone: 'bad' },
  { ...baseNode, id: 'index', title: 'Hash → Index Scan on customers_pkey', ms: 12.6, rows: 12400, estimate: 12400, hits: 465, reads: 31, tone: 'good' },
] }
const traceProof: Proof[] = [
  { label: '', value: 'GET /orders?session=9f8a7b6c HTTP/1.1', safe: 'GET /orders?<REDACTED_QUERY> HTTP/1.1', rule: 'query' },
  { label: 'Host:', value: 'shop.example.com' },
  { label: 'Authorization:', value: 'Bearer eyJhbGciOiJIUzI1NiIs...', safe: '<REDACTED_JWT>', rule: 'auth' },
  { label: 'Cookie:', value: 'session_id=9f8a7b6c; csrf=x12k', safe: '<REDACTED_COOKIE>', rule: 'cookie' },
  { label: 'x-api-key:', value: 'sk_live_89as7d...', safe: '<REDACTED_API_KEY>', rule: 'key' },
  { label: 'Content-Type:', value: 'application/json' },
  { label: '"email":', value: '"minh.nguyen@company.vn"', safe: '"<REDACTED_EMAIL>"', rule: 'contact' },
]
const otherProof: Proof[] = [
  { label: 'Set-Cookie:', value: 'cart=demo123', safe: '<REDACTED_COOKIE>', rule: 'cookie' },
  { label: 'Authorization:', value: 'Bearer demo-access-token', safe: '<REDACTED_JWT>', rule: 'auth' },
  { label: 'x-api-key:', value: 'demo-A82', safe: '<REDACTED_API_KEY>', rule: 'key' },
  { label: '"phone":', value: '"+1 415 555 0136"', safe: '"<REDACTED_PHONE>"', rule: 'contact' },
  { label: 'Query:', value: 'customer=12', safe: '<REDACTED_QUERY>', rule: 'query' },
  { label: 'Cookie:', value: 'preview=demo1', safe: '<REDACTED_COOKIE>', rule: 'cookie' },
  { label: '"email":', value: '"buyer@example.com"', safe: '"<REDACTED_EMAIL>"', rule: 'contact' },
  { label: 'Query:', value: 'auth=demo', safe: '<REDACTED_QUERY>', rule: 'query' },
  { label: 'Cookie:', value: 'preview=demo2', safe: '<REDACTED_COOKIE>', rule: 'cookie' },
]
export const sampleHar: Capture = { name: 'slow-ecommerce.har', kind: 'har', demo: true, spans: demoSpans, proof: [...traceProof, ...otherProof], plan: demoPlan }
export const sampleSql: Capture = { name: 'slow-orders-explain.json', kind: 'sql', demo: true, spans: [], plan: demoPlan, proof: [
  { label: 'Node Type:', value: 'Hash Join' }, { label: 'Relation Name:', value: 'orders' },
  { label: 'Filter:', value: "email = 'minh.nguyen@company.vn'", safe: "email = '<REDACTED_EMAIL>'", rule: 'contact' },
] }
export const fmt = (n: number) => n.toLocaleString('en-US', { maximumFractionDigits: 1 })
export const totalTime = (spans: Span[]) => Math.max(0, ...spans.map(s => s.start + s.ms))
export const issueText = (span: Span) => ({ n1: `N+1${span.demo ? `: ${span.sql} SQL` : ' suspect'}`, duplicate: span.demo ? 'Duplicate ×3' : 'Duplicate call', heavy: 'Heavy payload', error: 'Server error' })[span.issue ?? 'error']
export const indexFix = 'CREATE INDEX CONCURRENTLY idx_orders_customer_status ON orders (customer_id, status);'
export const joinFix = 'SELECT o.*, c.name AS customer_name\nFROM orders AS o\nJOIN customers AS c ON c.id = o.customer_id\nLIMIT 50;'
export const subspans = [['Middleware Auth', 14], ['SELECT * FROM orders LIMIT 50', 18], ['50× SELECT name FROM customers WHERE id = $1', 1152]] as const
const obj = (v: unknown): Record<string, unknown> => v && typeof v === 'object' ? v as Record<string, unknown> : {}
const arr = (v: unknown): unknown[] => Array.isArray(v) ? v : []
const text = (v: unknown, fallback = '') => typeof v === 'string' ? v.slice(0, 1200) : fallback
const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.min(v, 1e9) : 0

function getPlan(input: unknown, id = 'plan', depth = 0): Plan {
  const n = obj(input)
  const relation = text(n['Relation Name'])
  const nodeType = text(n['Node Type'], 'Plan node')
  const rows = num(n['Actual Rows']), estimate = num(n['Plan Rows'])
  return {
    id, title: `${nodeType}${relation ? ` on ${relation}` : ''}`, ms: num(n['Actual Total Time']), rows, estimate,
    removed: num(n['Rows Removed by Filter']), hits: num(n['Shared Hit Blocks']), reads: num(n['Shared Read Blocks']),
    tone: nodeType === 'Seq Scan' && rows > Math.max(1, estimate) * 5 ? 'bad' : nodeType.includes('Index') ? 'good' : undefined,
    children: depth >= 8 ? [] : arr(n.Plans).slice(0, 12).map((p, i) => getPlan(p, `${id}-${i}`, depth + 1)),
  }
}

function proofLine(label: string, value: string): Proof {
  const field = label.toLowerCase().replace(/["\s:_-]/g, '')
  const set = (rule: Rule, safe: string): Proof => ({ label, value, rule, safe })
  if (field === 'authorization' || field === 'proxyauthorization' || /^Bearer\s/i.test(value)) return set('auth', '<REDACTED_JWT>')
  if (['cookie','setcookie'].includes(field)) return set('cookie', '<REDACTED_COOKIE>')
  if (['xapikey','apikey','xauthtoken','accesstoken'].includes(field) || /^sk_(live|test)_/.test(value)) return set('key', '<REDACTED_API_KEY>')
  if (field === 'query' || (field === '' && value.includes('?'))) return set('query', field ? '<REDACTED_QUERY>' : `${value.split('?')[0]}?<REDACTED_QUERY>`)
  if (/[\w.+-]+@[\w.-]+\.[a-z]{2,}/i.test(value)) return set('contact', '<REDACTED_EMAIL>')
  if (/phone|mobile|tel/.test(field) && /\d{6,}/.test(value.replace(/\D/g, ''))) return set('contact', '<REDACTED_PHONE>')
  return { label, value }
}

export function parseCapture(source: string, name: string): Capture {
  if (source.length > 15_000_000) throw new Error('This capture exceeds the 15 MB local import limit.')
  let json: unknown
  try { json = JSON.parse(source) } catch { throw new Error('Invalid JSON. Choose a HAR file or paste PostgreSQL EXPLAIN (FORMAT JSON) output.') }
  const root = obj(json), entries = obj(root.log).entries
  if (Array.isArray(entries)) {
    const origin = Math.min(...entries.slice(0, 2000).map(e => Date.parse(text(obj(e).startedDateTime))).filter(Number.isFinite))
    const proof: Proof[] = []
    const spans = entries.slice(0, 2000).map((entry, i): Span => {
      const e = obj(entry), req = obj(e.request), res = obj(e.response), t = obj(e.timings), content = obj(res.content)
      const rawUrl = text(req.url)
      let route = rawUrl.split('?')[0] || '/'
      try { route = new URL(rawUrl).pathname } catch { /* relative HAR route */ }
      if (rawUrl.includes('?')) proof.push(proofLine('Query:', rawUrl.split('?').slice(1).join('?')))
      for (const h of [...arr(req.headers), ...arr(res.headers)].slice(0, 100)) {
        const field = obj(h)
        proof.push(proofLine(`${text(field.name, 'Header')}:`, text(field.value)))
      }
      for (const c of [...arr(req.cookies), ...arr(res.cookies)].slice(0, 100)) proof.push(proofLine('Cookie:', `${text(obj(c).name)}=${text(obj(c).value)}`))
      try {
        const body: unknown = JSON.parse(text(obj(req.postData).text))
        const scan = (v: unknown, depth: number) => {
          if (depth > 4 || !v || typeof v !== 'object') return
          Object.entries(v).slice(0, 50).forEach(([k, x]) => { if (typeof x === 'string') proof.push(proofLine(`"${k}":`, x.slice(0, 1200))); else scan(x, depth + 1) })
        }
        scan(body, 0)
      } catch { /* non-JSON bodies are omitted from proof and export */ }
      const start = Date.parse(text(e.startedDateTime)) - origin
      const bytes = num(res.bodySize) || num(content.size), status = num(res.status), sql = num(e._sqlCount)
      return { id: `har-${i}`, method: text(req.method, 'GET'), route, status, start: Number.isFinite(start) ? start : 0, ms: num(e.time), bytes, sql, timing: [num(t.dns), num(t.connect), num(t.wait), num(t.receive)], issue: status >= 500 ? 'error' : sql > 10 ? 'n1' : bytes >= 500000 ? 'heavy' : undefined }
    })
    const counts = new Map<string, number>()
    spans.forEach(s => { const k = `${s.method} ${s.route}`; counts.set(k, (counts.get(k) ?? 0) + 1) })
    spans.forEach(s => { if (!s.issue && (counts.get(`${s.method} ${s.route}`) ?? 0) >= 3) s.issue = 'duplicate' })
    return { name, kind: 'har', spans, proof: proof.sort((a, b) => Number(Boolean(b.rule)) - Number(Boolean(a.rule))) }
  }
  const plan = obj(Array.isArray(json) ? json[0] : json).Plan
  if (typeof obj(plan)['Node Type'] !== 'string') throw new Error('No HAR log or PostgreSQL execution plan was found in this JSON.')
  return { name, kind: 'sql', spans: [], plan: getPlan(plan), proof: Object.entries(obj(plan)).filter(([, v]) => typeof v === 'string').slice(0, 24).map(([k, v]) => proofLine(`${k}:`, text(v))) }
}

export function liveSpan(input: unknown, id: string): Span | undefined {
  const row = obj(input)
  if (typeof row.method !== 'string' || typeof row.route !== 'string') return undefined
  const ms = num(row.duration ?? row.ms), sql = num(row.sqlCount ?? row.sql), status = num(row.status), bytes = num(row.bytes)
  const time = new Date(typeof row.time === 'string' || typeof row.time === 'number' ? row.time : Date.now())
  return { id, method: text(row.method).slice(0, 16), route: text(row.route).split('?')[0], status, ms, sql, bytes, start: 0,
    time: Number.isFinite(time.valueOf()) ? time.toLocaleTimeString('en-GB', { hour12: false }) : undefined,
    issue: status >= 500 ? 'error' : sql > 10 ? 'n1' : bytes >= 500000 ? 'heavy' : undefined }
}

export const makeSnapshot = (c: Capture) => {
  const node = (p: Plan, depth = 0): unknown => ({
    t: ['Hash Join', 'Nested Loop', 'Merge Join', 'Seq Scan', 'Index Scan', 'Aggregate', 'Sort', 'Limit'].indexOf(p.title.split(' on ')[0]),
    m: num(p.ms), r: num(p.rows), e: num(p.estimate), h: num(p.hits), b: num(p.reads), x: num(p.removed),
    c: depth < 5 ? p.children.slice(0, 6).map(child => node(child, depth + 1)) : [],
  })
  const payload = { v: 1, k: c.kind === 'har' ? 0 : 1, n: c.spans.length, s: c.spans.slice(0, 80).map(s => [
    ['GET','POST','PUT','PATCH','DELETE','HEAD','OPTIONS'].indexOf(s.method), num(s.status), num(s.ms), num(s.start), num(s.bytes), num(s.sql), ['n1','duplicate','heavy','error'].indexOf(s.issue ?? ''),
  ]), p: c.plan ? node(c.plan) : undefined }
  return `${location.origin}${location.pathname}#snapshot=${btoa(JSON.stringify(payload)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')}`
}

export function readSnapshot(hash: string): Capture | undefined {
  if (!hash.startsWith('#snapshot=') || hash.length > 160000) return undefined
  try {
    const data = obj(JSON.parse(atob(hash.slice(10).replaceAll('-', '+').replaceAll('_', '/'))))
    if (data.v !== 1 || !Array.isArray(data.s)) return undefined
    const node = (val: unknown, id: string, depth = 0): Plan => {
      const p = obj(val)
      return { id, title: ['Hash Join', 'Nested Loop', 'Merge Join', 'Seq Scan', 'Index Scan', 'Aggregate', 'Sort', 'Limit'][Number(p.t)] ?? 'Plan node',
        ms: num(p.m), rows: num(p.r), estimate: num(p.e), hits: num(p.h), reads: num(p.b), removed: num(p.x),
        children: depth < 5 ? arr(p.c).slice(0, 6).map((v, i) => node(v, `${id}-${i}`, depth + 1)) : [] }
    }
    return { name: 'safe-snapshot', kind: data.k === 1 ? 'sql' : 'har', proof: [], plan: data.p ? node(data.p, 'shared') : undefined,
      spans: data.s.slice(0, 80).map((row, i): Span => {
        const [m, code, ms, start, bytes, sql, issue] = arr(row)
        return { id: `shared-${i}`, method: ['GET','POST','PUT','PATCH','DELETE','HEAD','OPTIONS'][Number(m)] ?? 'OTHER', route: `/[redacted-${i + 1}]`, status: num(code), ms: num(ms), start: num(start), bytes: num(bytes), sql: num(sql), issue: (['n1','duplicate','heavy','error'] as const)[Number(issue)] }
      }) }
  } catch { return undefined }
}
