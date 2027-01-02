'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Copy,
  Download,
  ExternalLink,
  Globe,
  ShieldCheck,
  Terminal,
  Wrench,
} from 'lucide-react';

import { NetLensLogo } from '@/components/ui/NetLensLogo';
import type { Locale } from '@/lib/i18n';
import {
  COLLECTOR_CJS_DOWNLOAD_URL,
  COLLECTOR_EXE_DOWNLOAD_URL,
  COLLECTOR_RELEASES_URL,
} from '@/lib/live-stream';
import { Reveal } from './Reveal';

const GITHUB_URL = 'https://github.com/LeHai1004/netlens';

type InstallTab = 'web' | 'local' | 'verify';
type ShellKind = 'powershell' | 'unix';

const COMPARISON_ROWS: ReadonlyArray<{
  feature: Record<Locale, string>;
  cloud: Record<Locale, string>;
  netlens: Record<Locale, string>;
}> = [
  {
    feature: { en: 'Credential & Cookie Privacy', vi: 'An toàn JWT & Cookie phiên' },
    cloud: { en: 'Uploads full raw .har to remote servers', vi: 'Tải nguyên file .har chứa bí mật lên server ngoài' },
    netlens: { en: '0 bytes uploaded · 5-rule browser Web Worker redaction', vi: '0 byte gửi đi · che 5 nhóm bí mật ngay trong Web Worker' },
  },
  {
    feature: { en: 'SQL Execution Plans', vi: 'Phân tích cây SQL EXPLAIN' },
    cloud: { en: 'Single database or paid APM agent required', vi: 'Chỉ hỗ trợ 1 hệ DB hoặc yêu cầu gắn APM trả phí' },
    netlens: { en: '4 SQL Engines (PG, SQL Server .sqlplan, MySQL, SQLite)', vi: '4 Hệ CSDL (PostgreSQL, SQL Server, MySQL, SQLite)' },
  },
  {
    feature: { en: 'Account & Friction', vi: 'Tài khoản & Tốc độ bắt đầu' },
    cloud: { en: 'Mandatory signup, API keys & billing wall', vi: 'Bắt đăng nhập, tạo project và cấu hình token' },
    netlens: { en: 'Zero-auth · open /app and inspect in 1 second', vi: 'Zero-Auth · mở /app và phân tích ngay lập tức' },
  },
  {
    feature: { en: 'AI Diagnosis Cost & Safety', vi: 'Chi phí & Độ sạch khi hỏi AI' },
    cloud: { en: 'Sends massive raw logs (~45,000 tokens)', vi: 'Gửi nguyên log dài dễ rò rỉ dữ liệu (~45,000 tokens)' },
    netlens: { en: 'Opt-in only · double-redacted ~180 tokens (-99.6%)', vi: 'Chỉ gửi khi bấm · lọc 2 tầng còn ~180 tokens (-99.6%)' },
  },
];

const FAQ_ITEMS: ReadonlyArray<{
  q: Record<Locale, string>;
  a: Record<Locale, string>;
}> = [
  {
    q: {
      en: 'How can I verify that my .har file never leaves my computer?',
      vi: 'Làm sao tôi tự kiểm chứng file .har không bị gửi lên server?',
    },
    a: {
      en: 'Open Chrome DevTools (F12 → Network) while dropping your .har file into /app. Parsing, redaction, and rule evaluation run inside src/workers/analyze.worker.ts with zero outbound requests. Network requests only occur if you explicitly click AI Diagnosis or Share Snapshot.',
      vi: 'Bạn chỉ cần mở Chrome DevTools (F12 → tab Network) khi kéo thả file .har vào /app. Toàn bộ bước đọc file, che bí mật và chạy Rule Engine diễn ra trong Web Worker với 0 request ra ngoài. Mạng chỉ được gọi khi bạn chủ động bấm Chẩn đoán AI hoặc Chia sẻ Snapshot.',
    },
  },
  {
    q: {
      en: 'Do I need an account, database, or AI API key to use NetLens?',
      vi: 'Tôi có cần tạo tài khoản, cài database hay có AI API key để dùng không?',
    },
    a: {
      en: 'No. All core features—HAR Redaction Proof, Interactive Waterfall, 4-Engine SQL EXPLAIN Tree, and Local Live Stream—work 100% locally with zero login and zero external keys.',
      vi: 'Không cần. Toàn bộ tính năng cốt lõi gồm Lá chắn Bảo mật, Biểu đồ Waterfall, Cây SQL 4 hệ DB và Local Live Stream đều chạy 100% cục bộ không cần đăng nhập hay API key.',
    },
  },
  {
    q: {
      en: 'What file sizes and SQL formats are supported?',
      vi: 'NetLens hỗ trợ dung lượng file và định dạng SQL nào?',
    },
    a: {
      en: 'Up to 30 MB for Chrome/Edge .har captures and up to 5 MB for SQL execution plans across PostgreSQL JSON, SQL Server .sqlplan XML, MySQL/MariaDB EXPLAIN JSON, and SQLite EXPLAIN QUERY PLAN (JSON, CLI tree, or pipe table).',
      vi: 'Hỗ trợ file .har tới 30 MB và kế hoạch SQL tới 5 MB cho PostgreSQL JSON, SQL Server .sqlplan XML, MySQL/MariaDB EXPLAIN JSON và SQLite EXPLAIN QUERY PLAN (JSON, cây CLI hoặc bảng pipe).',
    },
  },
  {
    q: {
      en: 'How does Zero-Auth Snapshot sharing protect deletion rights?',
      vi: 'Chia sẻ Snapshot không đăng nhập bảo vệ quyền xóa bằng cách nào?',
    },
    a: {
      en: 'Each snapshot gets a random nanoid(10) capability URL with a 1–30 day TTL and passes server-side Layer-2 redaction before saving. Only the SHA-256 hash of your delete token is stored in PostgreSQL—your browser keeps the raw token locally so only you can delete it early.',
      vi: 'Mỗi snapshot dùng đường dẫn Capability URL nanoid(10) có hạn 1–30 ngày và được quét che bí mật lại lần 2 ở server trước khi lưu. Database chỉ lưu mã băm SHA-256 của delete token, nên chỉ trình duyệt người tạo mới có quyền xóa sớm.',
    },
  },
];

export function InstallAndFaqSection({ locale }: { locale: Locale }) {
  const isVi = locale === 'vi';
  const [installTab, setInstallTab] = useState<InstallTab>('web');
  const [shell, setShell] = useState<ShellKind>('powershell');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [openFaq, setOpenFaq] = useState<number>(0);

  const localCommands =
    shell === 'powershell'
      ? `git clone ${GITHUB_URL}.git
cd netlens
npm.cmd install
Copy-Item .env.example .env.local
npm.cmd run dev

# Terminal 2 (Node.js 24+ — bật Local Live Stream):
npm.cmd run collector`
      : `git clone ${GITHUB_URL}.git
cd netlens
npm install
cp .env.example .env.local
npm run dev

# Terminal 2 (Node.js 24+ — start Local Live Stream):
npm run collector`;

  const verifyCommands =
    shell === 'powershell'
      ? `npm.cmd run lint                # ESLint (0 errors, 0 warnings)
npx.cmd tsc --noEmit            # Strict TypeScript check
npm.cmd run typecheck:collector # Independent collector typecheck
npx.cmd vitest run              # 14 suites, 117 automated tests
npm.cmd run build               # Next.js 16 production build`
      : `npm run lint                # ESLint (0 errors, 0 warnings)
npx tsc --noEmit            # Strict TypeScript check
npm run typecheck:collector # Independent collector typecheck
npm test                    # 14 suites, 117 automated tests
npm run build               # Next.js 16 production build`;

  const copyCommand = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1700);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <>
      {/* SECTION 7: LOCAL-FIRST COMPARISON MATRIX */}
      <section className="relative border-t border-white/[0.07] py-24 sm:py-28">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <Reveal>
            <div className="max-w-2xl space-y-4">
              <h2 className="text-balance text-3xl font-bold tracking-[-0.03em] text-white sm:text-4xl">
                {isVi
                  ? 'Khác biệt cốt lõi so với công cụ Cloud APM & HAR thông thường.'
                  : 'Built differently from cloud HAR uploaders and paid APMs.'}
              </h2>
              <p className="text-pretty text-base leading-relaxed text-zinc-400">
                {isVi
                  ? 'Kiến trúc 70% Engine xác định cục bộ + 30% AI tùy chọn giữ trọn tốc độ lẫn bí mật hệ thống.'
                  : 'A 70% deterministic local core plus 30% opt-in AI keeps debugging instant and credentials untouched.'}
              </p>
            </div>
          </Reveal>

          <Reveal delayMs={80} className="mt-10">
            <div className="overflow-x-auto rounded-2xl border border-white/12 bg-[#0b0f19]">
              <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-white/10 bg-[#0e1320] font-mono text-xs text-zinc-400">
                    <th className="px-5 py-4 font-semibold">
                      {isVi ? 'Tiêu chí' : 'Capability'}
                    </th>
                    <th className="px-5 py-4 font-semibold">
                      {isVi ? 'Công cụ Cloud thông thường' : 'Typical Cloud Tools'}
                    </th>
                    <th className="px-5 py-4 font-semibold text-emerald-300">
                      NetLens (Local-First)
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {COMPARISON_ROWS.map((row) => (
                    <tr key={row.feature.en} className="hover:bg-white/[0.02]">
                      <td className="px-5 py-4 font-medium text-white">
                        {row.feature[locale]}
                      </td>
                      <td className="px-5 py-4 text-zinc-400">
                        {row.cloud[locale]}
                      </td>
                      <td className="px-5 py-4 font-medium text-emerald-200">
                        <span className="inline-flex items-start gap-2">
                          <ShieldCheck
                            className="mt-0.5 size-4 shrink-0 text-emerald-400"
                            aria-hidden="true"
                          />
                          <span>{row.netlens[locale]}</span>
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Reveal>
        </div>
      </section>

      {/* SECTION 8: #cai-dat INSTALLATION & LAUNCH HUB + FAQ */}
      <section
        id="cai-dat"
        className="relative scroll-mt-24 border-t border-white/[0.07] py-24 sm:py-28"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <Reveal>
            <div className="mx-auto max-w-2xl text-center space-y-4">
              <h2 className="text-balance text-3xl font-bold tracking-[-0.03em] text-white sm:text-4xl lg:text-5xl">
                {isVi
                  ? 'Phân tích HAR & SQL ngay trên Web. Tải 1 file .exe cho Live Stream.'
                  : 'Analyze HAR & SQL on the Web. Download 1 .exe Agent for Live Stream.'}
              </h2>
              <p className="text-pretty text-base leading-relaxed text-zinc-400 sm:text-lg">
                {isVi
                  ? 'Không cần clone repo hay cài Node.js: HAR, Waterfall, SQL 4-DB chạy thẳng trên trình duyệt; riêng Live Stream chỉ cần tải NetLens Local Agent (.exe) mở lên là web tự kết nối.'
                  : 'Zero git clone or Node.js required: HAR, Waterfall, and 4-DB SQL run directly in your browser; for real-time Live Stream, just run the standalone NetLens Local Agent (.exe) and this web app connects automatically.'}
              </p>
            </div>
          </Reveal>

          <Reveal delayMs={80} className="mt-10">
            <div className="overflow-hidden rounded-2xl border border-white/12 bg-[#0b0f19] shadow-[0_28px_80px_-24px_rgba(0,0,0,0.85)]">
              {/* 3 Mode Switcher Tabs */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#0e1320] px-4 py-3.5 sm:px-6">
                <div
                  role="tablist"
                  aria-label={isVi ? 'Chọn phương thức bắt đầu' : 'Choose setup method'}
                  className="flex flex-wrap items-center gap-1.5"
                >
                  {(
                    [
                      { id: 'web', icon: Globe, en: 'Web App (0 Install)', vi: 'Dùng trên Web (0 cài đặt)' },
                      { id: 'local', icon: Download, en: 'Download .exe Agent (Live Stream)', vi: 'Tải .exe Agent (Live Stream)' },
                      { id: 'verify', icon: Wrench, en: 'Self-Host & 117 Tests', vi: 'Tự build & 117 Tests' },
                    ] as const
                  ).map((tab) => {
                    const Icon = tab.icon;
                    const active = installTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setInstallTab(tab.id)}
                        className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
                          active
                            ? 'bg-white text-zinc-950'
                            : 'text-zinc-400 hover:bg-white/[0.06] hover:text-white'
                        }`}
                      >
                        <Icon className="size-3.5" aria-hidden="true" />
                        <span>{isVi ? tab.vi : tab.en}</span>
                      </button>
                    );
                  })}
                </div>

                {installTab === 'verify' && (
                  <div className="inline-flex rounded-full border border-white/10 bg-[#060911] p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setShell('powershell')}
                      className={`rounded-full px-3 py-1 font-mono text-[11px] transition-colors ${
                        shell === 'powershell'
                          ? 'bg-sky-500/20 text-sky-200'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      Windows PowerShell
                    </button>
                    <button
                      type="button"
                      onClick={() => setShell('unix')}
                      className={`rounded-full px-3 py-1 font-mono text-[11px] transition-colors ${
                        shell === 'unix'
                          ? 'bg-sky-500/20 text-sky-200'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      macOS / Linux
                    </button>
                  </div>
                )}
              </div>

              {/* Tab Content */}
              <div className="p-6 sm:p-8">
                {installTab === 'web' && (
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                    <Link
                      href="/app"
                      className="nl-interactive-card group block"
                    >
                      <div className="nl-card-surface flex h-full flex-col justify-between gap-4 rounded-xl border border-white/10 bg-[#0f1422] p-5 group-hover:border-sky-400/45">
                        <div className="space-y-2">
                          <span className="inline-block rounded-md bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
                            {isVi ? '100% trên trình duyệt' : '100% in browser'}
                          </span>
                          <h3 className="text-base font-semibold text-white">
                            {isVi ? 'Phân tích HAR & Waterfall' : 'HAR & Waterfall Analyzer'}
                          </h3>
                          <p className="text-xs leading-relaxed text-zinc-400">
                            {isVi
                              ? 'Kéo thả file .har hoặc bấm nạp mẫu slow-ecommerce.har với 11 bí mật mẫu—không cần cài gì.'
                              : 'Drop any Chrome .har file or load built-in slow-ecommerce.har in 1 click—zero install.'}
                          </p>
                        </div>
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-300">
                          <span>{isVi ? 'Mở /app' : 'Open /app'}</span>
                          <ArrowRight className="size-3.5" aria-hidden="true" />
                        </span>
                      </div>
                    </Link>

                    <Link
                      href="/app?tab=sql"
                      className="nl-interactive-card group block"
                    >
                      <div className="nl-card-surface flex h-full flex-col justify-between gap-4 rounded-xl border border-white/10 bg-[#0f1422] p-5 group-hover:border-sky-400/45">
                        <div className="space-y-2">
                          <span className="inline-block rounded-md bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
                            {isVi ? '100% trên trình duyệt' : '100% in browser'}
                          </span>
                          <h3 className="text-base font-semibold text-white">
                            {isVi ? 'Cây SQL EXPLAIN (4 Hệ DB)' : '4-Engine SQL EXPLAIN Tree'}
                          </h3>
                          <p className="text-xs leading-relaxed text-zinc-400">
                            {isVi
                              ? 'Có sẵn 4 mẫu PostgreSQL, SQL Server .sqlplan, MySQL và SQLite để phân tích trực tiếp trên web.'
                              : 'Includes 4 one-click sample plans for PG, SQL Server, MySQL, and SQLite directly on the web.'}
                          </p>
                        </div>
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-300">
                          <span>{isVi ? 'Mở /app?tab=sql' : 'Open /app?tab=sql'}</span>
                          <ArrowRight className="size-3.5" aria-hidden="true" />
                        </span>
                      </div>
                    </Link>

                    <Link
                      href="/app?mode=live"
                      className="nl-interactive-card group block"
                    >
                      <div className="nl-card-surface flex h-full flex-col justify-between gap-4 rounded-xl border border-white/10 bg-[#0f1422] p-5 group-hover:border-emerald-400/45">
                        <div className="space-y-2">
                          <span className="inline-block rounded-md bg-sky-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-sky-300">
                            {isVi ? 'Web + 1 file .exe Agent' : 'Web + 1-click .exe Agent'}
                          </span>
                          <h3 className="text-base font-semibold text-white">
                            {isVi ? 'Live Stream & 6 Snippet' : 'Live Stream & 6 Snippets'}
                          </h3>
                          <p className="text-xs leading-relaxed text-zinc-400">
                            {isVi
                              ? 'Dùng thử Demo ngay trên web hoặc mở file .exe Agent để web tự bắt log backend local trực tiếp.'
                              : 'Preview Demo Mode on the web or open the .exe Agent so this web app captures real local traffic live.'}
                          </p>
                        </div>
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                          <span>{isVi ? 'Mở /app?mode=live' : 'Open /app?mode=live'}</span>
                          <ArrowRight className="size-3.5" aria-hidden="true" />
                        </span>
                      </div>
                    </Link>
                  </div>
                )}

                {installTab === 'local' && (
                  <div className="space-y-6">
                    <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-emerald-400/25 bg-emerald-500/[0.06] p-5">
                      <div className="max-w-2xl space-y-1.5">
                        <h3 className="text-base font-bold text-white">
                          {isVi
                            ? 'NetLens Local Agent — Tải 1 file .exe, không cần clone repo hay cài Node.js'
                            : 'NetLens Local Agent — Single .exe download, no git clone or Node.js needed'}
                        </h3>
                        <p className="text-xs leading-relaxed text-zinc-300">
                          {isVi
                            ? 'Click đúp file .exe để mở cổng loopback 127.0.0.1:3001. Agent sẽ tự mở trang Live Stream trên web và kết nối trực tiếp vào backend dev của bạn (Chrome / Edge / Firefox).'
                            : 'Double-click the .exe to start 127.0.0.1:3001 locally. It automatically opens the hosted Live Stream web app and streams your local backend traffic directly (Chrome / Edge / Firefox).'}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5">
                        <a
                          href={COLLECTOR_EXE_DOWNLOAD_URL}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-zinc-200"
                        >
                          <Download className="size-4" aria-hidden="true" />
                          <span>
                            {isVi
                              ? 'Tải Windows (.exe)'
                              : 'Download Windows (.exe)'}
                          </span>
                        </a>
                        <a
                          href={COLLECTOR_CJS_DOWNLOAD_URL}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.04] px-4 py-2.5 text-xs font-medium text-zinc-200 transition-colors hover:border-white/30 hover:text-white"
                        >
                          <Terminal className="size-3.5 text-sky-400" aria-hidden="true" />
                          <span>
                            {isVi ? 'macOS / Linux (.cjs)' : 'macOS / Linux (.cjs)'}
                          </span>
                        </a>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                      {[
                        {
                          title: isVi ? 'Bước 1 · Tải & Mở Agent' : 'Step 1 · Download & Run',
                          desc: isVi
                            ? 'Windows: click đúp netlens-collector-win-x64.exe. macOS/Linux: chạy node netlens-collector.cjs.'
                            : 'Windows: double-click netlens-collector-win-x64.exe. macOS/Linux: run node netlens-collector.cjs.',
                        },
                        {
                          title: isVi ? 'Bước 2 · Dán Snippet Dev' : 'Step 2 · Paste Dev Snippet',
                          desc: isVi
                            ? 'Copy 1 trong 6 snippet middleware (ASP.NET Core + EF, Next.js, Express, FastAPI, Flask, Spring) vào dự án dev.'
                            : 'Copy any of the 6 dev-only middleware snippets into your local backend.',
                        },
                        {
                          title: isVi ? 'Bước 3 · Soi Live trên Web' : 'Step 3 · Inspect Live on Web',
                          desc: isVi
                            ? 'Mở thẳng netlens-three.vercel.app/app?mode=live — trạng thái tự chuyển xanh Connected và bắt N+1 tức thì.'
                            : 'Open netlens-three.vercel.app/app?mode=live — status flips to green Connected and flags N+1 live.',
                        },
                      ].map((step) => (
                        <div
                          key={step.title}
                          className="rounded-xl border border-white/[0.08] bg-[#0f1422] p-4"
                        >
                          <div className="font-mono text-xs font-semibold text-sky-300">
                            {step.title}
                          </div>
                          <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                            {step.desc}
                          </p>
                        </div>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-xs text-zinc-400">
                      <span>
                        {isVi
                          ? 'Kiểm tra mã băm SHA256SUMS.txt kèm theo trên trang GitHub Releases.'
                          : 'Verify SHA256SUMS.txt attached alongside binaries on GitHub Releases.'}
                      </span>
                      <a
                        href={COLLECTOR_RELEASES_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-sky-300 hover:text-sky-200"
                      >
                        <span>{isVi ? 'Xem tất cả bản tải GitHub Releases' : 'View all GitHub Releases'}</span>
                        <ExternalLink className="size-3" aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                )}

                {installTab === 'verify' && (
                  <div className="space-y-5">
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-medium text-zinc-200">
                          {isVi
                            ? 'Tự chạy toàn bộ mã nguồn (dành cho dev muốn fork / đóng góp):'
                            : 'Self-host full source code (for contributors / custom deployments):'}
                        </p>
                        <button
                          type="button"
                          onClick={() => copyCommand('local', localCommands)}
                          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.04] px-3.5 py-1.5 font-mono text-xs text-zinc-200 transition-colors hover:border-white/30 hover:text-white"
                        >
                          {copiedId === 'local' ? (
                            <Check className="size-3.5 text-emerald-400" aria-hidden="true" />
                          ) : (
                            <Copy className="size-3.5" aria-hidden="true" />
                          )}
                          <span>{copiedId === 'local' ? (isVi ? 'Đã chép' : 'Copied') : (isVi ? 'Chép lệnh' : 'Copy')}</span>
                        </button>
                      </div>
                      <pre className="overflow-x-auto rounded-xl border border-white/10 bg-[#060911] p-4 font-mono text-xs leading-relaxed text-emerald-200">
                        <code>{localCommands}</code>
                      </pre>
                    </div>

                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-medium text-zinc-200">
                          {isVi
                            ? 'Chạy đủ 5 cổng kiểm chứng chất lượng & bảo mật (117 tests):'
                            : 'Run all 5 automated quality & security gates (117 tests):'}
                        </p>
                        <button
                          type="button"
                          onClick={() => copyCommand('verify', verifyCommands)}
                          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.04] px-3.5 py-1.5 font-mono text-xs text-zinc-200 transition-colors hover:border-white/30 hover:text-white"
                        >
                          {copiedId === 'verify' ? (
                            <Check className="size-3.5 text-emerald-400" aria-hidden="true" />
                          ) : (
                            <Copy className="size-3.5" aria-hidden="true" />
                          )}
                          <span>{copiedId === 'verify' ? (isVi ? 'Đã chép' : 'Copied') : (isVi ? 'Chép lệnh' : 'Copy')}</span>
                        </button>
                      </div>
                      <pre className="overflow-x-auto rounded-xl border border-white/10 bg-[#060911] p-4 font-mono text-xs leading-relaxed text-sky-200">
                        <code>{verifyCommands}</code>
                      </pre>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 pt-1 text-xs">
                      <a
                        href={`${GITHUB_URL}/blob/main/docs/USER_GUIDE.md`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-sky-300 hover:text-sky-200"
                      >
                        <span>{isVi ? 'Hướng dẫn sử dụng chi tiết' : 'Full User Guide'}</span>
                        <ExternalLink className="size-3" aria-hidden="true" />
                      </a>
                      <a
                        href={`${GITHUB_URL}/blob/main/SECURITY.md`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-zinc-300 hover:text-white"
                      >
                        <span>{isVi ? 'Chính sách Bảo mật' : 'Security Policy'}</span>
                        <ExternalLink className="size-3" aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </Reveal>

          {/* Interactive FAQ Accordion */}
          <Reveal delayMs={120} className="mx-auto mt-16 max-w-3xl">
            <h3 className="mb-6 text-center text-2xl font-bold tracking-[-0.02em] text-white">
              {isVi ? 'Câu hỏi thường gặp' : 'Frequently Asked Questions'}
            </h3>
            <div className="divide-y divide-white/10 overflow-hidden rounded-2xl border border-white/12 bg-[#0b0f19]">
              {FAQ_ITEMS.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={item.q.en}>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                      className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold text-white transition-colors hover:bg-white/[0.03]"
                    >
                      <span>{item.q[locale]}</span>
                      <ChevronDown
                        className={`size-4 shrink-0 text-zinc-400 transition-transform duration-200 ${
                          isOpen ? 'rotate-180 text-sky-300' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                    {isOpen && (
                      <div className="px-5 pb-5 text-sm leading-relaxed text-zinc-400">
                        {item.a[locale]}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </Reveal>
        </div>
      </section>

      {/* Clean Open-Source Footer */}
      <footer className="border-t border-white/10 bg-[#05070c] py-10">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 text-xs text-zinc-400 sm:px-6">
          <div className="flex items-center gap-2.5">
            <NetLensLogo className="size-6 shrink-0" />
            <span className="font-semibold text-zinc-100">NetLens</span>
            <span aria-hidden="true" className="text-zinc-600">
              ·
            </span>
            <span>
              {isVi
                ? 'Phân tích HAR & Đa hệ SQL Ưu tiên Cục bộ'
                : 'Local-First HAR & Multi-DB SQL Observability'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <a
              href={`${GITHUB_URL}/blob/main/docs/USER_GUIDE.md`}
              target="_blank"
              rel="noopener noreferrer"
              className="py-1 transition-colors hover:text-white"
            >
              {isVi ? 'Hướng dẫn' : 'User Guide'}
            </a>
            <a
              href={`${GITHUB_URL}/blob/main/LICENSE`}
              target="_blank"
              rel="noopener noreferrer"
              className="py-1 transition-colors hover:text-white"
            >
              {isVi ? 'Giấy phép MIT' : 'MIT License'}
            </a>
            <a
              href={`${GITHUB_URL}/blob/main/SECURITY.md`}
              target="_blank"
              rel="noopener noreferrer"
              className="py-1 transition-colors hover:text-white"
            >
              {isVi ? 'Bảo mật' : 'Security'}
            </a>
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="py-1 transition-colors hover:text-white"
            >
              GitHub
            </a>
          </div>
        </div>
      </footer>
    </>
  );
}
