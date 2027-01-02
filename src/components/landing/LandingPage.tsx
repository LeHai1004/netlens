'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowDown,
  ArrowRight,
  Languages,
  Play,
  ShieldCheck,
  Volume2,
} from 'lucide-react';

import { NetLensLogo } from '@/components/ui/NetLensLogo';
import { useLocale } from '@/hooks/useLocale';
import { InstallAndFaqSection } from './InstallAndFaqSection';
import { InteractiveRedactorSection } from './InteractiveRedactorSection';
import { InteractiveSqlAndLiveSection } from './InteractiveSqlAndLiveSection';
import { InteractiveWaterfallSection } from './InteractiveWaterfallSection';
import { Reveal } from './Reveal';

const GITHUB_URL = 'https://github.com/LeHai1004/netlens';

function GitHubIcon({ className = 'size-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z" />
    </svg>
  );
}

export function LandingPage() {
  const { locale, toggleLocale } = useLocale();
  const isVi = locale === 'vi';
  const [playingFilm, setPlayingFilm] = useState(false);
  const progressBarRef = useRef<HTMLDivElement | null>(null);

  // Zero-re-render GPU scroll progress bar on top navbar
  useEffect(() => {
    let rafId = 0;
    const updateProgress = () => {
      rafId = 0;
      const bar = progressBarRef.current;
      if (!bar) return;
      const scrollable = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
      const ratio = Math.min(1, Math.max(0, window.scrollY / scrollable));
      bar.style.transform = `scaleX(${ratio.toFixed(4)})`;
    };

    const onScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(updateProgress);
    };

    updateProgress();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const navItems = [
    { href: '#sandbox', label: isVi ? 'Thử Bảo mật' : 'Privacy Sandbox' },
    { href: '#waterfall', label: 'Waterfall' },
    { href: '#sql', label: isVi ? 'Cây SQL 4-DB' : '4-DB SQL Tree' },
    { href: '#live-stream', label: 'Live Stream' },
    { href: '#cai-dat', label: isVi ? 'Cài đặt' : 'Install' },
  ];

  const proofItems = isVi
    ? [
        { k: '0 byte', v: 'Gửi lên mạng khi phân tích' },
        { k: '30 MB', v: 'File .har xử lý trong Web Worker' },
        { k: '4 Hệ SQL', v: 'PostgreSQL · MSSQL · MySQL · SQLite' },
        { k: '-99.6%', v: 'Nén token khi chẩn đoán AI' },
        { k: '117 Tests', v: 'Kiểm thử tự động & bảo mật' },
      ]
    : [
        { k: '0 bytes', v: 'Uploaded during local analysis' },
        { k: '30 MB', v: '.har parsed inside Web Worker' },
        { k: '4 Engines', v: 'PostgreSQL · MSSQL · MySQL · SQLite' },
        { k: '-99.6%', v: 'AI summary token reduction' },
        { k: '117 Tests', v: 'Automated core & security checks' },
      ];

  return (
    <div className="min-h-screen bg-[#07090e] text-zinc-100">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-white focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-zinc-950"
      >
        {isVi ? 'Bỏ qua đến nội dung chính' : 'Skip to main content'}
      </a>

      {/* Sticky Top Glass Navbar with GPU Scroll Hairline */}
      <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#07090e]/88 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <a
            href="#top"
            className="inline-flex shrink-0 items-center gap-2.5 text-sm font-bold tracking-tight text-white"
          >
            <NetLensLogo className="size-7 shrink-0" />
            <span>NetLens</span>
          </a>

          <nav
            aria-label={isVi ? 'Điều hướng chính' : 'Primary navigation'}
            className="hidden items-center gap-1 md:flex"
          >
            {navItems.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="rounded-full px-3 py-1.5 text-xs font-medium text-zinc-300 transition-colors hover:bg-white/[0.06] hover:text-white"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="GitHub"
              className="hidden items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.03] px-3 py-1.5 text-xs font-medium text-zinc-300 transition-colors hover:border-white/25 hover:text-white sm:inline-flex"
            >
              <GitHubIcon className="size-3.5" />
              <span>GitHub</span>
            </a>

            <button
              type="button"
              onClick={toggleLocale}
              aria-label={
                isVi ? 'Switch to English' : 'Chuyển sang Tiếng Việt'
              }
              className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.03] px-3 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:border-white/25 hover:text-white"
            >
              <Languages className="size-3.5 text-sky-400" aria-hidden="true" />
              <span>{isVi ? 'EN' : 'VI'}</span>
            </button>

            <Link
              href="/app"
              className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-zinc-200"
            >
              <span>{isVi ? 'Mở Web App' : 'Open App'}</span>
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {/* GPU Scroll Progress Hairline */}
        <div
          ref={progressBarRef}
          aria-hidden="true"
          style={{ transform: 'scaleX(0)' }}
          className="h-[2px] w-full origin-left bg-gradient-to-r from-sky-400 via-blue-500 to-emerald-400"
        />
      </header>

      <main id="main-content">
        {/* SECTION 1: CINEMATIC HERO + INLINE INTERACTIVE 25s PRODUCT FILM */}
        <section
          id="top"
          className="relative overflow-hidden pb-20 pt-14 sm:pb-24 sm:pt-20"
        >
          {/* Ambient radial spotlight — pure static CSS, 0 scroll repaint cost */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[560px] bg-[radial-gradient(ellipse_75%_55%_at_50%_0%,rgba(37,99,235,0.18),rgba(16,185,129,0.06)_45%,transparent_75%)]"
          />

          <div className="relative mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mx-auto max-w-4xl text-center">
              <h1 className="text-balance text-4xl font-bold leading-[1.05] tracking-[-0.035em] text-white sm:text-6xl lg:text-[4.25rem]">
                {isVi
                  ? 'Soi lỗi API chậm và cây SQL mà không gửi bí mật nào lên mạng.'
                  : 'Debug slow APIs and SQL trees without uploading a single secret.'}
              </h1>

              <p className="mx-auto mt-6 max-w-2xl text-pretty text-base leading-relaxed text-zinc-300/90 sm:text-lg">
                {isVi
                  ? 'NetLens phân tích file .har của Chrome DevTools và kế hoạch thực thi của 4 hệ SQL ngay trong Web Worker trình duyệt. Miễn phí, không cần đăng nhập, mã nguồn mở MIT.'
                  : 'NetLens parses Chrome DevTools .har captures and 4-engine SQL execution plans right inside your browser Web Worker. Free, zero-auth, MIT open source.'}
              </p>

              {/* Primary Hero Actions */}
              <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
                <Link
                  href="/app"
                  className="inline-flex min-h-12 items-center gap-2 rounded-full bg-white px-7 py-3 text-sm font-semibold text-zinc-950 shadow-[0_12px_36px_rgba(255,255,255,0.14)] transition-colors hover:bg-zinc-200"
                >
                  <span>{isVi ? 'Mở Web App ngay' : 'Launch Web App'}</span>
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>

                <a
                  href="#sandbox"
                  className="inline-flex min-h-12 items-center gap-2 rounded-full border border-white/18 bg-white/[0.05] px-6 py-3 text-sm font-medium text-white transition-colors hover:border-white/35 hover:bg-white/[0.1]"
                >
                  <span>{isVi ? 'Thử tương tác bên dưới' : 'Try Live Sandboxes'}</span>
                  <ArrowDown className="size-4 text-sky-300" aria-hidden="true" />
                </a>

                <a
                  href="#cai-dat"
                  className="inline-flex min-h-12 items-center gap-1.5 px-3 text-sm font-medium text-zinc-300 transition-colors hover:text-white"
                >
                  <span>{isVi ? 'Cài đặt & Local Collector' : 'Install & Local Collector'}</span>
                </a>
              </div>
            </div>

            {/* Inline Hero Product Film Theatre */}
            <Reveal delayMs={80} className="mt-12 sm:mt-14">
              <div className="overflow-hidden rounded-2xl border border-white/14 bg-[#0a0e18] shadow-[0_32px_100px_-20px_rgba(0,0,0,0.92)]">
                {/* Browser Chrome Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#0e1320] px-4 py-3">
                  <div className="flex items-center gap-2">
                    <span className="size-2.5 rounded-full bg-rose-400/80" />
                    <span className="size-2.5 rounded-full bg-amber-400/80" />
                    <span className="size-2.5 rounded-full bg-emerald-400/80" />
                    <span className="ml-2 font-mono text-xs text-zinc-400">
                      {isVi
                        ? 'netlens-demo.mp4 · 25s · 1080p 60fps'
                        : 'netlens-demo.mp4 · 25s · 1080p 60fps'}
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-emerald-300">
                      <ShieldCheck className="size-3.5" aria-hidden="true" />
                      <span>{isVi ? '0 byte rời máy' : '0 bytes uploaded'}</span>
                    </span>
                    <span className="hidden items-center gap-1.5 font-mono text-[11px] text-zinc-400 sm:inline-flex">
                      <Volume2 className="size-3.5 text-sky-400" aria-hidden="true" />
                      <span>{isVi ? 'Có nhạc nền lo-fi' : 'Lo-fi stereo audio'}</span>
                    </span>
                  </div>
                </div>

                {/* 16:9 Stage — Click to Play Inline (zero bandwidth fetched until clicked) */}
                <div className="relative aspect-video w-full bg-[#05080f]">
                  {playingFilm ? (
                    <video
                      src="/demo/netlens-demo.mp4"
                      poster="/demo/showcase-intro.jpg"
                      controls
                      autoPlay
                      playsInline
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => setPlayingFilm(true)}
                      aria-label={
                        isVi
                          ? 'Phát video giới thiệu NetLens 25 giây'
                          : 'Play NetLens 25-second product film'
                      }
                      className="group relative block h-full w-full text-left"
                    >
                      <Image
                        src="/demo/showcase-intro.jpg"
                        alt={
                          isVi
                            ? 'Xem trước video giới thiệu NetLens 25 giây'
                            : 'NetLens 25-second product film preview'
                        }
                        fill
                        priority
                        sizes="(max-width: 1152px) 100vw, 1152px"
                        className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.015]"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#05080f]/80 via-[#05080f]/20 to-transparent" />
                      <div className="absolute inset-0 flex flex-col items-center justify-center gap-4">
                        <span className="inline-flex size-20 items-center justify-center rounded-full border border-white/30 bg-[#0b101d]/85 text-white shadow-[0_20px_50px_rgba(0,0,0,0.75)] backdrop-blur-md transition-transform duration-300 group-hover:scale-105 group-hover:border-sky-400/70">
                          <Play
                            className="ml-1 size-8 fill-current text-white"
                            aria-hidden="true"
                          />
                        </span>
                        <span className="rounded-full border border-white/20 bg-[#0b101d]/85 px-4 py-1.5 font-mono text-xs font-medium text-zinc-100 backdrop-blur-md">
                          {isVi
                            ? '▶ Bấm xem Phim Giới Thiệu 25s (1080p · Nhạc chill)'
                            : '▶ Play 25s Product Film (1080p · 60fps · Lo-fi Audio)'}
                        </span>
                      </div>
                    </button>
                  )}
                </div>
              </div>
            </Reveal>

            {/* Verified Architecture Proof Strip */}
            <Reveal delayMs={140} className="mt-10">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {proofItems.map((item) => (
                  <div
                    key={item.k}
                    className="rounded-xl border border-white/[0.08] bg-[#0b0f19]/80 px-4 py-3.5"
                  >
                    <div className="font-mono text-lg font-bold text-white tabular-nums">
                      {item.k}
                    </div>
                    <div className="mt-1 text-xs leading-snug text-zinc-400">
                      {item.v}
                    </div>
                  </div>
                ))}
              </div>
            </Reveal>
          </div>
        </section>

        {/* SECTION 2: LIVE REDACTOR SANDBOX (REAL src/lib/core/redactor.ts) */}
        <InteractiveRedactorSection locale={locale} />

        {/* SECTION 3: INTERACTIVE CLICKABLE WATERFALL & SPAN INSPECTOR */}
        <InteractiveWaterfallSection locale={locale} />

        {/* SECTIONS 4, 5, 6: 4-DB SQL TREE + AI COMPRESSION + LIVE STREAM */}
        <InteractiveSqlAndLiveSection locale={locale} />

        {/* SECTIONS 7 & 8: COMPARISON + #cai-dat INSTALL HUB + FAQ + FOOTER */}
        <InstallAndFaqSection locale={locale} />
      </main>
    </div>
  );
}
