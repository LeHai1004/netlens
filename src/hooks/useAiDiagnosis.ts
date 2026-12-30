'use client';

import { useCallback, useRef, useState } from 'react';
import {
  estimateTokenCount,
  summarizeForAI,
  type SummarizeInput,
} from '@/lib/core/summarize';
import type { Dictionary, Locale } from '@/lib/i18n';
import type { AIDiagnosis } from '@/lib/validation';

export type AiStatus = 'idle' | 'loading' | 'success' | 'error';

export interface AiDiagnosisState {
  status: AiStatus;
  diagnosis: AIDiagnosis | null;
  errorMessage: string | null;
  tokenEstimate: number | null;
}

export function useAiDiagnosis() {
  const [state, setState] = useState<AiDiagnosisState>({
    status: 'idle',
    diagnosis: null,
    errorMessage: null,
    tokenEstimate: null,
  });
  const requestIdRef = useRef(0);

  const runDiagnosis = useCallback(
    async (input: SummarizeInput, locale: Locale, dict: Dictionary) => {
      const reqId = ++requestIdRef.current;
      const summary = summarizeForAI(input);
      const tokens = estimateTokenCount(summary);

      setState({
        status: 'loading',
        diagnosis: null,
        errorMessage: null,
        tokenEstimate: tokens,
      });

      try {
        const res = await fetch('/api/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ summary, locale }),
        });

        const payload = (await res.json().catch(() => null)) as {
          diagnosis?: AIDiagnosis;
          error?: { code?: string; message?: string };
        } | null;

        if (reqId !== requestIdRef.current) {
          return;
        }

        if (!res.ok || !payload?.diagnosis) {
          let message = dict.ai.errors.generic;
          if (res.status === 503) {
            message = dict.ai.errors.notConfigured;
          } else if (res.status === 429) {
            message = dict.ai.errors.rateLimited;
          } else if (res.status === 502) {
            message = dict.ai.errors.providerFailed;
          }
          setState({
            status: 'error',
            diagnosis: null,
            errorMessage: message,
            tokenEstimate: tokens,
          });
          return;
        }

        setState({
          status: 'success',
          diagnosis: payload.diagnosis,
          errorMessage: null,
          tokenEstimate: tokens,
        });
      } catch {
        if (reqId !== requestIdRef.current) {
          return;
        }
        setState({
          status: 'error',
          diagnosis: null,
          errorMessage: dict.ai.errors.generic,
          tokenEstimate: tokens,
        });
      }
    },
    []
  );

  const reset = useCallback(() => {
    requestIdRef.current += 1;
    setState({
      status: 'idle',
      diagnosis: null,
      errorMessage: null,
      tokenEstimate: null,
    });
  }, []);

  return {
    ...state,
    runDiagnosis,
    reset,
  };
}
