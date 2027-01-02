'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { MAX_HAR_BYTES } from '@/lib/core/har-parser';
import { DEFAULT_REDACTION_RULES } from '@/lib/core/redactor';
import type { ParseError, RedactionRules } from '@/lib/core/types';
import type {
  WorkerAnalysisData,
  WorkerRequest,
  WorkerResponse,
} from '@/workers/analyze.worker';

export type AnalyzerStatus = 'idle' | 'loading' | 'success' | 'error';

export interface UseAnalyzerWorkerResult {
  status: AnalyzerStatus;
  data: WorkerAnalysisData | null;
  error: ParseError | null;
  fileName: string | null;
  rules: RedactionRules;
  analyzeFile: (file: File, nextRules?: RedactionRules) => Promise<void>;
  analyzeText: (
    rawText: string,
    sourceName: string,
    nextRules?: RedactionRules
  ) => void;
  reRedact: (nextRules: RedactionRules) => void;
  reset: () => void;
}

export function useAnalyzerWorker(): UseAnalyzerWorkerResult {
  const workerRef = useRef<Worker | null>(null);
  const requestIdRef = useRef(0);

  const [status, setStatus] = useState<AnalyzerStatus>('idle');
  const [data, setData] = useState<WorkerAnalysisData | null>(null);
  const [error, setError] = useState<ParseError | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [rules, setRules] = useState<RedactionRules>({
    ...DEFAULT_REDACTION_RULES,
  });

  useEffect(() => {
    const worker = new Worker(
      new URL('../workers/analyze.worker.ts', import.meta.url),
      { type: 'module' }
    );
    workerRef.current = worker;

    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const response = event.data;
      if (response.requestId !== requestIdRef.current) {
        return;
      }

      if (response.type === 'ANALYZE_SUCCESS') {
        setData(response.data);
        setError(null);
        setStatus('success');
        return;
      }

      if (response.type === 'ANALYZE_ERROR') {
        setData(null);
        setError(response.error);
        setStatus('error');
        return;
      }

      if (response.type === 'RESET_DONE') {
        setData(null);
        setError(null);
        setFileName(null);
        setStatus('idle');
      }
    };

    worker.onerror = () => {
      setError({
        code: 'INVALID_JSON',
        message: 'Background analysis worker encountered an unexpected error.',
      });
      setStatus('error');
    };

    return () => {
      worker.terminate();
      workerRef.current = null;
    };
  }, []);

  const postToWorker = useCallback((payload: WorkerRequest) => {
    if (!workerRef.current) {
      setError({
        code: 'EMPTY_INPUT',
        message: 'Analysis worker is not ready yet.',
      });
      setStatus('error');
      return;
    }
    workerRef.current.postMessage(payload);
  }, []);

  const dispatchAnalyzeText = useCallback(
    (
      rawText: string,
      sourceName: string,
      requestId: number,
      nextRules?: RedactionRules
    ) => {
      const activeRules = nextRules ?? rules;
      if (nextRules) {
        setRules(nextRules);
      }

      setFileName(sourceName);
      setError(null);
      setStatus('loading');

      postToWorker({
        type: 'ANALYZE_HAR',
        requestId,
        rawText,
        rules: activeRules,
      });
    },
    [postToWorker, rules]
  );

  const analyzeText = useCallback(
    (rawText: string, sourceName: string, nextRules?: RedactionRules) => {
      requestIdRef.current += 1;
      dispatchAnalyzeText(rawText, sourceName, requestIdRef.current, nextRules);
    },
    [dispatchAnalyzeText]
  );

  const analyzeFile = useCallback(
    async (file: File, nextRules?: RedactionRules) => {
      requestIdRef.current += 1;
      const reqSeq = requestIdRef.current;

      if (file.size > MAX_HAR_BYTES) {
        setFileName(file.name);
        setData(null);
        setError({
          code: 'TOO_LARGE',
          message: `File "${file.name}" exceeds the 30 MB browser limit.`,
        });
        setStatus('error');
        return;
      }

      setFileName(file.name);
      setError(null);
      setStatus('loading');

      try {
        const rawText = await file.text();
        if (requestIdRef.current !== reqSeq) {
          return;
        }
        dispatchAnalyzeText(rawText, file.name, reqSeq, nextRules);
      } catch {
        if (requestIdRef.current !== reqSeq) {
          return;
        }
        setData(null);
        setError({
          code: 'INVALID_JSON',
          message: `Could not read file "${file.name}".`,
        });
        setStatus('error');
      }
    },
    [dispatchAnalyzeText]
  );

  const reRedact = useCallback(
    (nextRules: RedactionRules) => {
      setRules(nextRules);
      if (status !== 'success') {
        return;
      }

      requestIdRef.current += 1;
      postToWorker({
        type: 'RE_REDACT',
        requestId: requestIdRef.current,
        rules: nextRules,
      });
    },
    [postToWorker, status]
  );

  const reset = useCallback(() => {
    requestIdRef.current += 1;
    setData(null);
    setError(null);
    setFileName(null);
    setStatus('idle');
    postToWorker({
      type: 'RESET',
      requestId: requestIdRef.current,
    });
  }, [postToWorker]);

  return {
    status,
    data,
    error,
    fileName,
    rules,
    analyzeFile,
    analyzeText,
    reRedact,
    reset,
  };
}
