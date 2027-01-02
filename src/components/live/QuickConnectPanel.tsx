'use client';

import { useState } from 'react';
import { Braces, ChevronDown, Database, ShieldCheck } from 'lucide-react';

import { Badge } from '@/components/ui/Badge';
import { CopyButton } from '@/components/ui/CopyButton';
import type { Dictionary, Locale } from '@/lib/i18n';
import {
  MIDDLEWARE_SNIPPETS,
  type MiddlewareStackId,
} from '@/lib/middleware-snippets';

interface QuickConnectPanelProps {
  dict: Dictionary;
  locale: Locale;
}

export function QuickConnectPanel({ dict, locale }: QuickConnectPanelProps) {
  const [open, setOpen] = useState(false);
  const [activeId, setActiveId] = useState<MiddlewareStackId>('aspnet');

  const snippet =
    MIDDLEWARE_SNIPPETS.find((item) => item.id === activeId) ??
    MIDDLEWARE_SNIPPETS[0];

  return (
    <section className="overflow-hidden rounded-xl border border-line bg-panel">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-controls="quick-connect-panel"
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-white/[0.03]"
      >
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <Braces className="size-4 shrink-0 text-blue-300" />
          <span className="text-sm font-semibold text-zinc-100">
            {dict.live.quickConnect.title}
          </span>
          <span className="hidden text-xs text-muted sm:inline">
            • {dict.live.quickConnect.subtitle}
          </span>
        </div>
        <ChevronDown
          className={`size-4 shrink-0 text-muted transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          id="quick-connect-panel"
          className="space-y-3 border-t border-line p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              role="tablist"
              aria-label="Middleware stack"
              className="flex flex-wrap gap-1"
            >
              {MIDDLEWARE_SNIPPETS.map((item) => {
                const isActive = item.id === snippet.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveId(item.id)}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                      isActive
                        ? 'border-blue-500/35 bg-blue-500/15 text-blue-200'
                        : 'border-transparent bg-canvas text-muted hover:border-line hover:text-zinc-200'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            <CopyButton
              key={snippet.id}
              value={snippet.code}
              label={dict.live.quickConnect.copySnippet}
              copiedLabel={dict.redaction.copied}
              unavailableLabel={dict.redaction.copyUnavailable}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Badge tone="neutral">
              {dict.live.quickConnect.fileLabel}:{' '}
              <span className="font-mono text-zinc-100">{snippet.fileHint}</span>
            </Badge>
            <Badge tone="blue">
              {dict.live.quickConnect.envLabel}:{' '}
              <span className="font-mono">{snippet.envHint}</span>
            </Badge>
            <Badge tone="emerald">
              <Database className="size-3" />
              {dict.live.quickConnect.sqlLabel}: {snippet.sqlSupport}
            </Badge>
          </div>

          <p className="text-xs leading-relaxed text-zinc-300">
            {locale === 'vi' ? snippet.noteVi : snippet.noteEn}
          </p>

          <pre className="max-h-80 overflow-auto rounded-lg border border-line bg-canvas p-3.5 font-mono text-xs leading-relaxed text-blue-200">
            <code>{snippet.code}</code>
          </pre>

          <p className="flex items-center gap-1.5 text-[11px] text-emerald-300">
            <ShieldCheck className="size-3.5 shrink-0" />
            {dict.live.quickConnect.securityNote}
          </p>
        </div>
      )}
    </section>
  );
}
