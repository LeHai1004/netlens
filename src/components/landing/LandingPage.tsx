'use client';

import { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, ChevronDown, ShieldCheck } from 'lucide-react';

import { NetLensLogo } from '@/components/ui/NetLensLogo';
import { useLocale } from '@/hooks/useLocale';
import { type ChapterId, LANDING_COPY } from './landing-copy';

// Lazy-load the interactive frosted-glass workbench panel so initial hero paint stays instant
const StagePanel = dynamic(
  () => import('./StagePanel').then((mod) => mod.StagePanel),
  {
    loading: () => (
      <div className="relative flex w-full items-center justify-center py-4">
        <div className="h-[340px] w-full animate-pulse rounded-3xl border border-white/10 bg-[#0b0e17]/70 backdrop-blur-md" />
      </div>
    ),
  }
);

const GITHUB_URL = 'https://github.com/LeHai1004/netlens';

const CHAPTER_IDS: readonly ChapterId[] = [
  'hero',
  'privacy',
  'waterfall',
  'sql',
  'start',
];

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
  const copy = LANDING_COPY[locale];
  const [activeChapter, setActiveChapter] = useState<ChapterId>('hero');

  const backdropRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const activeChapterRef = useRef<ChapterId>('hero');

  // Zero-re-render GPU scroll loop: mutates backdrop scale directly on ref & updates chapter only on discrete index changes
  useEffect(() => {
    const prefersReduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    let rafId = 0;
    const syncScroll = () => {
      rafId = 0;
      const scrollY = window.scrollY;
      const maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );

      if (!prefersReduced && backdropRef.current) {
        const progress = Math.min(1, Math.max(0, scrollY / maxScroll));
        const scale = 1 + progress * 0.06;
        backdropRef.current.style.transform = `translate3d(0, 0, 0) scale(${scale.toFixed(4)})`;
      }

      if (window.innerWidth >= 1024 && trackRef.current) {
        const rect = trackRef.current.getBoundingClientRect();
        const scrollable = Math.max(1, trackRef.current.offsetHeight - window.innerHeight);
        const trackProgress = Math.min(
          0.9999,
          Math.max(0, -rect.top / scrollable)
        );
        const nextIdx = Math.min(
          CHAPTER_IDS.length - 1,
          Math.floor(trackProgress * CHAPTER_IDS.length)
        );
        const nextId = CHAPTER_IDS[nextIdx];
        if (nextId !== activeChapterRef.current) {
          activeChapterRef.current = nextId;
          setActiveChapter(nextId);
        }
      }
    };

    const onScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(syncScroll);
    };

    syncScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const scrollToChapter = (id: ChapterId) => {
    activeChapterRef.current = id;
    setActiveChapter(id);

    if (window.innerWidth < 1024) {
      const mobileEl = document.getElementById(`mobile-${id}`);
      mobileEl?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }

    if (trackRef.current) {
      const idx = CHAPTER_IDS.indexOf(id);
      const scrollable = Math.max(
        0,
        trackRef.current.offsetHeight - window.innerHeight
      );
      const targetRatio =
        CHAPTER_IDS.length > 1
          ? (idx + 0.15) / CHAPTER_IDS.length
          : 0;
      const top =
        trackRef.current.offsetTop +
        (idx === 0 ? 0 : idx === CHAPTER_IDS.length - 1 ? scrollable : targetRatio * scrollable);
      window.scrollTo({ top, behavior: 'smooth' });
    }
  };

  const chapter = copy.chapters[activeChapter];
  const activeIndex = CHAPTER_IDS.indexOf(activeChapter);

  return (
    <div className="relative min-h-screen bg-[#07090e] text-zinc-100">
      <a
        href="#main-stage"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-white focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-zinc-950"
      >
        {copy.skipToContent}
      </a>

      {/* Fixed Atmospheric Backdrop — single GPU layer, zero React re-renders */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div
          ref={backdropRef}
          className="relative h-full w-full will-change-transform [transform:translate3d(0,0,0)]"
        >
          <Image
            src="/landing-backdrop.jpg"
            alt=""
            fill
            priority
            sizes="100vw"
            quality={85}
            className="object-cover object-center opacity-90"
          />
        </div>
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#06080d]/85 via-[#06080d]/45 to-[#06080d]/55"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#06080d]/90 via-transparent to-[#06080d]/60"
        />
      </div>

      {/* Live Interactive Top Telemetry Pills */}
      <div className="fixed inset-x-0 top-3 z-30 hidden px-4 lg:block">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => scrollToChapter('hero')}
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 font-mono text-[11px] backdrop-blur-md transition-colors ${
                activeChapter === 'hero'
                  ? 'border-sky-400/45 bg-[#0d1422]/85 text-sky-200'
                  : 'border-white/10 bg-[#0b0d14]/78 text-zinc-300 hover:border-white/20 hover:text-white'
              }`}
            >
              <NetLensLogo className="size-4 shrink-0" />
              <span>{copy.topBar.workerPill}</span>
            </button>

            <button
              type="button"
              onClick={() => scrollToChapter('privacy')}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-mono text-[11px] backdrop-blur-md transition-colors ${
                activeChapter === 'privacy'
                  ? 'border-emerald-400/50 bg-emerald-950/75 text-emerald-200'
                  : 'border-white/10 bg-[#0b0d14]/78 text-emerald-300 hover:border-emerald-400/35'
              }`}
            >
              <span className="size-1.5 rounded-full bg-emerald-400" />
              <span>{copy.topBar.privacyPill}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              const next = CHAPTER_IDS[(activeIndex + 1) % CHAPTER_IDS.length];
              scrollToChapter(next);
            }}
            className="inline-flex items-center gap-2.5 rounded-full border border-sky-400/35 bg-[#0b0f1a]/88 px-4 py-1.5 font-mono text-xs text-zinc-100 shadow-lg backdrop-blur-md transition-colors hover:border-sky-400/60"
          >
            <ShieldCheck
              className="size-3.5 text-sky-400"
              aria-hidden="true"
            />
            <span>{chapter.pillStatus}</span>
            <span className="ml-1 text-[10px] text-zinc-400 tabular-nums">
              {activeIndex + 1}/{CHAPTER_IDS.length}
            </span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => scrollToChapter('sql')}
              className={`rounded-full border px-3 py-1.5 font-mono text-[11px] backdrop-blur-md transition-colors ${
                activeChapter === 'sql'
                  ? 'border-sky-400/45 bg-[#0d1422]/85 text-sky-200'
                  : 'border-white/10 bg-[#0b0d14]/78 text-zinc-300 hover:border-white/20 hover:text-white'
              }`}
            >
              {copy.topBar.enginesPill}
            </button>

            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full border border-white/10 bg-[#0b0d14]/78 px-3 py-1.5 font-mono text-[11px] text-zinc-300 backdrop-blur-md transition-colors hover:border-white/25 hover:text-white"
            >
              {copy.topBar.openSourcePill}
            </a>
          </div>
        </div>
      </div>

      {/* DESKTOP: Silky GPU Cross-Fade Sticky Storytelling Stage */}
      <main id="main-stage" className="relative z-10">
        <div
          ref={trackRef}
          className="relative hidden h-[420vh] lg:block"
        >
          <div className="sticky top-0 flex h-screen items-center">
            <div className="mx-auto grid w-full max-w-7xl grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] items-center gap-12 px-8 pb-16 pt-12">
              {/* Left: Persistent GPU Cross-Fading Chapter Stack (zero DOM remounts) */}
              <div className="grid items-center">
                {CHAPTER_IDS.map((id, idx) => {
                  const item = copy.chapters[id];
                  const isActive = activeChapter === id;
                  const isPast = idx < activeIndex;
                  return (
                    <div
                      key={id}
                      aria-hidden={!isActive}
                      className={`nl-smooth-layer col-start-1 row-start-1 space-y-6 ${
                        isActive
                          ? 'pointer-events-auto opacity-100 translate-y-0'
                          : isPast
                            ? 'pointer-events-none opacity-0 -translate-y-4'
                            : 'pointer-events-none opacity-0 translate-y-4'
                      }`}
                    >
                      {id === 'hero' ? (
                        <h1 className="text-balance text-5xl font-bold leading-[1.03] tracking-[-0.035em] text-white xl:text-[4.25rem]">
                          {item.headline}
                        </h1>
                      ) : (
                        <h2 className="text-balance text-5xl font-bold leading-[1.04] tracking-[-0.035em] text-white xl:text-[3.75rem]">
                          {item.headline}
                        </h2>
                      )}

                      <p className="max-w-[48ch] text-pretty text-lg leading-relaxed text-zinc-200/85">
                        {item.body}
                      </p>

                      {id === 'hero' && (
                        <div className="space-y-4 pt-2">
                          <div className="flex flex-wrap items-center gap-4">
                            <Link
                              href="/app"
                              tabIndex={isActive ? 0 : -1}
                              className="inline-flex items-center gap-2 rounded-full bg-white px-7 py-3.5 text-sm font-semibold text-zinc-950 transition-colors hover:bg-zinc-200"
                            >
                              <span>{copy.heroActions.primaryCta}</span>
                              <ArrowRight
                                className="size-4"
                                aria-hidden="true"
                              />
                            </Link>
                            <Link
                              href="/app?tab=sql"
                              tabIndex={isActive ? 0 : -1}
                              className="inline-flex items-center gap-1.5 border-b border-white/45 pb-0.5 text-sm font-medium text-white transition-colors hover:border-white hover:text-sky-200"
                            >
                              <span>{copy.heroActions.secondaryCta}</span>
                            </Link>
                          </div>
                          <p className="flex items-center gap-2 text-xs text-zinc-300/80">
                            <ChevronDown
                              className="size-3.5 text-sky-300"
                              aria-hidden="true"
                            />
                            <span>{copy.heroActions.scrollHint}</span>
                          </p>
                        </div>
                      )}

                      {id !== 'hero' && id !== 'start' && (
                        <div className="pt-1">
                          <button
                            type="button"
                            tabIndex={isActive ? 0 : -1}
                            onClick={() =>
                              scrollToChapter(
                                CHAPTER_IDS[
                                  Math.min(CHAPTER_IDS.length - 1, idx + 1)
                                ]
                              )
                            }
                            className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-4 py-2 text-xs font-medium text-zinc-200 transition-colors hover:border-white/30 hover:bg-white/[0.12]"
                          >
                            <span>
                              {copy.chapters[CHAPTER_IDS[idx + 1]].pillStatus}
                            </span>
                            <ChevronDown
                              className="size-3.5"
                              aria-hidden="true"
                            />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Right: Persistent Frosted Panel with GPU cross-fade (zero blur flicker) */}
              <div className="flex items-center justify-end">
                <StagePanel activeChapter={activeChapter} copy={copy.stage} />
              </div>
            </div>
          </div>
        </div>

        {/* MOBILE & TABLET (< lg): Clean vertical stacked chapters */}
        <div className="space-y-16 px-4 pb-28 pt-10 sm:px-6 lg:hidden">
          {CHAPTER_IDS.map((id) => {
            const item = copy.chapters[id];
            return (
              <section
                key={id}
                id={`mobile-${id}`}
                className="mx-auto max-w-2xl space-y-6"
              >
                <div className="space-y-3">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#0b0d14]/80 px-3 py-1 font-mono text-[11px] text-sky-200 backdrop-blur-md">
                    {item.pillStatus}
                  </span>
                  {id === 'hero' ? (
                    <h1 className="text-balance text-4xl font-bold leading-[1.06] tracking-[-0.03em] text-white sm:text-5xl">
                      {item.headline}
                    </h1>
                  ) : (
                    <h2 className="text-balance text-3xl font-bold leading-[1.08] tracking-[-0.025em] text-white sm:text-4xl">
                      {item.headline}
                    </h2>
                  )}
                  <p className="text-pretty text-base leading-relaxed text-zinc-200/85">
                    {item.body}
                  </p>
                  {id === 'hero' && (
                    <div className="flex flex-wrap items-center gap-4 pt-2">
                      <Link
                        href="/app"
                        className="inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-6 py-2.5 text-sm font-semibold text-zinc-950 transition-colors hover:bg-zinc-200"
                      >
                        <span>{copy.heroActions.primaryCta}</span>
                        <ArrowRight className="size-4" aria-hidden="true" />
                      </Link>
                      <Link
                        href="/app?tab=sql"
                        className="inline-flex min-h-11 items-center border-b border-white/45 text-sm font-medium text-white"
                      >
                        {copy.heroActions.secondaryCta}
                      </Link>
                    </div>
                  )}
                </div>

                <StagePanel
                  activeChapter={id}
                  copy={copy.stage}
                  singleMode
                />
              </section>
            );
          })}
        </div>

        {/* Clean Open-Source Footer */}
        <footer className="relative z-10 border-t border-white/10 bg-[#06080d]/85 pb-28 pt-10 backdrop-blur-md">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 text-xs text-zinc-400 sm:px-6">
            <div className="flex items-center gap-2.5">
              <NetLensLogo className="size-6 shrink-0" />
              <span className="font-semibold text-zinc-100">NetLens</span>
              <span aria-hidden="true" className="text-zinc-600">
                ·
              </span>
              <span>{copy.footer.tagline}</span>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <a
                href={`${GITHUB_URL}/blob/main/LICENSE`}
                target="_blank"
                rel="noopener noreferrer"
                className="py-1.5 transition-colors hover:text-white"
              >
                {copy.footer.license}
              </a>
              <a
                href={`${GITHUB_URL}/blob/main/SECURITY.md`}
                target="_blank"
                rel="noopener noreferrer"
                className="py-1.5 transition-colors hover:text-white"
              >
                {copy.footer.security}
              </a>
              <a
                href={`${GITHUB_URL}/blob/main/CONTRIBUTING.md`}
                target="_blank"
                rel="noopener noreferrer"
                className="py-1.5 transition-colors hover:text-white"
              >
                {copy.footer.contributing}
              </a>
              <a
                href={GITHUB_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 py-1.5 transition-colors hover:text-white"
              >
                <GitHubIcon className="size-3.5" />
                <span>GitHub</span>
              </a>
            </div>
          </div>
        </footer>
      </main>

      {/* Bottom Floating Obsidian Glass Dock */}
      <nav
        aria-label={copy.dock.ariaLabel}
        className="fixed bottom-4 left-1/2 z-40 w-[calc(100%-1.5rem)] max-w-fit -translate-x-1/2"
      >
        <div className="flex items-center gap-1 rounded-full border border-white/14 bg-[#0b0d14]/88 p-1.5 shadow-[0_20px_50px_rgba(0,0,0,0.8)] backdrop-blur-lg sm:gap-1.5 sm:px-2.5">
          <button
            type="button"
            onClick={() => scrollToChapter('hero')}
            className="inline-flex min-h-9 shrink-0 items-center gap-2 rounded-full px-2.5 py-1.5 text-xs font-bold text-white transition-colors hover:bg-white/[0.06]"
          >
            <NetLensLogo className="size-5 shrink-0" />
            <span>NetLens</span>
          </button>

          <div className="hidden items-center gap-0.5 md:flex">
            <button
              type="button"
              onClick={() => scrollToChapter('privacy')}
              className={`min-h-9 rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                activeChapter === 'privacy'
                  ? 'bg-white/12 text-white'
                  : 'text-zinc-300 hover:bg-white/[0.06] hover:text-white'
              }`}
            >
              {copy.dock.privacy}
            </button>
            <button
              type="button"
              onClick={() => scrollToChapter('sql')}
              className={`min-h-9 rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                activeChapter === 'sql'
                  ? 'bg-white/12 text-white'
                  : 'text-zinc-300 hover:bg-white/[0.06] hover:text-white'
              }`}
            >
              {copy.dock.sql}
            </button>
            <button
              type="button"
              onClick={() => scrollToChapter('start')}
              className={`min-h-9 rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                activeChapter === 'start'
                  ? 'bg-white/12 text-white'
                  : 'text-zinc-300 hover:bg-white/[0.06] hover:text-white'
              }`}
            >
              {copy.dock.start}
            </button>
          </div>

          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={copy.dock.githubAria}
            className="hidden min-h-9 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-zinc-300 transition-colors hover:bg-white/[0.06] hover:text-white sm:inline-flex"
          >
            <GitHubIcon className="size-3.5" />
            <span>{copy.dock.github}</span>
          </a>

          <button
            type="button"
            onClick={toggleLocale}
            aria-label={copy.dock.toggleLocaleAria}
            className="min-h-9 shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:bg-white/[0.08] hover:text-white"
          >
            {copy.dock.toggleLocaleLabel}
          </button>

          <Link
            href="/app"
            className="inline-flex min-h-9 shrink-0 items-center whitespace-nowrap rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-zinc-200"
          >
            {copy.dock.launchApp}
          </Link>
        </div>
      </nav>
    </div>
  );
}
