'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Database,
  Layers,
  ShieldAlert,
} from 'lucide-react';

import type { Locale } from '@/lib/i18n';
import { Reveal } from './Reveal';

type FilterMode = 'all' | 'issues' | 'nplus1' | 'heavy';

interface DemoSpan {
  id: string;
  method: 'GET' | 'POST';
  route: string;
  status: number;
  durationMs: number;
  offsetPct: number;
  widthPct: number;
  payloadKb: number;
  severity: 'healthy' | 'warning' | 'critical';
  flagKey: 'none' | 'nplus1' | 'duplicate' | 'heavy';
  flagLabel: Record<Locale, string>;
  timings: { dns: number; connect: number; ttfb: number; download: number };
  sqlTemplate?: string;
  sqlCount?: number;
  diagnosis: Record<Locale, string>;
  fix: Record<Locale, string>;
}

const DEMO_SPANS: readonly DemoSpan[] = [
  {
    id: 'auth',
    method: 'GET',
    route: '/api/auth/me',
    status: 200,
    durationMs: 42,
    offsetPct: 1,
    widthPct: 7,
    payloadKb: 1.8,
    severity: 'healthy',
    flagKey: 'none',
    flagLabel: { en: 'Healthy', vi: 'Ổn định' },
    timings: { dns: 4, connect: 8, ttfb: 24, download: 6 },
    diagnosis: {
      en: 'Fast auth session check with low TTFB and minimal payload.',
      vi: 'Kiểm tra phiên đăng nhập nhanh, TTFB thấp và payload rất gọn.',
    },
    fix: {
      en: 'No action needed. Cache-Control and connection reuse look optimal.',
      vi: 'Không cần tối ưu thêm. Kết nối và thời gian phản hồi đang tối ưu.',
    },
  },
  {
    id: 'orders',
    method: 'GET',
    route: '/api/orders?page=1&token=<REDACTED_QUERY>',
    status: 200,
    durationMs: 1240,
    offsetPct: 9,
    widthPct: 74,
    payloadKb: 92.4,
    severity: 'critical',
    flagKey: 'nplus1',
    flagLabel: { en: 'N+1 SQL · 12×', vi: 'N+1 SQL · 12×' },
    timings: { dns: 5, connect: 14, ttfb: 1175, download: 46 },
    sqlTemplate: 'SELECT * FROM order_items WHERE order_id = ?',
    sqlCount: 12,
    diagnosis: {
      en: 'Server TTFB (1,175 ms) is dominated by 12 repeated SQL queries inside an ORM loop for a single page of orders.',
      vi: 'TTFB máy chủ (1,175 ms) bị kéo dài do 12 câu SQL lặp lại trong vòng lặp ORM chỉ để tải 1 trang đơn hàng.',
    },
    fix: {
      en: 'Batch load with WHERE order_id IN (...) or eager-load order_items via JOIN / Include().',
      vi: 'Gom truy vấn bằng WHERE order_id IN (...) hoặc dùng eager-load (JOIN / Include()).',
    },
  },
  {
    id: 'reco',
    method: 'GET',
    route: '/api/recommendations?user=42',
    status: 200,
    durationMs: 480,
    offsetPct: 30,
    widthPct: 30,
    payloadKb: 38.2,
    severity: 'warning',
    flagKey: 'duplicate',
    flagLabel: { en: 'Duplicate ×3', vi: 'Gọi trùng ×3' },
    timings: { dns: 0, connect: 0, ttfb: 452, download: 28 },
    diagnosis: {
      en: 'Identical GET request fired 3 times within 800 ms from un-memoized client widgets.',
      vi: 'Cùng một request GET bị gọi lặp 3 lần trong vòng 800 ms từ các component client chưa deduplicate.',
    },
    fix: {
      en: 'Deduplicate concurrent fetches via React Query / SWR or hoist shared state to a parent container.',
      vi: 'Khử trùng lặp bằng React Query / SWR hoặc gom state dùng chung lên component cha.',
    },
  },
  {
    id: 'checkout',
    method: 'POST',
    route: '/api/cart/checkout',
    status: 200,
    durationMs: 610,
    offsetPct: 58,
    widthPct: 36,
    payloadKb: 452.6,
    severity: 'warning',
    flagKey: 'heavy',
    flagLabel: { en: '452 KB Payload', vi: 'Payload 452 KB' },
    timings: { dns: 0, connect: 12, ttfb: 290, download: 308 },
    diagnosis: {
      en: 'Response body exceeds 300 KB threshold because full product descriptions & base64 thumbnails are returned.',
      vi: 'Dữ liệu trả về vượt ngưỡng 300 KB vì đính kèm toàn bộ mô tả dài và ảnh thumbnail không cần thiết.',
    },
    fix: {
      en: 'Select only required fields (projection) and enable Brotli/Gzip compression on the API response.',
      vi: 'Chỉ select đúng các trường cần hiển thị (projection) và bật nén Brotli/Gzip cho API.',
    },
  },
  {
    id: 'inventory',
    method: 'GET',
    route: '/api/inventory/stock?sku=NL-2026',
    status: 200,
    durationMs: 88,
    offsetPct: 24,
    widthPct: 10,
    payloadKb: 4.1,
    severity: 'healthy',
    flagKey: 'none',
    flagLabel: { en: 'Healthy', vi: 'Ổn định' },
    timings: { dns: 0, connect: 0, ttfb: 76, download: 12 },
    diagnosis: {
      en: 'Indexed lookup returns in 88 ms with clean JSON payload.',
      vi: 'Truy vấn có index phản hồi nhanh trong 88 ms với payload gọn nhẹ.',
    },
    fix: {
      en: 'Healthy baseline—keep current index on (sku).',
      vi: 'Chỉ số tốt—tiếp tục giữ index hiện tại trên cột (sku).',
    },
  },
  {
    id: 'shipping',
    method: 'GET',
    route: '/api/shipping/rates',
    status: 200,
    durationMs: 134,
    offsetPct: 78,
    widthPct: 14,
    payloadKb: 11.5,
    severity: 'healthy',
    flagKey: 'none',
    flagLabel: { en: 'Healthy', vi: 'Ổn định' },
    timings: { dns: 2, connect: 6, ttfb: 112, download: 14 },
    diagnosis: {
      en: 'Carrier rate estimation completed within acceptable latency budget.',
      vi: 'Tính cước vận chuyển hoàn tất trong ngưỡng độ trễ an toàn.',
    },
    fix: {
      en: 'No bottleneck detected.',
      vi: 'Không phát hiện điểm nghẽn.',
    },
  },
];

export function InteractiveWaterfallSection({ locale }: { locale: Locale }) {
  const isVi = locale === 'vi';
  const [filter, setFilter] = useState<FilterMode>('all');
  const [selectedId, setSelectedId] = useState<string>('orders');

  const visibleSpans = DEMO_SPANS.filter((span) => {
    if (filter === 'issues') return span.severity !== 'healthy';
    if (filter === 'nplus1') return span.flagKey === 'nplus1';
    if (filter === 'heavy') return span.flagKey === 'heavy';
    return true;
  });

  const activeSpan =
    visibleSpans.find((s) => s.id === selectedId) ??
    visibleSpans[0] ??
    DEMO_SPANS[1];

  const totalPhase =
    activeSpan.timings.dns +
      activeSpan.timings.connect +
      activeSpan.timings.ttfb +
      activeSpan.timings.download || 1;

  return (
    <section
      id="waterfall"
      className="relative scroll-mt-24 border-t border-white/[0.07] py-24 sm:py-28"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <Reveal>
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div className="max-w-2xl space-y-4">
              <h2 className="text-balance text-3xl font-bold tracking-[-0.03em] text-white sm:text-4xl lg:text-5xl">
                {isVi
                  ? 'Bấm vào từng dòng Waterfall để soi tận gốc điểm nghẽn.'
                  : 'Click any Waterfall bar to inspect its exact bottleneck.'}
              </h2>
              <p className="text-pretty text-base leading-relaxed text-zinc-400 sm:text-lg">
                {isVi
                  ? 'Rule Engine 2 tầng xác định tự động phân rã 4 pha mạng (DNS, Connect, TTFB, Download), bắt vòng lặp N+1 SQL và đề xuất cách sửa song ngữ ngay tại trình duyệt.'
                  : 'A deterministic 2-tier rule engine breaks down DNS, Connect, TTFB, and Download timings—flagging N+1 SQL loops, duplicate fetches, and heavy payloads locally.'}
              </p>
            </div>

            <Link
              href="/app"
              className="inline-flex items-center gap-2 self-start rounded-full border border-white/15 bg-white/[0.04] px-4 py-2 text-xs font-semibold text-zinc-100 transition-colors hover:border-white/30 hover:bg-white/[0.08] lg:self-auto"
            >
              <span>{isVi ? 'Thử file .har thật trong /app' : 'Inspect your own .har in /app'}</span>
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
        </Reveal>

        <Reveal delayMs={90} className="mt-10">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.85fr)]">
            {/* Left: Clickable Waterfall List */}
            <div className="overflow-hidden rounded-2xl border border-white/12 bg-[#0b0f19]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#0e1320] px-4 py-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'all', en: 'All (6)', vi: 'Tất cả (6)' },
                      { id: 'issues', en: 'Issues (3)', vi: 'Có lỗi (3)' },
                      { id: 'nplus1', en: 'N+1 SQL', vi: 'N+1 SQL' },
                      { id: 'heavy', en: 'Heavy Payload', vi: 'Payload nặng' },
                    ] as const
                  ).map((tab) => {
                    const active = filter === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setFilter(tab.id)}
                        className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                          active
                            ? 'bg-white text-zinc-950'
                            : 'text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-100'
                        }`}
                      >
                        {isVi ? tab.vi : tab.en}
                      </button>
                    );
                  })}
                </div>
                <span className="font-mono text-[11px] text-zinc-400 tabular-nums">
                  0 ms → 1,600 ms
                </span>
              </div>

              <div className="divide-y divide-white/[0.06] p-2">
                {visibleSpans.map((span, idx) => {
                  const selected = span.id === activeSpan.id;
                  const barColor =
                    span.severity === 'critical'
                      ? 'bg-rose-400'
                      : span.severity === 'warning'
                        ? 'bg-amber-400'
                        : 'bg-emerald-400';

                  return (
                    <button
                      key={span.id}
                      type="button"
                      onClick={() => setSelectedId(span.id)}
                      className={`group flex w-full flex-col gap-2 rounded-xl px-3 py-3 text-left transition-colors ${
                        selected
                          ? 'bg-sky-500/[0.11] ring-1 ring-sky-400/40'
                          : 'hover:bg-white/[0.04]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="shrink-0 rounded bg-sky-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-sky-300">
                            {span.method}
                          </span>
                          <span className="truncate font-mono text-xs text-zinc-100">
                            {span.route}
                          </span>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <span className="font-mono text-xs font-semibold tabular-nums text-zinc-300">
                            {span.durationMs} ms
                          </span>
                          <span
                            className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-semibold ${
                              span.severity === 'critical'
                                ? 'bg-rose-500/20 text-rose-300'
                                : span.severity === 'warning'
                                  ? 'bg-amber-500/18 text-amber-200'
                                  : 'bg-emerald-500/15 text-emerald-300'
                            }`}
                          >
                            {span.flagLabel[locale]}
                          </span>
                        </div>
                      </div>

                      {/* Waterfall track */}
                      <div className="relative h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
                        <div
                          style={{
                            left: `${span.offsetPct}%`,
                            width: `${span.widthPct}%`,
                            transitionDelay: `${idx * 45}ms`,
                          }}
                          className={`nl-waterfall-bar is-active absolute inset-y-0 rounded-full ${barColor}`}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right: Live Span Inspector */}
            <div className="flex flex-col justify-between gap-5 rounded-2xl border border-white/12 bg-[#0b0f19] p-5">
              <div className="space-y-5">
                <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-sky-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-sky-300">
                        {activeSpan.method}
                      </span>
                      <span className="font-mono text-xs text-emerald-300">
                        HTTP {activeSpan.status}
                      </span>
                      <span className="font-mono text-xs text-zinc-400">
                        · {activeSpan.payloadKb} KB
                      </span>
                    </div>
                    <p className="mt-1.5 truncate font-mono text-sm font-semibold text-white">
                      {activeSpan.route}
                    </p>
                  </div>

                  <span className="shrink-0 font-mono text-lg font-bold tabular-nums text-white">
                    {activeSpan.durationMs} ms
                  </span>
                </div>

                {/* 4-Phase Timing Breakdown */}
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-zinc-300">
                    <Clock className="size-3.5 text-sky-400" aria-hidden="true" />
                    <span>{isVi ? 'Phân rã thời gian 4 pha' : '4-Phase Timing Breakdown'}</span>
                  </div>

                  <div className="flex h-3 w-full overflow-hidden rounded-full bg-white/[0.06]">
                    <div
                      style={{ width: `${(activeSpan.timings.dns / totalPhase) * 100}%` }}
                      className="bg-sky-400"
                      title={`DNS ${activeSpan.timings.dns}ms`}
                    />
                    <div
                      style={{ width: `${(activeSpan.timings.connect / totalPhase) * 100}%` }}
                      className="bg-violet-400"
                      title={`Connect ${activeSpan.timings.connect}ms`}
                    />
                    <div
                      style={{ width: `${(activeSpan.timings.ttfb / totalPhase) * 100}%` }}
                      className={
                        activeSpan.severity === 'critical' ? 'bg-rose-400' : 'bg-amber-400'
                      }
                      title={`TTFB ${activeSpan.timings.ttfb}ms`}
                    />
                    <div
                      style={{ width: `${(activeSpan.timings.download / totalPhase) * 100}%` }}
                      className="bg-emerald-400"
                      title={`Download ${activeSpan.timings.download}ms`}
                    />
                  </div>

                  <div className="grid grid-cols-4 gap-2 font-mono text-[11px] tabular-nums">
                    <div className="rounded-lg bg-white/[0.03] px-2.5 py-1.5">
                      <span className="block text-zinc-500">DNS</span>
                      <span className="text-sky-300">{activeSpan.timings.dns} ms</span>
                    </div>
                    <div className="rounded-lg bg-white/[0.03] px-2.5 py-1.5">
                      <span className="block text-zinc-500">TCP</span>
                      <span className="text-violet-300">{activeSpan.timings.connect} ms</span>
                    </div>
                    <div className="rounded-lg bg-white/[0.03] px-2.5 py-1.5">
                      <span className="block text-zinc-500">TTFB</span>
                      <span className="text-amber-300">{activeSpan.timings.ttfb} ms</span>
                    </div>
                    <div className="rounded-lg bg-white/[0.03] px-2.5 py-1.5">
                      <span className="block text-zinc-500">DL</span>
                      <span className="text-emerald-300">{activeSpan.timings.download} ms</span>
                    </div>
                  </div>
                </div>

                {/* Normalized SQL Pattern if present */}
                {activeSpan.sqlTemplate && (
                  <div className="space-y-1.5 rounded-xl border border-rose-400/25 bg-rose-500/[0.07] p-3.5">
                    <div className="flex items-center justify-between font-mono text-[11px] font-semibold text-rose-300">
                      <span className="inline-flex items-center gap-1.5">
                        <Database className="size-3.5" aria-hidden="true" />
                        <span>{isVi ? 'Mẫu SQL chuẩn hóa' : 'Normalized SQL Pattern'}</span>
                      </span>
                      <span>×{activeSpan.sqlCount}</span>
                    </div>
                    <code className="block font-mono text-xs text-rose-100">
                      {activeSpan.sqlTemplate}
                    </code>
                  </div>
                )}

                {/* Diagnosis & Fix */}
                <div
                  className={`space-y-2 rounded-xl border p-3.5 ${
                    activeSpan.severity === 'critical'
                      ? 'border-rose-400/25 bg-rose-500/[0.06]'
                      : activeSpan.severity === 'warning'
                        ? 'border-amber-400/25 bg-amber-500/[0.06]'
                        : 'border-emerald-400/25 bg-emerald-500/[0.06]'
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs font-semibold text-white">
                    {activeSpan.severity === 'critical' ? (
                      <ShieldAlert className="size-4 text-rose-400" aria-hidden="true" />
                    ) : activeSpan.severity === 'warning' ? (
                      <AlertTriangle className="size-4 text-amber-400" aria-hidden="true" />
                    ) : (
                      <CheckCircle2 className="size-4 text-emerald-400" aria-hidden="true" />
                    )}
                    <span>
                      {isVi ? 'Chẩn đoán cục bộ (Rule Engine)' : 'Local Diagnosis (Rule Engine)'}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-zinc-300">
                    {activeSpan.diagnosis[locale]}
                  </p>
                  <p className="border-t border-white/10 pt-2 text-xs leading-relaxed text-emerald-200">
                    <strong className="font-semibold">
                      {isVi ? 'Hướng xử lý: ' : 'Recommended fix: '}
                    </strong>
                    {activeSpan.fix[locale]}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-white/10 pt-3 font-mono text-[11px] text-zinc-500">
                <span className="inline-flex items-center gap-1.5">
                  <Layers className="size-3.5 text-sky-400" aria-hidden="true" />
                  <span>{isVi ? 'Bấm dòng khác bên trái để so sánh' : 'Click another row on the left to compare'}</span>
                </span>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
