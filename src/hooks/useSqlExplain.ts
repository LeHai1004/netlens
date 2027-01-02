'use client';

import { useCallback, useRef, useState } from 'react';

import type { SqlAnalysisState } from '@/components/sql-tree/SqlTreeView';
import { MAX_EXPLAIN_BYTES, parseExplain } from '@/lib/core/explain-parser';
import { runRules } from '@/lib/core/rules';
import type { ParseError, SqlExplainDialect } from '@/lib/core/types';

export const SQL_SAMPLE_FILES: Record<
  SqlExplainDialect,
  { path: string; fileName: string }
> = {
  postgresql: {
    path: '/samples/slow-query-explain.json',
    fileName: 'slow-query-explain.json',
  },
  sqlserver: {
    path: '/samples/sqlserver-slow-plan.sqlplan',
    fileName: 'sqlserver-slow-plan.sqlplan',
  },
  mysql: {
    path: '/samples/mysql-slow-explain.json',
    fileName: 'mysql-slow-explain.json',
  },
  sqlite: {
    path: '/samples/sqlite-slow-plan.json',
    fileName: 'sqlite-slow-plan.json',
  },
};

export function useSqlExplain() {
  const [analysis, setAnalysis] = useState<SqlAnalysisState | null>(null);
  const [error, setError] = useState<ParseError | null>(null);
  const [loadingDialect, setLoadingDialect] =
    useState<SqlExplainDialect | null>(null);
  const [sampleError, setSampleError] = useState<string | null>(null);

  const requestSeqRef = useRef(0);

  const applyParsedText = useCallback(
    (rawText: string, sourceName: string, reqSeq: number) => {
      if (requestSeqRef.current !== reqSeq) {
        return;
      }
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
    },
    []
  );

  const analyzeText = useCallback(
    (rawText: string, sourceName: string) => {
      requestSeqRef.current += 1;
      const reqSeq = requestSeqRef.current;
      setLoadingDialect(null);
      applyParsedText(rawText, sourceName, reqSeq);
    },
    [applyParsedText]
  );

  const analyzeFile = useCallback(
    async (file: File) => {
      requestSeqRef.current += 1;
      const reqSeq = requestSeqRef.current;
      setSampleError(null);
      setLoadingDialect(null);

      if (file.size > MAX_EXPLAIN_BYTES) {
        setAnalysis(null);
        setError({
          code: 'TOO_LARGE',
          message: `File "${file.name}" exceeds the 5 MB SQL plan limit.`,
        });
        return;
      }

      try {
        const rawText = await file.text();
        applyParsedText(rawText, file.name, reqSeq);
      } catch {
        if (requestSeqRef.current !== reqSeq) return;
        setAnalysis(null);
        setError({
          code: 'INVALID_SCHEMA',
          message: `Could not read file "${file.name}".`,
        });
      }
    },
    [applyParsedText]
  );

  const loadSample = useCallback(
    async (dialect: SqlExplainDialect, failureMessage: string) => {
      requestSeqRef.current += 1;
      const reqSeq = requestSeqRef.current;
      setSampleError(null);
      setError(null);
      setLoadingDialect(dialect);
      const target = SQL_SAMPLE_FILES[dialect];
      try {
        const res = await fetch(target.path);
        if (!res.ok) {
          throw new Error(`Failed to fetch ${target.fileName}`);
        }
        const rawText = await res.text();
        applyParsedText(rawText, target.fileName, reqSeq);
      } catch {
        if (requestSeqRef.current === reqSeq) {
          setSampleError(failureMessage);
        }
      } finally {
        if (requestSeqRef.current === reqSeq) {
          setLoadingDialect(null);
        }
      }
    },
    [applyParsedText]
  );

  const clear = useCallback(() => {
    requestSeqRef.current += 1;
    setAnalysis(null);
    setError(null);
    setSampleError(null);
    setLoadingDialect(null);
  }, []);

  return {
    analysis,
    error,
    sampleLoading: loadingDialect !== null,
    loadingDialect,
    sampleError,
    analyzeText,
    analyzeFile,
    loadSample,
    clear,
  };
}
