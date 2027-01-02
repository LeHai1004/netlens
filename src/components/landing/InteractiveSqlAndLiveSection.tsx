'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  ArrowRight,
  Check,
  Copy,
  Cpu,
  Database,
  Download,
  Play,
  Terminal,
  Trash2,
  Zap,
} from 'lucide-react';

import type { Locale } from '@/lib/i18n';
import { COLLECTOR_EXE_DOWNLOAD_URL } from '@/lib/live-stream';
import { Reveal } from './Reveal';

type DbId = 'postgres' | 'sqlserver' | 'mysql' | 'sqlite';
type NodeSlot = 'root' | 'left' | 'right';

interface SqlNodeInfo {
  title: string;
  metric: string;
  detail: string;
  badge: string;
  tone: 'blue' | 'red' | 'emerald';
  fixSql: string;
  note: Record<Locale, string>;
}

interface DbEnginePreset {
  id: DbId;
  label: string;
  formatBadge: string;
  exportCmd: string;
  nodes: Record<NodeSlot, SqlNodeInfo>;
}

const DB_PRESETS: Record<DbId, DbEnginePreset> = {
  postgres: {
    id: 'postgres',
    label: 'PostgreSQL',
    formatBadge: 'EXPLAIN ANALYZE JSON',
    exportCmd: 'EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) SELECT * FROM orders JOIN users ON users.id = orders.user_id WHERE orders.status = \'paid\';',
    nodes: {
      root: {
        title: 'Hash Join',
        metric: '184.6 ms',
        detail: 'Hash Cond: (orders.user_id = users.id)',
        badge: 'Root Operator',
        tone: 'blue',
        fixSql: '-- Fix child Seq Scan first to eliminate 92% of total join latency.',
        note: {
          en: 'Join itself is fast (12.2 ms exclusive); 92% of wall time is spent scanning orders.',
          vi: 'Bản thân phép Hash Join rất nhanh (12.2 ms); 92% thời gian nằm ở nhánh quét toàn bảng orders.',
        },
      },
      left: {
        title: 'Seq Scan on orders',
        metric: '171.2 ms',
        detail: 'Est 120 vs Actual 48,200 (401× mismatch)',
        badge: 'SEQ_SCAN_HEAVY',
        tone: 'red',
        fixSql: 'CREATE INDEX CONCURRENTLY idx_orders_status_created ON orders (status, created_at DESC);',
        note: {
          en: 'Planner severely underestimated rows (401×) and scanned 48,200 rows sequentially. Run ANALYZE orders and add a composite index.',
          vi: 'Trình lập kế hoạch ước lượng lệch 401× và quét tuần tự 48,200 dòng. Cần thêm composite index và chạy ANALYZE orders.',
        },
      },
      right: {
        title: 'Index Scan on users',
        metric: '1.2 ms',
        detail: 'Index Cond: (id = orders.user_id) · 320 rows',
        badge: 'Indexed · Healthy',
        tone: 'emerald',
        fixSql: '-- Optimal primary-key B-Tree lookup; no changes required.',
        note: {
          en: 'Primary key index lookup returns 320 rows in 1.2 ms with minimal buffer hits.',
          vi: 'Truy vấn dùng B-Tree index khóa chính trả về 320 dòng chỉ trong 1.2 ms.',
        },
      },
    },
  },
  sqlserver: {
    id: 'sqlserver',
    label: 'SQL Server',
    formatBadge: '.sqlplan XML (SSMS)',
    exportCmd: 'SET STATISTICS XML ON; -- Or Ctrl+M in SSMS -> Save Execution Plan As (.sqlplan)',
    nodes: {
      root: {
        title: 'Hash Match (Inner Join)',
        metric: '218.4 ms',
        detail: 'Multi-thread RunTimeCountersPerThread aggregated',
        badge: 'Root Operator',
        tone: 'blue',
        fixSql: '-- Eliminate Clustered Index Scan on dbo.Orders to reduce memory grant pressure.',
        note: {
          en: 'Aggregated across 4 worker threads from SQL Server Actual Execution Plan XML.',
          vi: 'Đã gộp dữ liệu đa luồng (RunTimeCountersPerThread) từ file .sqlplan XML của SQL Server.',
        },
      },
      left: {
        title: 'Clustered Index Scan (Orders)',
        metric: '198.0 ms',
        detail: 'ActualRowsRead 64,100 · RowsRemoved 63,500',
        badge: 'TABLE_SCAN_HEAVY',
        tone: 'red',
        fixSql: 'CREATE NONCLUSTERED INDEX IX_Orders_Status ON dbo.Orders (Status) INCLUDE (UserId, TotalAmount);',
        note: {
          en: '99% of scanned rows were discarded after reading the clustered index. Add a covering nonclustered index.',
          vi: '99% số dòng đọc từ Clustered Index bị loại bỏ. Nên tạo Nonclustered Index có INCLUDE cột cần lấy.',
        },
      },
      right: {
        title: 'Index Seek (Users.PK)',
        metric: '2.1 ms',
        detail: 'Seek Predicate: [Users].[Id] = [Orders].[UserId]',
        badge: 'Index Seek · Healthy',
        tone: 'emerald',
        fixSql: '-- Clean Index Seek; optimal access path.',
        note: {
          en: 'Exact Index Seek on primary key with zero key lookups.',
          vi: 'Thực hiện Index Seek trực tiếp trên khóa chính, không phát sinh Key Lookup.',
        },
      },
    },
  },
  mysql: {
    id: 'mysql',
    label: 'MySQL / MariaDB',
    formatBadge: 'EXPLAIN FORMAT=JSON',
    exportCmd: 'EXPLAIN FORMAT=JSON SELECT * FROM orders o JOIN users u ON u.id = o.user_id WHERE o.status = \'paid\';',
    nodes: {
      root: {
        title: 'Nested Loop Join',
        metric: 'Cost 4,820',
        detail: 'query_block #1 · Estimated plan cost',
        badge: 'Estimated Plan',
        tone: 'blue',
        fixSql: '-- Add index on orders(status) so MySQL stops using access_type: ALL.',
        note: {
          en: 'NetLens automatically distinguishes estimated cost from actual execution milliseconds.',
          vi: 'NetLens tự động phân biệt rõ chi phí ước lượng (cost) với thời gian chạy thật (ms).',
        },
      },
      left: {
        title: 'Full Table Scan (ALL) · orders',
        metric: 'Cost 4,610',
        detail: 'rows_examined_per_scan: 52,400 · filtered: 10%',
        badge: 'SEQ_SCAN_HEAVY',
        tone: 'red',
        fixSql: 'ALTER TABLE orders ADD INDEX idx_orders_status_user (status, user_id);',
        note: {
          en: 'access_type = ALL forces InnoDB to scan the entire table. Add a composite index on (status, user_id).',
          vi: 'access_type = ALL buộc InnoDB quét toàn bảng. Thêm index (status, user_id) để chuyển sang ref/range.',
        },
      },
      right: {
        title: 'eq_ref Lookup · users (PRIMARY)',
        metric: 'Cost 210',
        detail: 'key: PRIMARY · rows_examined_per_scan: 1',
        badge: 'Indexed · Healthy',
        tone: 'emerald',
        fixSql: '-- Optimal eq_ref primary key lookup.',
        note: {
          en: 'InnoDB resolves each joined user via eq_ref on PRIMARY key in O(log n).',
          vi: 'InnoDB khớp từng user qua eq_ref trên khóa chính PRIMARY cực nhanh.',
        },
      },
    },
  },
  sqlite: {
    id: 'sqlite',
    label: 'SQLite',
    formatBadge: 'EXPLAIN QUERY PLAN',
    exportCmd: 'EXPLAIN QUERY PLAN SELECT * FROM orders JOIN users ON users.id = orders.user_id WHERE orders.status = \'paid\';',
    nodes: {
      root: {
        title: 'QUERY PLAN Root',
        metric: '2 Steps',
        detail: 'Parsed from JSON rows, CLI tree, or pipe table',
        badge: 'SQLite Planner',
        tone: 'blue',
        fixSql: '-- Replace SCAN orders with an explicit covering index.',
        note: {
          en: 'Accepts SQLite JSON output, sqlite3 CLI ASCII tree, or DB Browser tabular text.',
          vi: 'Hỗ trợ cả JSON rows, cây text của sqlite3 CLI lẫn bảng pipe từ DB Browser.',
        },
      },
      left: {
        title: 'Full Table Scan (SQLite) · orders',
        metric: 'SCAN orders',
        detail: 'Missing index on WHERE orders.status = ?',
        badge: 'SEQ_SCAN_HEAVY',
        tone: 'red',
        fixSql: 'CREATE INDEX idx_orders_status_user ON orders(status, user_id);',
        note: {
          en: 'SCAN orders reads every page of the table. Creating idx_orders_status_user converts it to SEARCH.',
          vi: 'Lệnh SCAN orders duyệt toàn bộ bảng. Tạo index sẽ đổi sang SEARCH orders USING INDEX.',
        },
      },
      right: {
        title: 'SEARCH users USING INTEGER PRIMARY KEY',
        metric: 'rowid=?',
        detail: 'Direct B-Tree rowid lookup',
        badge: 'Indexed · Healthy',
        tone: 'emerald',
        fixSql: '-- Optimal SQLite rowid lookup.',
        note: {
          en: 'Uses SQLite INTEGER PRIMARY KEY rowid seek directly.',
          vi: 'Tra cứu trực tiếp qua rowid B-Tree của SQLite.',
        },
      },
    },
  },
};

interface StackSnippet {
  id: string;
  label: string;
  badge: string;
  code: string;
}

const STACK_SNIPPETS: readonly StackSnippet[] = [
  {
    id: 'aspnet',
    label: 'ASP.NET Core + EF',
    badge: 'Captures real SQL',
    code: `// Program.cs (Development only — zero Authorization/Cookie headers)
if (app.Environment.IsDevelopment()) {
  builder.Services.AddSingleton<NetLensSqlInterceptor>();
  app.UseMiddleware<NetLensDevMiddleware>(); // -> http://127.0.0.1:3001/api/ingest
}`,
  },
  {
    id: 'nextjs',
    label: 'Next.js',
    badge: 'Route Wrapper',
    code: `// src/lib/withNetLens.ts (NODE_ENV !== 'production')
export function withNetLens(handler) {
  return async (req) => {
    const start = performance.now();
    try { return await handler(req); }
    finally { postLoopbackEvent(req.url, performance.now() - start); }
  };
}`,
  },
  {
    id: 'express',
    label: 'Express',
    badge: 'Middleware',
    code: `if (process.env.NODE_ENV !== 'production') {
  app.use((req, res, next) => {
    const t0 = performance.now();
    res.on('finish', () => emitNetLens(req.method, req.baseUrl + req.path, res.statusCode, t0));
    next();
  });
}`,
  },
  {
    id: 'fastapi',
    label: 'FastAPI',
    badge: 'Non-blocking',
    code: `if os.getenv("ENV", "development") != "production":
  @app.middleware("http")
  async def netlens_dev(request, call_next):
    t0 = time.perf_counter()
    response = await call_next(request)
    executor.submit(send_loopback, request.method, request.url.path, response.status_code, t0)
    return response`,
  },
  {
    id: 'flask',
    label: 'Flask',
    badge: 'Dev Guard',
    code: `if app.debug or os.getenv("FLASK_ENV") == "development":
  @app.after_request
  def netlens_hook(resp):
    executor.submit(send_loopback, request.method, request.path, resp.status_code)
    return resp`,
  },
  {
    id: 'spring',
    label: 'Spring Boot',
    badge: '@Profile("dev")',
    code: `@Component
@Profile("dev")
public class NetLensFilter extends OncePerRequestFilter {
  @Override protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain c) {
    long t0 = System.nanoTime();
    try { c.doFilter(req, res); } finally { sendAsync(req.getMethod(), req.getRequestURI(), res.getStatus(), t0); }
  }
}`,
  },
];

interface LiveEventRow {
  id: number;
  time: string;
  method: 'GET' | 'POST';
  route: string;
  status: number;
  ms: number;
  sqlCount: number;
  tag: 'healthy' | 'nplus1' | 'duplicate' | 'error4xx';
}

const INITIAL_LIVE_EVENTS: readonly LiveEventRow[] = [
  { id: 1, time: '20:41:02', method: 'GET', route: '/api/orders?page=1', status: 200, ms: 412, sqlCount: 14, tag: 'nplus1' },
  { id: 2, time: '20:41:04', method: 'GET', route: '/api/auth/me', status: 200, ms: 38, sqlCount: 1, tag: 'duplicate' },
  { id: 3, time: '20:41:05', method: 'POST', route: '/api/payments/verify', status: 422, ms: 94, sqlCount: 2, tag: 'error4xx' },
];

const SIMULATED_POOL: ReadonlyArray<Omit<LiveEventRow, 'id' | 'time'>> = [
  { method: 'GET', route: '/api/products?category=audio', status: 200, ms: 586, sqlCount: 19, tag: 'nplus1' },
  { method: 'GET', route: '/api/users/profile', status: 200, ms: 29, sqlCount: 1, tag: 'healthy' },
  { method: 'POST', route: '/api/cart/coupon', status: 400, ms: 67, sqlCount: 1, tag: 'error4xx' },
  { method: 'GET', route: '/api/notifications/unread', status: 200, ms: 44, sqlCount: 2, tag: 'duplicate' },
];

export function InteractiveSqlAndLiveSection({ locale }: { locale: Locale }) {
  const isVi = locale === 'vi';
  const [dbId, setDbId] = useState<DbId>('postgres');
  const [selectedNode, setSelectedNode] = useState<NodeSlot>('left');
  const [copiedCmd, setCopiedCmd] = useState(false);

  const [aiMode, setAiMode] = useState<'compact' | 'raw'>('compact');

  const [liveEvents, setLiveEvents] = useState<LiveEventRow[]>([...INITIAL_LIVE_EVENTS]);
  const [simIndex, setSimIndex] = useState(0);
  const [stackId, setStackId] = useState<string>(STACK_SNIPPETS[0].id);
  const [copiedStack, setCopiedStack] = useState(false);

  const preset = DB_PRESETS[dbId];
  const nodeInfo = preset.nodes[selectedNode];
  const activeStack =
    STACK_SNIPPETS.find((s) => s.id === stackId) ?? STACK_SNIPPETS[0];

  const handleCopyText = async (text: string, which: 'sql' | 'stack') => {
    try {
      await navigator.clipboard.writeText(text);
      if (which === 'sql') {
        setCopiedCmd(true);
        window.setTimeout(() => setCopiedCmd(false), 1600);
      } else {
        setCopiedStack(true);
        window.setTimeout(() => setCopiedStack(false), 1600);
      }
    } catch {
      // Clipboard unavailable
    }
  };

  const fireSimulatedRequest = () => {
    const template = SIMULATED_POOL[simIndex % SIMULATED_POOL.length];
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const ss = String(now.getSeconds()).padStart(2, '0');
    setLiveEvents((prev) => [
      { ...template, id: Date.now(), time: `${hh}:${mm}:${ss}` },
      ...prev.slice(0, 5),
    ]);
    setSimIndex((n) => n + 1);
  };

  return (
    <>
      {/* SECTION 4: INTERACTIVE 4-ENGINE SQL EXPLAIN TREE */}
      <section
        id="sql"
        className="relative scroll-mt-24 border-t border-white/[0.07] py-24 sm:py-28"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <Reveal>
            <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
              <div className="max-w-2xl space-y-4">
                <h2 className="text-balance text-3xl font-bold tracking-[-0.03em] text-white sm:text-4xl lg:text-5xl">
                  {isVi
                    ? 'Bốn hệ cơ sở dữ liệu. Một cây thực thi bấm xem trực tiếp.'
                    : 'Four SQL engines. One interactive execution tree.'}
                </h2>
                <p className="text-pretty text-base leading-relaxed text-zinc-400 sm:text-lg">
                  {isVi
                    ? 'Chọn hệ DB bên dưới và bấm từng nút trên cây để xem NetLens bắt quét toàn bảng, lệch ước lượng dòng và gợi ý câu lệnh CREATE INDEX chuẩn từng hệ.'
                    : 'Switch between PostgreSQL, SQL Server, MySQL, and SQLite—and click any node in the tree to inspect scan bottlenecks and dialect-specific index fixes.'}
                </p>
              </div>

              <Link
                href="/app?tab=sql"
                className="inline-flex items-center gap-2 self-start rounded-full border border-white/15 bg-white/[0.04] px-4 py-2 text-xs font-semibold text-zinc-100 transition-colors hover:border-white/30 hover:bg-white/[0.08] lg:self-auto"
              >
                <Database className="size-3.5 text-sky-400" aria-hidden="true" />
                <span>{isVi ? 'Mở cây SQL React Flow đầy đủ' : 'Open full React Flow SQL tree'}</span>
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            </div>
          </Reveal>

          <Reveal delayMs={90} className="mt-10">
            <div className="overflow-hidden rounded-2xl border border-white/12 bg-[#0b0f19]">
              {/* Engine Selector Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#0e1320] px-4 py-3 sm:px-6">
                <div
                  role="tablist"
                  aria-label={isVi ? 'Chọn hệ cơ sở dữ liệu' : 'Select SQL engine'}
                  className="flex flex-wrap items-center gap-1.5"
                >
                  {(Object.keys(DB_PRESETS) as DbId[]).map((id) => {
                    const item = DB_PRESETS[id];
                    const active = dbId === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => {
                          setDbId(id);
                          setSelectedNode('left');
                        }}
                        className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                          active
                            ? 'bg-sky-500/20 text-sky-200 ring-1 ring-sky-400/45'
                            : 'text-zinc-400 hover:bg-white/[0.06] hover:text-white'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
                <span className="rounded-full border border-sky-400/30 bg-sky-500/10 px-3 py-1 font-mono text-[11px] font-medium text-sky-200">
                  {preset.formatBadge}
                </span>
              </div>

              {/* Interactive Tree + Node Inspector */}
              <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.9fr)]">
                {/* Left: Clickable Visual Tree */}
                <div className="relative flex flex-col items-center justify-center border-b border-white/10 bg-[#080c15] p-6 sm:p-8 lg:border-b-0 lg:border-r">
                  {/* Root Node */}
                  <button
                    type="button"
                    onClick={() => setSelectedNode('root')}
                    className={`w-full max-w-sm rounded-xl border p-4 text-left transition-all ${
                      selectedNode === 'root'
                        ? 'border-sky-400 bg-sky-500/12 ring-2 ring-sky-400/30'
                        : 'border-sky-400/30 bg-[#0e1526] hover:border-sky-400/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-white">
                        {preset.nodes.root.title}
                      </span>
                      <span className="font-mono text-xs font-bold text-sky-300">
                        {preset.nodes.root.metric}
                      </span>
                    </div>
                    <p className="mt-1 truncate font-mono text-[11px] text-zinc-400">
                      {preset.nodes.root.detail}
                    </p>
                  </button>

                  {/* SVG Bezier Connectors */}
                  <svg
                    viewBox="0 0 420 58"
                    aria-hidden="true"
                    className="h-14 w-full max-w-lg"
                  >
                    <path
                      d="M 210 0 C 210 30, 102 24, 102 58"
                      fill="none"
                      stroke="#fb7185"
                      strokeWidth="2.4"
                    />
                    <path
                      d="M 210 0 C 210 30, 318 24, 318 58"
                      fill="none"
                      stroke="#34d399"
                      strokeWidth="2.2"
                    />
                  </svg>

                  {/* 2 Child Nodes */}
                  <div className="grid w-full max-w-xl grid-cols-1 gap-4 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => setSelectedNode('left')}
                      className={`rounded-xl border p-4 text-left transition-all ${
                        selectedNode === 'left'
                          ? 'border-rose-400 bg-rose-500/14 ring-2 ring-rose-400/35'
                          : 'border-rose-400/35 bg-rose-950/25 hover:border-rose-400/70'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-rose-100">
                          {preset.nodes.left.title}
                        </span>
                        <span className="shrink-0 font-mono text-[11px] font-bold text-rose-300">
                          {preset.nodes.left.metric}
                        </span>
                      </div>
                      <p className="mt-1.5 font-mono text-[11px] text-rose-200/80">
                        {preset.nodes.left.detail}
                      </p>
                      <span className="mt-2.5 inline-block rounded bg-rose-500/25 px-2 py-0.5 font-mono text-[10px] font-bold text-rose-200">
                        {preset.nodes.left.badge}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSelectedNode('right')}
                      className={`rounded-xl border p-4 text-left transition-all ${
                        selectedNode === 'right'
                          ? 'border-emerald-400 bg-emerald-500/14 ring-2 ring-emerald-400/35'
                          : 'border-emerald-400/30 bg-emerald-950/20 hover:border-emerald-400/65'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-emerald-100">
                          {preset.nodes.right.title}
                        </span>
                        <span className="shrink-0 font-mono text-[11px] font-bold text-emerald-300">
                          {preset.nodes.right.metric}
                        </span>
                      </div>
                      <p className="mt-1.5 font-mono text-[11px] text-emerald-200/80">
                        {preset.nodes.right.detail}
                      </p>
                      <span className="mt-2.5 inline-block rounded bg-emerald-500/20 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-200">
                        {preset.nodes.right.badge}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Right: Selected Node Inspector + Export Command */}
                <div className="flex flex-col justify-between gap-5 p-6">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-base font-bold text-white">
                        {nodeInfo.title}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold ${
                          nodeInfo.tone === 'red'
                            ? 'bg-rose-500/20 text-rose-200'
                            : nodeInfo.tone === 'emerald'
                              ? 'bg-emerald-500/20 text-emerald-200'
                              : 'bg-sky-500/20 text-sky-200'
                        }`}
                      >
                        {nodeInfo.metric}
                      </span>
                    </div>

                    <p className="text-sm leading-relaxed text-zinc-300">
                      {nodeInfo.note[locale]}
                    </p>

                    <div className="space-y-1.5">
                      <span className="block font-mono text-[11px] text-zinc-400">
                        {isVi ? 'Gợi ý tối ưu SQL' : 'Suggested SQL optimization'}
                      </span>
                      <pre className="overflow-x-auto rounded-xl border border-white/10 bg-[#060911] p-3.5 font-mono text-xs leading-relaxed text-emerald-300">
                        <code>{nodeInfo.fixSql}</code>
                      </pre>
                    </div>
                  </div>

                  {/* Export command bar */}
                  <div className="space-y-2 border-t border-white/10 pt-4">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[11px] text-zinc-400">
                        {isVi
                          ? `Cách xuất plan từ ${preset.label}:`
                          : `Export plan from ${preset.label}:`}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopyText(preset.exportCmd, 'sql')}
                        className="inline-flex items-center gap-1 rounded-md border border-white/12 px-2.5 py-1 font-mono text-[11px] text-zinc-300 transition-colors hover:border-white/25 hover:text-white"
                      >
                        {copiedCmd ? (
                          <Check className="size-3 text-emerald-400" aria-hidden="true" />
                        ) : (
                          <Copy className="size-3" aria-hidden="true" />
                        )}
                        <span>{copiedCmd ? (isVi ? 'Đã chép' : 'Copied') : (isVi ? 'Chép lệnh' : 'Copy')}</span>
                      </button>
                    </div>
                    <code className="block overflow-x-auto whitespace-nowrap rounded-lg border border-white/[0.08] bg-[#060911] px-3 py-2 font-mono text-[11px] text-sky-200">
                      {preset.exportCmd}
                    </code>
                  </div>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* SECTION 5: INTERACTIVE AI CONTEXT COMPRESSION (99.6% SMALLER) */}
      <section className="relative border-t border-white/[0.07] py-24 sm:py-28">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <Reveal>
            <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
              <div className="space-y-5">
                <h2 className="text-balance text-3xl font-bold tracking-[-0.03em] text-white sm:text-4xl">
                  {isVi
                    ? 'Chỉ gửi ~180 tokens sạch khi bạn chủ động bấm hỏi AI.'
                    : 'Only ~180 clean tokens leave when you opt into AI diagnosis.'}
                </h2>
                <p className="text-pretty text-base leading-relaxed text-zinc-400">
                  {isVi
                    ? 'Thay vì ném cả file .har 50 KB chứa đầy cookie lên LLM, NetLens nén toàn bộ bằng Rule Engine cục bộ xuống đúng top 5 điểm nghẽn đã lọc sạch 2 tầng—nhẹ hơn 99.6% và tương thích Gemini, Groq, OpenRouter.'
                    : 'Instead of uploading a 50 KB raw HAR packed with cookies, NetLens compresses top deterministic findings into a double-redacted JSON summary—99.6% smaller across Gemini, Groq, and OpenRouter.'}
                </p>

                {/* Compression Meter */}
                <div className="space-y-3 rounded-2xl border border-white/10 bg-[#0b0f19] p-5">
                  <div className="flex items-center justify-between font-mono text-xs">
                    <span className="text-zinc-400">
                      {isVi ? 'File .har gốc' : 'Raw .har capture'}
                    </span>
                    <span className="text-rose-300">~45,200 tokens</span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-rose-500/25">
                    <div className="h-full w-full rounded-full bg-rose-400/75" />
                  </div>

                  <div className="flex items-center justify-between pt-1 font-mono text-xs">
                    <span className="text-emerald-300">
                      {isVi ? 'Tóm tắt NetLens (lọc 2 tầng)' : 'NetLens compact summary'}
                    </span>
                    <span className="font-bold text-emerald-300">~180 tokens (-99.6%)</span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-white/[0.06]">
                    <div className="h-full w-[2.5%] min-w-3 rounded-full bg-emerald-400" />
                  </div>
                </div>
              </div>

              {/* Interactive Payload Inspector */}
              <div className="overflow-hidden rounded-2xl border border-white/12 bg-[#0b0f19]">
                <div className="flex items-center justify-between gap-3 border-b border-white/10 bg-[#0e1320] px-4 py-3">
                  <div className="inline-flex items-center gap-2 font-mono text-xs text-zinc-300">
                    <Cpu className="size-4 text-sky-400" aria-hidden="true" />
                    <span>POST /api/analyze</span>
                  </div>
                  <div className="inline-flex rounded-full border border-white/10 bg-[#060911] p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setAiMode('compact')}
                      className={`rounded-full px-3 py-1 font-medium transition-colors ${
                        aiMode === 'compact'
                          ? 'bg-emerald-500/20 text-emerald-200'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      {isVi ? 'Payload NetLens (~180 tok)' : 'NetLens (~180 tok)'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setAiMode('raw')}
                      className={`rounded-full px-3 py-1 font-medium transition-colors ${
                        aiMode === 'raw'
                          ? 'bg-rose-500/20 text-rose-200'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      {isVi ? 'HAR thô (~45,200 tok)' : 'Raw HAR (~45,200 tok)'}
                    </button>
                  </div>
                </div>

                <pre className="overflow-x-auto p-5 font-mono text-xs leading-relaxed">
                  {aiMode === 'compact' ? (
                    <code className="text-emerald-200">{`{
  "dialect": "postgresql",
  "stats": { "requests": 7, "totalMs": 1240, "redactedFields": 11 },
  "topFindings": [
    {
      "code": "N_PLUS_ONE_SQL",
      "severity": "critical",
      "route": "GET /api/orders?page=1&token=<REDACTED_QUERY>",
      "count": 12,
      "sql": "SELECT * FROM order_items WHERE order_id = ?"
    },
    {
      "code": "SEQ_SCAN_HEAVY",
      "severity": "critical",
      "table": "orders",
      "estVsActual": "120 vs 48200 (401x)"
    }
  ]
}`}</code>
                  ) : (
                    <code className="text-rose-200/90">{`{
  "log": {
    "version": "1.2",
    "entries": [
      {
        "request": {
          "headers": [
            { "name": "Authorization", "value": "Bearer eyJhbGciOi..." },
            { "name": "Cookie", "value": "session_id=live_987654; csrf=..." },
            { "name": "X-Api-Key", "value": "sk_test_demo_0000000000" }
          ],
          "url": "https://shop.internal/orders?token=tok_live_98a7bc"
        },
        "response": { "content": { "text": "/* +44,800 tokens of raw HTML/JSON & customer PII ... */" } }
      }
    ]
  }
}`}</code>
                  )}
                </pre>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* SECTION 6: INTERACTIVE LOCAL LIVE STREAM + 6 STACKS */}
      <section
        id="live-stream"
        className="relative scroll-mt-24 border-t border-white/[0.07] py-24 sm:py-28"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <Reveal>
            <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
              <div className="max-w-2xl space-y-4">
                <h2 className="text-balance text-3xl font-bold tracking-[-0.03em] text-white sm:text-4xl lg:text-5xl">
                  {isVi
                    ? 'Bắt N+1 SQL theo thời gian thực ngay lúc code backend local.'
                    : 'Catch N+1 SQL live while coding your local backend.'}
                </h2>
                <p className="text-pretty text-base leading-relaxed text-zinc-400 sm:text-lg">
                  {isVi
                    ? 'Chỉ cần tải 1 file NetLens Local Agent (.exe) mở cổng 127.0.0.1:3001 — không cần clone repo hay cài Node.js, trang web này tự động bắt log & N+1 trực tiếp cho 6 nền tảng backend.'
                    : 'Just run the single-file NetLens Local Agent (.exe) on 127.0.0.1:3001—no git clone or Node.js required. This web app connects directly to capture live API & N+1 SQL across 6 stacks.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
                <a
                  href={COLLECTOR_EXE_DOWNLOAD_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-semibold text-zinc-950 transition-colors hover:bg-zinc-200"
                >
                  <Download className="size-3.5" aria-hidden="true" />
                  <span>{isVi ? 'Tải .exe Agent' : 'Download .exe Agent'}</span>
                </a>
                <Link
                  href="/app?mode=live"
                  className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.04] px-4 py-2 text-xs font-semibold text-zinc-100 transition-colors hover:border-white/30 hover:bg-white/[0.08]"
                >
                  <Activity className="size-3.5 text-emerald-400" aria-hidden="true" />
                  <span>{isVi ? 'Mở Live Stream' : 'Open Live Stream'}</span>
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </Reveal>

          <Reveal delayMs={90} className="mt-10">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {/* Left: Live Stream Simulator */}
              <div className="flex flex-col overflow-hidden rounded-2xl border border-white/12 bg-[#0b0f19]">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#0e1320] px-4 py-3">
                  <div className="flex items-center gap-2 font-mono text-xs text-emerald-300">
                    <span className="size-2 rounded-full bg-emerald-400" />
                    <span>127.0.0.1:3001 · {isVi ? 'Mô phỏng trực tiếp' : 'Interactive Feed'}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={fireSimulatedRequest}
                      className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold text-zinc-950 transition-colors hover:bg-zinc-200"
                    >
                      <Zap className="size-3.5 fill-current" aria-hidden="true" />
                      <span>{isVi ? 'Bắn request thử' : 'Fire Request'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setLiveEvents([])}
                      aria-label={isVi ? 'Xóa danh sách' : 'Clear feed'}
                      className="inline-flex items-center rounded-full border border-white/12 p-1.5 text-zinc-400 transition-colors hover:border-white/25 hover:text-white"
                    >
                      <Trash2 className="size-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="flex-1 divide-y divide-white/[0.06] p-3">
                  {liveEvents.length === 0 ? (
                    <div className="flex h-52 flex-col items-center justify-center gap-2 text-center text-xs text-zinc-500">
                      <Play className="size-5 text-zinc-600" aria-hidden="true" />
                      <p>
                        {isVi
                          ? 'Bấm "Bắn request thử" ở góc trên để xem Live Stream bắt lỗi tức thì.'
                          : 'Click "Fire Request" above to watch live bottleneck tagging.'}
                      </p>
                    </div>
                  ) : (
                    liveEvents.map((ev) => (
                      <div
                        key={ev.id}
                        className="flex items-center justify-between gap-3 py-2.5 font-mono text-xs"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="shrink-0 text-[10px] text-zinc-500 tabular-nums">
                            {ev.time}
                          </span>
                          <span className="shrink-0 rounded bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-bold text-sky-300">
                            {ev.method}
                          </span>
                          <span className="truncate text-zinc-200">{ev.route}</span>
                        </div>
                        <div className="flex shrink-0 items-center gap-2 tabular-nums">
                          <span className="text-[11px] text-zinc-400">
                            {ev.sqlCount} SQL · {ev.ms}ms
                          </span>
                          <span
                            className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                              ev.tag === 'nplus1'
                                ? 'bg-rose-500/20 text-rose-300'
                                : ev.tag === 'error4xx'
                                  ? 'bg-amber-500/20 text-amber-200'
                                  : ev.tag === 'duplicate'
                                    ? 'bg-amber-500/15 text-amber-300'
                                    : 'bg-emerald-500/15 text-emerald-300'
                            }`}
                          >
                            {ev.tag === 'nplus1'
                              ? 'N+1 SQL'
                              : ev.tag === 'error4xx'
                                ? `HTTP ${ev.status}`
                                : ev.tag === 'duplicate'
                                  ? 'DUPLICATE'
                                  : '200 OK'}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Right: 6-Stack Middleware Code Switcher */}
              <div className="flex flex-col overflow-hidden rounded-2xl border border-white/12 bg-[#0b0f19]">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#0e1320] px-4 py-3">
                  <div className="flex flex-wrap items-center gap-1">
                    {STACK_SNIPPETS.map((stack) => {
                      const active = stack.id === activeStack.id;
                      return (
                        <button
                          key={stack.id}
                          type="button"
                          onClick={() => setStackId(stack.id)}
                          className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                            active
                              ? 'bg-sky-500/20 text-sky-200 ring-1 ring-sky-400/45'
                              : 'text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-100'
                          }`}
                        >
                          {stack.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-2 font-mono text-[11px] text-zinc-400">
                  <span className="inline-flex items-center gap-1.5">
                    <Terminal className="size-3.5 text-sky-400" aria-hidden="true" />
                    <span>{activeStack.badge}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopyText(activeStack.code, 'stack')}
                    className="inline-flex items-center gap-1 rounded-md border border-white/12 px-2 py-0.5 text-zinc-300 transition-colors hover:border-white/25 hover:text-white"
                  >
                    {copiedStack ? (
                      <Check className="size-3 text-emerald-400" aria-hidden="true" />
                    ) : (
                      <Copy className="size-3" aria-hidden="true" />
                    )}
                    <span>{copiedStack ? (isVi ? 'Đã chép' : 'Copied') : (isVi ? 'Chép' : 'Copy')}</span>
                  </button>
                </div>

                <pre className="flex-1 overflow-x-auto bg-[#070a12] p-4 font-mono text-xs leading-relaxed text-sky-100">
                  <code>{activeStack.code}</code>
                </pre>
              </div>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}
