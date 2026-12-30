'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Globe2,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { AiDiagnosisCard } from '@/components/ai/AiDiagnosisCard';
import { SqlTreeView } from '@/components/sql-tree/SqlTreeView';
import { Badge } from '@/components/ui/Badge';
import { StatusBanner } from '@/components/ui/StatusBanner';
import { WaterfallView } from '@/components/waterfall/WaterfallView';
import { runRules } from '@/lib/core/rules';
import type { PlanNode, TraceSpan } from '@/lib/core/types';
import { DICTIONARIES, LOCALE_STORAGE_KEY, type Locale } from '@/lib/i18n';
import { getDeleteToken } from '@/lib/snapshot-storage';
import type { AIDiagnosis } from '@/lib/validation';
import { SnapshotDeleteCard } from './SnapshotDeleteCard';

interface FetchedSnapshot {
  id: string;
  kind: 'har' | 'explain';
  title: string;
  summaryStats: {
    totalDurationMs: number;
    requestCount: number;
    flaggedCount: number;
    redactedCount: number;
  };
  payload:
    | { kind: 'har'; spans: TraceSpan[] }
    | { kind: 'explain'; plan: PlanNode };
  aiResult: AIDiagnosis | null;
  createdAt: string;
  expiresAt: string;
}

type ViewState =
  | { kind: 'loading' }
  | { kind: 'not_found' }
  | { kind: 'error'; message: string }
  | { kind: 'deleted' }
  | { kind: 'ready'; snapshot: FetchedSnapshot };

function formatDate(iso: string, locale: Locale): string {
  try {
    return new Intl.DateTimeFormat(locale === 'vi' ? 'vi-VN' : 'en-US', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function SnapshotViewer() {
  const params = useParams<{ id: string }>();
  const snapshotId = typeof params?.id === 'string' ? params.id : '';

  const [locale, setLocale] = useState<Locale>('en');
  const [view, setView] = useState<ViewState>({ kind: 'loading' });
  const [savedToken, setSavedToken] = useState<string | null>(null);
  const dict = DICTIONARIES[locale];

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(LOCALE_STORAGE_KEY);
      if (saved === 'en' || saved === 'vi') {
        setLocale(saved);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    if (!snapshotId) {
      setView({ kind: 'not_found' });
      return;
    }

    setSavedToken(getDeleteToken(snapshotId));
    let cancelled = false;
    setView({ kind: 'loading' });

    async function load() {
      try {
        const res = await fetch(
          `/api/snapshots/${encodeURIComponent(snapshotId)}`,
          { cache: 'no-store' }
        );
        if (cancelled) return;

        if (res.status === 404) {
          setView({ kind: 'not_found' });
          return;
        }

        const data = (await res.json().catch(() => null)) as
          | FetchedSnapshot
          | { error?: { message?: string } }
          | null;

        if (!res.ok || !data || !('id' in data)) {
          setView({
            kind: 'error',
            message:
              (data && 'error' in data && data.error?.message) ||
              'HTTP error while loading snapshot.',
          });
          return;
        }

        setView({ kind: 'ready', snapshot: data });
      } catch {
        if (!cancelled) {
          setView({ kind: 'error', message: 'Network error.' });
        }
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [snapshotId]);

  const handleToggleLocale = () => {
    const next: Locale = locale === 'en' ? 'vi' : 'en';
    setLocale(next);
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  };

  const findings = useMemo(() => {
    if (view.kind !== 'ready') return [];
    const { payload } = view.snapshot;
    return payload.kind === 'har'
      ? runRules(payload.spans)
      : runRules([], payload.plan);
  }, [view]);

  return (
    <div className="min-h-screen bg-canvas text-zinc-100">
      <header className="sticky top-0 z-20 border-b border-line bg-canvas/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <Link
              href="/"
              className="flex items-center gap-2.5 transition-opacity hover:opacity-90"
            >
              <span className="grid size-8 place-items-center rounded-lg border border-blue-400/30 bg-[#132448] text-blue-300 shadow-[0_0_18px_#3b82f626]">
                <ShieldCheck className="size-4" />
              </span>
              <span className="text-lg font-bold tracking-tight text-zinc-100">
                NetLens
              </span>
            </Link>
            <Badge tone="blue">{dict.snapshot.readOnlyBadge}</Badge>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-panel px-3 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:border-zinc-600 hover:bg-zinc-800"
            >
              <ArrowLeft className="size-3.5" />
              {dict.snapshot.backHome}
            </Link>

            <button
              type="button"
              onClick={handleToggleLocale}
              aria-label="Toggle language EN/VI"
              className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-panel px-2.5 py-1.5 text-xs font-semibold text-zinc-200 transition-colors hover:border-zinc-600 hover:bg-zinc-800"
            >
              <Globe2 className="size-3.5 text-blue-400" />
              <span>{locale === 'en' ? 'EN' : 'VI'}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6">
        {view.kind === 'loading' && (
          <StatusBanner variant="loading" message={dict.snapshot.loading} />
        )}

        {view.kind === 'not_found' && (
          <section className="grid min-h-72 place-items-center rounded-xl border border-line bg-panel p-8 text-center">
            <div className="max-w-md space-y-3">
              <div className="mx-auto grid size-12 place-items-center rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-300">
                <ShieldAlert className="size-6" />
              </div>
              <h1 className="text-base font-semibold text-zinc-100">
                {dict.snapshot.notFoundTitle}
              </h1>
              <p className="text-xs text-muted">{dict.snapshot.notFoundBody}</p>
              <Link
                href="/"
                className="inline-flex items-center gap-2 rounded-lg border border-blue-500/35 bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-500"
              >
                <ArrowLeft className="size-3.5" />
                {dict.snapshot.backHome}
              </Link>
            </div>
          </section>
        )}

        {view.kind === 'error' && (
          <StatusBanner
            variant="error"
            message={dict.snapshot.loadErrorTitle}
            detail={view.message}
          />
        )}

        {view.kind === 'deleted' && (
          <section className="grid min-h-72 place-items-center rounded-xl border border-emerald-500/25 bg-panel p-8 text-center">
            <div className="max-w-md space-y-3">
              <div className="mx-auto grid size-12 place-items-center rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-300">
                <CheckCircle2 className="size-6" />
              </div>
              <h1 className="text-base font-semibold text-zinc-100">
                {dict.snapshot.deletedTitle}
              </h1>
              <p className="text-xs text-muted">{dict.snapshot.deletedBody}</p>
              <Link
                href="/"
                className="inline-flex items-center gap-2 rounded-lg border border-blue-500/35 bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-500"
              >
                <ArrowLeft className="size-3.5" />
                {dict.snapshot.backHome}
              </Link>
            </div>
          </section>
        )}

        {view.kind === 'ready' && (
          <>
            <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-panel px-5 py-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-base font-semibold text-zinc-100">
                    {view.snapshot.title}
                  </h1>
                  <Badge tone="emerald">
                    {dict.snapshot.redactedBadge(
                      view.snapshot.summaryStats.redactedCount
                    )}
                  </Badge>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
                  <span className="inline-flex items-center gap-1">
                    <CalendarClock className="size-3.5" />
                    {dict.snapshot.createdAt}:{' '}
                    {formatDate(view.snapshot.createdAt, locale)}
                  </span>
                  <span>•</span>
                  <span>
                    {dict.snapshot.expiresAt}:{' '}
                    {formatDate(view.snapshot.expiresAt, locale)}
                  </span>
                </div>
              </div>

              <code className="rounded-lg border border-line bg-canvas px-2.5 py-1 font-mono text-xs text-zinc-300">
                /s/{view.snapshot.id}
              </code>
            </section>

            {view.snapshot.payload.kind === 'har' ? (
              <WaterfallView
                spans={view.snapshot.payload.spans}
                findings={findings}
                aiSlot={
                  <AiDiagnosisCard
                    status="success"
                    diagnosis={view.snapshot.aiResult}
                    errorMessage={null}
                    tokenEstimate={null}
                    findingCount={findings.length}
                    readOnly
                    dict={dict}
                  />
                }
                dict={dict}
              />
            ) : (
              <SqlTreeView
                analysis={{
                  plan: view.snapshot.payload.plan,
                  findings,
                  sourceName: view.snapshot.title,
                }}
                readOnly
                aiSlot={
                  <AiDiagnosisCard
                    status="success"
                    diagnosis={view.snapshot.aiResult}
                    errorMessage={null}
                    tokenEstimate={null}
                    findingCount={findings.length}
                    readOnly
                    dict={dict}
                  />
                }
                dict={dict}
              />
            )}

            <SnapshotDeleteCard
              snapshotId={view.snapshot.id}
              savedToken={savedToken}
              onDeleted={() => setView({ kind: 'deleted' })}
              dict={dict}
            />
          </>
        )}
      </main>
    </div>
  );
}
