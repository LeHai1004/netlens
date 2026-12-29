'use client';

import { useEffect, useState } from 'react';

import { DropzoneCard } from '@/components/import/DropzoneCard';
import { RedactionDiffTable } from '@/components/import/RedactionDiffTable';
import { type AnalyzerTab, Topbar } from '@/components/layout/Topbar';
import { SqlTreeView } from '@/components/sql-tree/SqlTreeView';
import { StatusBanner } from '@/components/ui/StatusBanner';
import { WaterfallView } from '@/components/waterfall/WaterfallView';
import { useAnalyzerWorker } from '@/hooks/useAnalyzerWorker';
import { useSqlExplain } from '@/hooks/useSqlExplain';
import type { RedactionRules } from '@/lib/core/types';
import { DICTIONARIES, LOCALE_STORAGE_KEY, type Locale } from '@/lib/i18n';

export default function HomePage() {
  const [locale, setLocale] = useState<Locale>('en');
  const [activeTab, setActiveTab] = useState<AnalyzerTab>('import');
  const [sampleLoading, setSampleLoading] = useState(false);
  const [sampleError, setSampleError] = useState<string | null>(null);

  const worker = useAnalyzerWorker();
  const sql = useSqlExplain();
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

  return (
    <div className="min-h-screen bg-canvas text-zinc-100">
      <Topbar
        locale={locale}
        onToggleLocale={handleToggleLocale}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        requestCount={worker.data?.spans.length ?? 0}
        hasSqlPlan={Boolean(sql.analysis)}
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
                void worker.analyzeFile(file);
              }}
              onLoadSample={() => void handleLoadSample()}
              onReset={() => {
                setSampleError(null);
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
            dict={dict}
          />
        )}

        {activeTab === 'sql' && (
          <SqlTreeView
            analysis={sql.analysis}
            error={sql.error}
            sampleLoading={sql.sampleLoading}
            sampleError={sql.sampleError}
            onAnalyzeText={sql.analyzeText}
            onLoadSample={() => void sql.loadSample(dict.sqlTree.sampleLoadFailed)}
            onClear={sql.clear}
            dict={dict}
          />
        )}
      </main>
    </div>
  );
}
