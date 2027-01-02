'use client';

import { useEffect, useMemo, useState } from 'react';

import { AiDiagnosisCard } from '@/components/ai/AiDiagnosisCard';
import { DropzoneCard } from '@/components/import/DropzoneCard';
import { RedactionDiffTable } from '@/components/import/RedactionDiffTable';
import { Topbar } from '@/components/layout/Topbar';
import { LiveStreamView } from '@/components/live/LiveStreamView';
import { type ShareDraft, ShareModal } from '@/components/share/ShareModal';
import { SqlTreeView } from '@/components/sql-tree/SqlTreeView';
import { StatusBanner } from '@/components/ui/StatusBanner';
import { WaterfallView } from '@/components/waterfall/WaterfallView';
import { useAiDiagnosis } from '@/hooks/useAiDiagnosis';
import { useAnalyzerWorker } from '@/hooks/useAnalyzerWorker';
import { useLiveStream } from '@/hooks/useLiveStream';
import { useLocale } from '@/hooks/useLocale';
import { useSqlExplain } from '@/hooks/useSqlExplain';
import { useWorkspaceNav } from '@/hooks/useWorkspaceNav';
import { detectExplainDialect } from '@/lib/core/explain-parser';
import { DEFAULT_REDACTION_RULES, redactTrace } from '@/lib/core/redactor';
import type { RedactionRules, TraceSpan } from '@/lib/core/types';
import { DICTIONARIES } from '@/lib/i18n';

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

export default function AnalyzerAppPage() {
  const { locale, toggleLocale } = useLocale();
  const { mode, setMode, activeTab, setActiveTab } = useWorkspaceNav();
  const [sampleLoading, setSampleLoading] = useState(false);
  const [sampleError, setSampleError] = useState<string | null>(null);
  const [shareOpen, setShareOpen] = useState(false);

  const worker = useAnalyzerWorker();
  const sql = useSqlExplain();
  const harAi = useAiDiagnosis();
  const sqlAi = useAiDiagnosis();
  const live = useLiveStream(mode === 'live');
  const dict = DICTIONARIES[locale];

  // Apply explicit deep-link params from Landing Page (/app?tab=sql or /app?mode=live)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const paramMode = params.get('mode');
    const paramTab = params.get('tab');

    if (paramMode === 'live' || paramMode === 'public') {
      setMode(paramMode);
    }
    if (
      paramTab === 'import' ||
      paramTab === 'waterfall' ||
      paramTab === 'sql'
    ) {
      setMode('public');
      setActiveTab(paramTab);
    }
  }, [setActiveTab, setMode]);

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
    const buildExplainDraft = (): ShareDraft | null => {
      if (!sql.analysis) {
        return null;
      }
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
    };

    if (activeTab === 'sql') {
      const explainDraft = buildExplainDraft();
      if (explainDraft) {
        return explainDraft;
      }
    }

    if (
      worker.status === 'success' &&
      worker.data &&
      worker.data.spans.length > 0
    ) {
      const allRulesEnabled = Object.values(worker.rules).every(Boolean);
      const enforced = allRulesEnabled
        ? null
        : redactTrace(worker.data.spans, DEFAULT_REDACTION_RULES);
      const safeSpans = enforced ? enforced.sanitized : worker.data.spans;
      const totalRedactedCount =
        worker.data.redactedCount + (enforced?.redactedCount ?? 0);

      return {
        kind: 'har',
        defaultTitle: worker.fileName ?? 'trace-snapshot.har',
        summaryStats: {
          totalDurationMs: harDurationMs,
          requestCount: safeSpans.length,
          flaggedCount: worker.data.findings.length,
          redactedCount: totalRedactedCount,
        },
        payload: { kind: 'har', spans: safeSpans },
        aiResult: harAi.diagnosis,
      };
    }

    return buildExplainDraft();
  }, [
    activeTab,
    harAi.diagnosis,
    harDurationMs,
    sql.analysis,
    sqlAi.diagnosis,
    worker.data,
    worker.fileName,
    worker.rules,
    worker.status,
  ]);

  return (
    <div className="min-h-screen bg-canvas text-zinc-100">
      <Topbar
        locale={locale}
        onToggleLocale={toggleLocale}
        mode={mode}
        onSelectMode={setMode}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        requestCount={worker.data?.spans.length ?? 0}
        hasSqlPlan={Boolean(sql.analysis)}
        canShare={Boolean(shareDraft)}
        onOpenShare={() => setShareOpen(true)}
        dict={dict}
      />

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        {mode === 'live' && (
          <LiveStreamView
            connectionStatus={live.connectionStatus}
            events={live.events}
            maxBuffer={live.maxBuffer}
            paused={live.paused}
            simulating={live.simulating}
            onTogglePause={() => live.setPaused((prev) => !prev)}
            onClear={() => void live.clear()}
            onSimulate={() => void live.simulate()}
            locale={locale}
            dict={dict}
          />
        )}

        {mode === 'public' && activeTab === 'import' && (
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

        {mode === 'public' && activeTab === 'waterfall' && (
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

        {mode === 'public' && activeTab === 'sql' && (
          <SqlTreeView
            analysis={sql.analysis}
            error={sql.error}
            loadingDialect={sql.loadingDialect}
            sampleError={sql.sampleError}
            onAnalyzeText={(rawText, sourceName) => {
              sqlAi.reset();
              sql.analyzeText(rawText, sourceName);
            }}
            onSelectFile={(file) => {
              sqlAi.reset();
              void sql.analyzeFile(file);
            }}
            onLoadSample={(dialect) => {
              sqlAi.reset();
              void sql.loadSample(dialect, dict.sqlTree.sampleLoadFailed);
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
                        dialect: detectExplainDialect(sql.analysis!.plan),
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
