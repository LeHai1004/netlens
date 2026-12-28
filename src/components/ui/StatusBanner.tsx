import { CircleAlert, Loader2 } from 'lucide-react';

interface StatusBannerProps {
  variant: 'loading' | 'error';
  message: string;
  detail?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function StatusBanner({
  variant,
  message,
  detail,
  actionLabel,
  onAction,
}: StatusBannerProps) {
  const isError = variant === 'error';

  return (
    <div
      role={isError ? 'alert' : 'status'}
      className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
        isError
          ? 'border-red-500/30 bg-red-500/10 text-red-200'
          : 'border-blue-500/30 bg-blue-500/10 text-blue-200'
      }`}
    >
      <div className="flex items-start gap-2.5">
        {isError ? (
          <CircleAlert className="mt-0.5 size-4 shrink-0 text-red-400" />
        ) : (
          <Loader2 className="mt-0.5 size-4 shrink-0 animate-spin text-blue-400" />
        )}
        <div>
          <p className="font-medium">{message}</p>
          {detail && <p className="mt-0.5 text-xs opacity-80">{detail}</p>}
        </div>
      </div>

      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="rounded-lg border border-current/30 px-3 py-1 text-xs font-medium transition-colors hover:bg-white/10"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
