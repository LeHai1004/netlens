'use client';

import { useCallback, useState } from 'react';

import type { SqlAnalysisState } from '@/components/sql-tree/SqlTreeView';
import { parseExplain } from '@/lib/core/explain-parser';
import { runRules } from '@/lib/core/rules';
import type { ParseError } from '@/lib/core/types';

export function useSqlExplain() {
  const [analysis, setAnalysis] = useState<SqlAnalysisState | null>(null);
  const [error, setError] = useState<ParseError | null>(null);
  const [sampleLoading, setSampleLoading] = useState(false);
  const [sampleError, setSampleError] = useState<string | null>(null);

  const analyzeText = useCallback((rawText: string, sourceName: string) => {
    setSampleError(null);
    const parsed = parseExplain(rawText);
    if (!parsed.ok) {
      setAnalysis(null);
      setError(parsed.error);
      return;
    }

    const findings = runRules([], parsed.data);
    setError(null);
    setAnalysis({
      plan: parsed.data,
      findings,
      sourceName,
    });
  }, []);

  const loadSample = useCallback(
    async (failureMessage: string) => {
      setSampleError(null);
      setError(null);
      setSampleLoading(true);
      try {
        const res = await fetch('/samples/slow-query-explain.json');
        if (!res.ok) {
          throw new Error('Failed to fetch SQL sample');
        }
        const rawText = await res.text();
        analyzeText(rawText, 'slow-query-explain.json');
      } catch {
        setSampleError(failureMessage);
      } finally {
        setSampleLoading(false);
      }
    },
    [analyzeText]
  );

  const clear = useCallback(() => {
    setAnalysis(null);
    setError(null);
    setSampleError(null);
  }, []);

  return {
    analysis,
    error,
    sampleLoading,
    sampleError,
    analyzeText,
    loadSample,
    clear,
  };
}
