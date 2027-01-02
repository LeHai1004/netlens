'use client';

import { useState } from 'react';
import { KeyRound, Loader2, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { StatusBanner } from '@/components/ui/StatusBanner';
import type { Dictionary } from '@/lib/i18n';
import { removeDeleteToken } from '@/lib/snapshot-storage';

interface SnapshotDeleteCardProps {
  snapshotId: string;
  savedToken: string | null;
  onDeleted: () => void;
  dict: Dictionary;
}

export function SnapshotDeleteCard({
  snapshotId,
  savedToken,
  onDeleted,
  dict,
}: SnapshotDeleteCardProps) {
  const [confirming, setConfirming] = useState(false);
  const [showManual, setShowManual] = useState(false);
  const [manualToken, setManualToken] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const executeDelete = async (token: string) => {
    const cleanToken = token.trim();
    if (!cleanToken) {
      setErrorMessage(dict.snapshot.deleteForbidden);
      return;
    }

    setDeleting(true);
    setErrorMessage(null);

    try {
      const res = await fetch(
        `/api/snapshots/${encodeURIComponent(snapshotId)}`,
        {
          method: 'DELETE',
          headers: { 'x-delete-token': cleanToken },
        }
      );

      if (res.status === 403) {
        setErrorMessage(dict.snapshot.deleteForbidden);
        return;
      }

      if (!res.ok) {
        setErrorMessage(dict.snapshot.deleteError);
        return;
      }

      removeDeleteToken(snapshotId);
      onDeleted();
    } catch {
      setErrorMessage(dict.snapshot.deleteError);
    } finally {
      setDeleting(false);
      setConfirming(false);
    }
  };

  if (!savedToken) {
    return (
      <footer className="pt-2">
        <div className="flex flex-wrap items-center justify-end gap-2 text-[11px] text-muted">
          <span>{dict.snapshot.guestDeleteHint}</span>
          <button
            type="button"
            onClick={() => {
              setErrorMessage(null);
              setShowManual((prev) => !prev);
            }}
            className="text-zinc-400 underline decoration-zinc-600 underline-offset-4 transition-colors hover:text-zinc-200"
          >
            {dict.snapshot.manualTokenToggle}
          </button>
        </div>

        {showManual && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void executeDelete(manualToken);
            }}
            className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-line bg-panel p-3"
          >
            <KeyRound className="size-4 shrink-0 text-zinc-400" />
            <input
              type="password"
              value={manualToken}
              onChange={(e) => setManualToken(e.target.value)}
              placeholder={dict.snapshot.manualTokenPlaceholder}
              className="min-w-56 flex-1 rounded-lg border border-line bg-canvas px-3 py-1.5 font-mono text-xs text-zinc-100 outline-none placeholder:text-zinc-500 focus:border-red-500/60"
            />
            <button
              type="submit"
              disabled={deleting}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/40 bg-red-600 px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-red-500 disabled:opacity-60"
            >
              {deleting ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Trash2 className="size-3.5" />
              )}
              {deleting ? dict.snapshot.deleting : dict.snapshot.deleteButton}
            </button>
          </form>
        )}

        {errorMessage && (
          <div className="mt-3">
            <StatusBanner variant="error" message={errorMessage} />
          </div>
        )}
      </footer>
    );
  }

  return (
    <section className="rounded-xl border border-line bg-panel p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <KeyRound className="size-4 text-zinc-400" />
          <span className="text-xs font-semibold text-zinc-200">
            {dict.snapshot.deleteHeading}
          </span>
          <Badge tone="emerald">{dict.snapshot.ownerKeyFound}</Badge>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!confirming ? (
            <button
              type="button"
              onClick={() => {
                setErrorMessage(null);
                setConfirming(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/35 bg-red-500/10 px-3 py-1.5 text-xs font-medium text-red-200 transition-colors hover:bg-red-500/20"
            >
              <Trash2 className="size-3.5" />
              {dict.snapshot.deleteButton}
            </button>
          ) : (
            <>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void executeDelete(savedToken)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/50 bg-red-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-red-500 disabled:opacity-60"
              >
                {deleting ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Trash2 className="size-3.5" />
                )}
                {deleting
                  ? dict.snapshot.deleting
                  : dict.snapshot.confirmDelete}
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirming(false)}
                className="rounded-lg border border-line bg-canvas px-3 py-1.5 text-xs font-medium text-zinc-300 hover:text-zinc-100"
              >
                {dict.snapshot.cancel}
              </button>
            </>
          )}
        </div>
      </div>

      {errorMessage && (
        <div className="mt-3">
          <StatusBanner variant="error" message={errorMessage} />
        </div>
      )}
    </section>
  );
}
