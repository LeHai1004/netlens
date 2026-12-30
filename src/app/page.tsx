'use client';

import { useEffect, useMemo, useState } from 'react';

import { AiDiagnosisCard } from '@/components/ai/AiDiagnosisCard';
import { DropzoneCard } from '@/components/import/DropzoneCard';
import { RedactionDiffTable } from '@/components/import/RedactionDiffTable';
import { type AnalyzerTab, Topbar } from '@/components/layout/Topbar';
import { type ShareDraft, ShareModal } from '@/components/share/ShareModal';
import { SqlTreeView } from '@/components/sql-tree/SqlTreeView';
import { StatusBanner } from '@/components/ui/StatusBanner';
import { WaterfallView } from '@/components/waterfall/WaterfallView';
import { useAiDiagnosis } from '@/hooks/useAiDiagnosis';
import { useAnalyzerWorker } from '@/hooks/useAnalyzerWorker';
import { useSqlExplain } from '@/hooks/useSqlExplain';
import type { RedactionRules, TraceSpan } from '@/lib/core/types';
import { DICTIONARIES, LOCALE_STORAGE_KEY, type Locale } from '@/lib/i18n';

function computeTotalDurationMs(spans: TraceSpan[]): number {
  if (spans.length === 0) return 0;
  let minStart = Number.POSITIVE_INFINITY;
  let maxEnd = 0;
  for (const span of spans) {
    if (span.startMs < minStart) minStart = span.startMs;
    const end = span.startMs + span.durationMs;
    if (end > maxEnd) maxEnd = end;
  }
  return Math.max(0, Math.round((maxEnd - minStart) * 10) / 10);
}

export default function HomePage() {
  const [locale, setLocale] = useState<Locale>('en');
  const [activeTab, setActiveTab] = useState<AnalyzerTab>('import');
  const [sampleLoading, setSampleLoading] = useState(false);
  const [sampleError, setSampleError] = useState<string | null>(null);
  const [shareOpen, setShareOpen] = useState(false);

  const worker = useAnalyzerWorker();
  const sql = useSqlExplain();
  const harAi = useAiDiagnosis();
  const sqlAi = useAiDiagnosis();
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

  const handleToggleLocale = () => {
    const next: Locale = locale === 'en' ? 'vi' : 'en';
    setLocale(next);
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  };

  const handleLoadSample = async () => {
    setSampleError(null);
    setSampleLoading(true);
    harAi.reset();
    try {
      const res = await fetch('/samples/slow-ecommerce.har');
      if (!res.ok) {
        throw new Error('Failed to fetch sample');
      }
      const rawText = await res.text();
      worker.analyzeText(rawText, 'slow-ecommerce.har');
    } catch {
      setSampleError(dict.status.sampleLoadFailed);
    } finally {
      setSampleLoading(false);
    }
  };

  const handleToggleRule = (key: keyof RedactionRules) => {
    worker.reRedact({
      ...worker.rules,
      [key]: !worker.rules[key],
    });
  };

  const harDurationMs = useMemo(
    () => computeTotalDurationMs(worker.data?.spans ?? []),
    [worker.data?.spans]
  );

  const shareDraft = useMemo<ShareDraft | null>(() => {
    if (activeTab === 'sql' && sql.analysis) {
      return {
        kind: 'explain',
        defaultTitle: sql.analysis.sourceName,
        summaryStats: {
          totalDurationMs: sql.analysis.plan.actualTimeMs,
          requestCount: 1,
          flaggedCount: sql.analysis.findings.length,
          redactedCount: 0,
        },
        payload: { kind: 'explain', plan: sql.analysis.plan },
        aiResult: sqlAi.diagnosis,
      };
    }

    if (worker.status === 'success' && worker.data && worker.data.spans.length > 0) {
      return {
        kind: 'har',
        defaultTitle: worker.fileName ?? 'trace-snapshot.har',
        summaryStats: {
          totalDurationMs: harDurationMs,
          requestCount: worker.data.spans.length,
          flaggedCount: worker.data.findings.length,
          redactedCount: worker.data.redactedCount,
        },
        payload: { kind: 'har', spans: worker.data.spans },
        aiResult: harAi.diagnosis,
      };
    }

    if (sql.analysis) {
      return {
        kind: 'explain',
        defaultTitle: sql.analysis.sourceName,
        summaryStats: {
          totalDurationMs: sql.analysis.plan.actualTimeMs,
          requestCount: 1,
          flaggedCount: sql.analysis.findings.length,
          redactedCount: 0,
        },
        payload: { kind: 'explain', plan: sql.analysis.plan },
        aiResult: sqlAi.diagnosis,
      };
    }

    return null;
  }, [
    activeTab,
    harAi.diagnosis,
    harDurationMs,
    sql.analysis,
    sqlAi.diagnosis,
    worker.data,
    worker.fileName,
    worker.status,
  ]);

  return (
    <div className="min-h-screen bg-canvas text-zinc-100">
      <Topbar
        locale={locale}
        onToggleLocale={handleToggleLocale}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        requestCount={worker.data?.spans.length ?? 0}
        hasSqlPlan={Boolean(sql.analysis)}
        canShare={Boolean(shareDraft)}
        onOpenShare={() => setShareOpen(true)}
        dict={dict}
      />

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        {activeTab === 'import' && (
          <>
            <DropzoneCard
              dict={dict}
              fileName={worker.fileName}
              isLoading={worker.status === 'loading'}
              isSampleLoading={sampleLoading}
              onSelectFile={(file) => {
                setSampleError(null);
                harAi.reset();
                void worker.analyzeFile(file);
              }}
              onLoadSample={() => void handleLoadSample()}
              onReset={() => {
                setSampleError(null);
                harAi.reset();
                worker.reset();
              }}
            />

            {worker.status === 'loading' && (
              <StatusBanner variant="loading" message={dict.status.analyzing} />
            )}

            {(sampleError || (worker.status === 'error' && worker.error)) && (
              <StatusBanner
                variant="error"
                message={
                  sampleError ??
                  (worker.error ? dict.errors[worker.error.code] : '')
                }
                detail={worker.error?.message}
                actionLabel={dict.status.retry}
                onAction={() => {
                  setSampleError(null);
                  harAi.reset();
                  worker.reset();
                }}
              />
            )}

            {worker.status === 'success' && worker.data && (
              <RedactionDiffTable
                data={worker.data}
                rules={worker.rules}
                onToggleRule={handleToggleRule}
                onOpenWaterfall={() => setActiveTab('waterfall')}
                dict={dict}
              />
            )}
          </>
        )}

        {activeTab === 'waterfall' && (
          <WaterfallView
            spans={worker.data?.spans ?? []}
            findings={worker.data?.findings ?? []}
            onGoToImport={() => setActiveTab('import')}
            aiSlot={
              worker.data && worker.data.spans.length > 0 ? (
                <AiDiagnosisCard
                  status={harAi.status}
                  diagnosis={harAi.diagnosis}
                  errorMessage={harAi.errorMessage}
                  tokenEstimate={harAi.tokenEstimate}
                  findingCount={worker.data.findings.length}
                  onRun={() =>
                    void harAi.runDiagnosis(
                      {
                        kind: 'har',
                        findings: worker.data!.findings,
                        totalDurationMs: harDurationMs,
                        requestCount: worker.data!.spans.length,
                      },
                      locale,
                      dict
                    )
                  }
                  dict={dict}
                />
              ) : null
            }
            dict={dict}
          />
        )}

        {activeTab === 'sql' && (
          <SqlTreeView
            analysis={sql.analysis}
            error={sql.error}
            sampleLoading={sql.sampleLoading}
            sampleError={sql.sampleError}
            onAnalyzeText={(rawText, sourceName) => {
              sqlAi.reset();
              sql.analyzeText(rawText, sourceName);
            }}
            onLoadSample={() => {
              sqlAi.reset();
              void sql.loadSample(dict.sqlTree.sampleLoadFailed);
            }}
            onClear={() => {
              sqlAi.reset();
              sql.clear();
            }}
            aiSlot={
              sql.analysis ? (
                <AiDiagnosisCard
                  status={sqlAi.status}
                  diagnosis={sqlAi.diagnosis}
                  errorMessage={sqlAi.errorMessage}
                  tokenEstimate={sqlAi.tokenEstimate}
                  findingCount={sql.analysis.findings.length}
                  onRun={() =>
                    void sqlAi.runDiagnosis(
                      {
                        kind: 'explain',
                        findings: sql.analysis!.findings,
                        totalDurationMs: sql.analysis!.plan.actualTimeMs,
                        requestCount: 1,
                      },
                      locale,
                      dict
                    )
                  }
                  dict={dict}
                />
              ) : null
            }
            dict={dict}
          />
        )}
      </main>

      <ShareModal
        open={shareOpen}
        draft={shareDraft}
        onClose={() => setShareOpen(false)}
        dict={dict}
      />
    </div>
  );
}
