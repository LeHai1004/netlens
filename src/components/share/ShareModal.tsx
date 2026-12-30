'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  ExternalLink,
  KeyRound,
  Loader2,
  Share2,
  ShieldCheck,
  X,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { CopyButton } from '@/components/ui/CopyButton';
import { StatusBanner } from '@/components/ui/StatusBanner';
import type { PlanNode, TraceSpan } from '@/lib/core/types';
import type { Dictionary } from '@/lib/i18n';
import { saveDeleteToken } from '@/lib/snapshot-storage';
import type { AIDiagnosis } from '@/lib/validation';

export interface ShareSummaryStats {
  totalDurationMs: number;
  requestCount: number;
  flaggedCount: number;
  redactedCount: number;
}

export type SharePayload =
  | { kind: 'har'; spans: TraceSpan[] }
  | { kind: 'explain'; plan: PlanNode };

export interface ShareDraft {
  kind: 'har' | 'explain';
  defaultTitle: string;
  summaryStats: ShareSummaryStats;
  payload: SharePayload;
  aiResult: AIDiagnosis | null;
}

interface CreatedSnapshot {
  id: string;
  shareUrl: string;
  deleteToken: string;
  expiresAt: string;
  serverRedactedCount: number;
}

interface ShareModalProps {
  open: boolean;
  draft: ShareDraft | null;
  onClose: () => void;
  dict: Dictionary;
}

const TTL_OPTIONS = [7, 14, 30] as const;

export function ShareModal({ open, draft, onClose, dict }: ShareModalProps) {
  if (!open || !draft) {
    return null;
  }

  return (
    <ShareModalDialog
      key={`${draft.kind}:${draft.defaultTitle}:${Boolean(draft.aiResult)}`}
      draft={draft}
      onClose={onClose}
      dict={dict}
    />
  );
}

function ShareModalDialog({
  draft,
  onClose,
  dict,
}: {
  draft: ShareDraft;
  onClose: () => void;
  dict: Dictionary;
}) {
  const [title, setTitle] = useState(() => draft.defaultTitle.slice(0, 120));
  const [ttlDays, setTtlDays] = useState<number>(14);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [created, setCreated] = useState<CreatedSnapshot | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim() || draft.defaultTitle;
    setSubmitting(true);
    setErrorMessage(null);

    try {
      const res = await fetch('/api/snapshots', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: draft.kind,
          title: cleanTitle.slice(0, 120),
          summaryStats: draft.summaryStats,
          payload: draft.payload,
          aiResult: draft.aiResult,
          ttlDays,
        }),
      });

      const data = (await res.json().catch(() => null)) as
        | (CreatedSnapshot & { error?: { message?: string } })
        | null;

      if (!res.ok || !data?.id || !data.shareUrl || !data.deleteToken) {
        if (res.status === 503) {
          setErrorMessage(dict.share.errors.notConfigured);
        } else if (res.status === 413) {
          setErrorMessage(dict.share.errors.tooLarge);
        } else if (res.status === 429) {
          setErrorMessage(dict.share.errors.rateLimited);
        } else {
          setErrorMessage(dict.share.errors.generic);
        }
        return;
      }

      saveDeleteToken(data.id, data.deleteToken);
      setCreated(data);
    } catch {
      setErrorMessage(dict.share.errors.generic);
    } finally {
      setSubmitting(false);
    }
  };

  const fullShareUrl =
    created && typeof window !== 'undefined'
      ? `${window.location.origin}${created.shareUrl}`
      : created?.shareUrl ?? '';

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-2xl border border-line bg-panel p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-blue-500/30 bg-blue-500/10 text-blue-300">
              <Share2 className="size-4" />
            </span>
            <div>
              <h2
                id="share-modal-title"
                className="text-base font-semibold text-zinc-100"
              >
                {dict.share.modalTitle}
              </h2>
              <p className="mt-1 text-xs text-muted">
                {dict.share.modalSubtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={dict.share.close}
            className="rounded-lg p-1.5 text-zinc-400 transition-colors hover:bg-white/5 hover:text-zinc-100"
          >
            <X className="size-4" />
          </button>
        </div>

        {!created ? (
          <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4">
            <div className="flex flex-wrap gap-2">
              <Badge tone="blue">
                {draft.kind === 'har' ? 'HAR Waterfall' : 'SQL EXPLAIN'}
              </Badge>
              <Badge tone="emerald">
                {dict.snapshot.redactedBadge(draft.summaryStats.redactedCount)}
              </Badge>
              <Badge tone={draft.aiResult ? 'emerald' : 'neutral'}>
                {draft.aiResult ? dict.share.includesAi : dict.share.noAiYet}
              </Badge>
            </div>

            <div>
              <label
                htmlFor="snapshot-title-input"
                className="mb-1.5 block text-xs font-medium text-zinc-300"
              >
                {dict.share.titleLabel}
              </label>
              <input
                id="snapshot-title-input"
                type="text"
                maxLength={120}
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-lg border border-line bg-canvas px-3 py-2 text-xs text-zinc-100 outline-none focus:border-blue-500/60"
              />
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-medium text-zinc-300">
                {dict.share.ttlLabel}
              </span>
              <div className="flex gap-2">
                {TTL_OPTIONS.map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => setTtlDays(days)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                      ttlDays === days
                        ? 'border-blue-500/40 bg-blue-500/15 text-blue-200'
                        : 'border-line bg-canvas text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {dict.share.ttlOption(days)}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-start gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/[0.04] p-3 text-xs text-emerald-200">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-400" />
              <span>{dict.share.privacyNote}</span>
            </div>

            {errorMessage && (
              <StatusBanner variant="error" message={errorMessage} />
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-line bg-canvas px-3.5 py-2 text-xs font-medium text-zinc-300 hover:text-zinc-100"
              >
                {dict.share.close}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-lg border border-blue-500/35 bg-blue-600 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-500 disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Share2 className="size-3.5" />
                )}
                {submitting ? dict.share.creating : dict.share.createButton}
              </button>
            </div>
          </form>
        ) : (
          <div className="mt-5 space-y-4">
            <div className="flex items-center gap-2 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-2.5 text-xs font-medium text-emerald-200">
              <CheckCircle2 className="size-4 shrink-0 text-emerald-400" />
              <span>{dict.share.successHeading}</span>
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-medium text-zinc-300">
                {dict.share.shareUrlLabel}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <code className="min-w-0 flex-1 truncate rounded-lg border border-line bg-canvas px-3 py-2 font-mono text-xs text-blue-300">
                  {fullShareUrl}
                </code>
                <CopyButton
                  value={fullShareUrl}
                  label={dict.share.copyLink}
                  copiedLabel={dict.redaction.copied}
                  unavailableLabel={dict.redaction.copyUnavailable}
                />
              </div>
            </div>

            <div className="space-y-1.5 rounded-lg border border-amber-500/20 bg-amber-500/[0.04] p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-medium text-amber-200">
                <KeyRound className="size-3.5 text-amber-400" />
                {dict.share.deleteTokenLabel}
              </div>
              <p className="text-[11px] text-muted">
                {dict.share.deleteTokenSavedHint}
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <code className="min-w-0 flex-1 truncate rounded border border-line bg-canvas px-2.5 py-1.5 font-mono text-[11px] text-zinc-200">
                  {created.deleteToken}
                </code>
                <CopyButton
                  value={created.deleteToken}
                  label={dict.share.copyToken}
                  copiedLabel={dict.redaction.copied}
                  unavailableLabel={dict.redaction.copyUnavailable}
                />
              </div>
            </div>

            <p className="text-[11px] text-muted">
              {dict.share.serverRescanNote(created.serverRedactedCount)}
            </p>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-line bg-canvas px-3.5 py-2 text-xs font-medium text-zinc-300 hover:text-zinc-100"
              >
                {dict.share.close}
              </button>
              <Link
                href={created.shareUrl}
                onClick={onClose}
                className="inline-flex items-center gap-1.5 rounded-lg border border-blue-500/35 bg-blue-600 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-500"
              >
                {dict.share.openSnapshot}
                <ExternalLink className="size-3.5" />
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
