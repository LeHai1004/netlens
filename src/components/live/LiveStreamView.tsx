'use client';

import { useMemo, useState } from 'react';
import {
  Download,
  Pause,
  Play,
  Plus,
  Radio,
  Search,
  ShieldCheck,
  Terminal,
  Trash2,
} from 'lucide-react';

import { Badge } from '@/components/ui/Badge';
import { CopyButton } from '@/components/ui/CopyButton';
import { SpanInspector } from '@/components/waterfall/SpanInspector';
import { formatDuration } from '@/components/waterfall/helpers';
import type { LiveConnectionStatus } from '@/hooks/useLiveStream';
import type { Dictionary, Locale } from '@/lib/i18n';
import {
  COLLECTOR_BASE_URL,
  COLLECTOR_CJS_DOWNLOAD_URL,
  COLLECTOR_EXE_DOWNLOAD_URL,
  type LiveStreamEvent,
  formatEventTime,
  toEnrichedSpan,
} from '@/lib/live-stream';

import { QuickConnectPanel } from './QuickConnectPanel';

type LiveFilter = 'all' | 'issues' | 'n_plus_one';

interface LiveStreamViewProps {
  connectionStatus: LiveConnectionStatus;
  events: LiveStreamEvent[];
  maxBuffer: number;
  paused: boolean;
  simulating: boolean;
  onTogglePause: () => void;
  onClear: () => void;
  onSimulate: () => void;
  locale: Locale;
  dict: Dictionary;
}

function getPrimaryIssueBadge(
  event: LiveStreamEvent,
  dict: Dictionary
): { label: string; tone: 'red' | 'amber' | 'emerald' } {
  const nPlusOneFinding = event.findings.find(
    (f) => f.ruleId === 'N_PLUS_ONE_SQL'
  );
  if (nPlusOneFinding || event.hasNPlusOne) {
    const isCritical = nPlusOneFinding
      ? nPlusOneFinding.severity === 'critical'
      : true;
    return {
      label: dict.live.issueLabels.nPlusOne(event.sqlCount),
      tone: isCritical ? 'red' : 'amber',
    };
  }
  if (event.span.status >= 500) {
    return { label: dict.live.issueLabels.serverError, tone: 'red' };
  }
  if (event.findings.some((f) => f.ruleId === 'DUPLICATE_CALL')) {
    return { label: dict.live.issueLabels.duplicate, tone: 'amber' };
  }
  if (event.findings.some((f) => f.ruleId === 'HEAVY_PAYLOAD')) {
    return { label: dict.live.issueLabels.heavy, tone: 'amber' };
  }
  if (event.findings.some((f) => f.ruleId === 'SLOW_SERVER')) {
    return { label: dict.live.issueLabels.slow, tone: 'amber' };
  }
  if (event.span.status >= 400) {
    return { label: dict.live.issueLabels.clientError, tone: 'amber' };
  }
  return { label: dict.live.issueLabels.ok, tone: 'emerald' };
}

export function LiveStreamView({
  connectionStatus,
  events,
  maxBuffer,
  paused,
  simulating,
  onTogglePause,
  onClear,
  onSimulate,
  locale,
  dict,
}: LiveStreamViewProps) {
  const [filter, setFilter] = useState<LiveFilter>('all');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events.filter((ev) => {
      if (q && !`${ev.span.method} ${ev.span.route}`.toLowerCase().includes(q)) {
        return false;
      }
      if (filter === 'n_plus_one') {
        return ev.hasNPlusOne;
      }
      if (filter === 'issues') {
        return ev.findings.length > 0 || ev.span.status >= 400;
      }
      return true;
    });
  }, [events, filter, search]);

  const selectedEvent = useMemo(
    () => events.find((ev) => ev.id === selectedId) ?? null,
    [events, selectedId]
  );

  const selectedEnriched = useMemo(
    () => (selectedEvent ? toEnrichedSpan(selectedEvent) : null),
    [selectedEvent]
  );

  const statusTone =
    connectionStatus === 'connected'
      ? 'emerald'
      : connectionStatus === 'paused'
        ? 'amber'
        : 'blue';

  const statusText =
    connectionStatus === 'connected'
      ? dict.live.status.connected
      : connectionStatus === 'paused'
        ? dict.live.status.paused
        : connectionStatus === 'hosted-demo'
          ? dict.live.status.hostedDemo
          : dict.live.status.disconnected;

  const showSetupBanner =
    connectionStatus === 'hosted-demo' || connectionStatus === 'disconnected';
  const localRunCommands = 'npm.cmd run collector\nnpm.cmd run dev';

  return (
    <div className="space-y-5">
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-panel p-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="flex items-center gap-2 text-base font-semibold text-zinc-100">
              <Radio className="size-4 text-emerald-400" />
              {dict.live.heading}
            </h1>
            <Badge tone={statusTone}>
              <span
                className={`size-1.5 rounded-full ${
                  connectionStatus === 'connected'
                    ? 'bg-emerald-400'
                    : connectionStatus === 'paused'
                      ? 'bg-amber-400'
                      : 'bg-blue-400'
                }`}
              />
              {statusText}
            </Badge>
          </div>
          <p className="text-xs text-muted">{dict.live.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onTogglePause}
            aria-pressed={paused}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-canvas px-3 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:border-zinc-600 hover:bg-zinc-800"
          >
            {paused ? (
              <Play className="size-3.5 text-emerald-400" />
            ) : (
              <Pause className="size-3.5 text-amber-300" />
            )}
            {paused ? dict.live.actions.resume : dict.live.actions.pause}
          </button>

          <button
            type="button"
            onClick={() => {
              setSelectedId(null);
              onClear();
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-canvas px-3 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:border-zinc-600 hover:bg-zinc-800"
          >
            <Trash2 className="size-3.5 text-zinc-400" />
            {dict.live.actions.clear}
          </button>

          <button
            type="button"
            disabled={paused || simulating}
            onClick={onSimulate}
            className="inline-flex items-center gap-1.5 rounded-lg border border-blue-500/35 bg-blue-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Plus className="size-3.5" />
            {simulating
              ? dict.live.actions.simulating
              : dict.live.actions.simulate}
          </button>
        </div>
      </section>

      {showSetupBanner && (
        <section className="rounded-xl border border-blue-500/25 bg-blue-500/[0.06] p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="max-w-3xl space-y-1.5">
              <p className="flex items-center gap-2 text-sm font-semibold text-blue-200">
                <Terminal className="size-4 text-blue-300" />
                {connectionStatus === 'hosted-demo'
                  ? dict.live.hostedBannerTitle
                  : dict.live.offlineBannerTitle}
              </p>
              <p className="text-xs leading-relaxed text-zinc-300">
                {connectionStatus === 'hosted-demo'
                  ? dict.live.hostedBannerBody
                  : dict.live.offlineBannerBody}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <a
                href={COLLECTOR_EXE_DOWNLOAD_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-zinc-950 transition-colors hover:bg-emerald-400"
              >
                <Download className="size-3.5" aria-hidden="true" />
                <span>{dict.live.downloadExe}</span>
              </a>
              <a
                href={COLLECTOR_CJS_DOWNLOAD_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-canvas px-3 py-2 text-xs font-medium text-zinc-200 transition-colors hover:border-zinc-500 hover:text-white"
              >
                <Download className="size-3.5 text-sky-400" aria-hidden="true" />
                <span>{dict.live.downloadCjs}</span>
              </a>
              {connectionStatus === 'disconnected' && (
                <CopyButton
                  value={localRunCommands}
                  label={dict.live.copyCmd}
                  copiedLabel={dict.redaction.copied}
                  unavailableLabel={dict.redaction.copyUnavailable}
                />
              )}
            </div>
          </div>

          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <div className="rounded-lg border border-line bg-canvas px-3 py-2 font-mono text-xs text-zinc-200">
              <span className="mr-2 text-muted"># Windows (0 clone, 0 Node):</span>
              <code className="text-emerald-300">netlens-collector-win-x64.exe</code>
            </div>
            <div className="rounded-lg border border-line bg-canvas px-3 py-2 font-mono text-xs text-zinc-200">
              <span className="mr-2 text-muted"># macOS / Linux (1 file):</span>
              <code className="text-blue-300">node netlens-collector.cjs</code>
            </div>
          </div>

          <p className="mt-2.5 flex flex-wrap items-center gap-2 font-mono text-[11px] text-muted">
            <span>{dict.live.endpointLabel}:</span>
            <code className="rounded border border-line bg-canvas px-2 py-0.5 text-blue-200">
              POST {COLLECTOR_BASE_URL}/api/ingest
            </code>
          </p>
        </section>
      )}

      <QuickConnectPanel dict={dict} locale={locale} />

      <div
        className={`grid items-start gap-4 ${
          selectedEnriched
            ? 'xl:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]'
            : ''
        }`}
      >
        <section className="min-w-0 overflow-hidden rounded-xl border border-line bg-panel">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-sm font-semibold text-zinc-100">
                {dict.live.tableTitle}
              </h2>
              {connectionStatus !== 'connected' && events.length > 0 && (
                <Badge tone="amber">
                  {locale === 'vi' ? 'Dữ liệu mẫu (Demo)' : 'Demo Data'}
                </Badge>
              )}
              <Badge tone="neutral">
                {dict.live.eventsCount(events.length, maxBuffer)}
              </Badge>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 rounded-lg border border-line bg-canvas p-0.5">
                {(
                  [
                    ['all', dict.live.filters.all],
                    ['issues', dict.live.filters.issues],
                    ['n_plus_one', dict.live.filters.nPlusOne],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={filter === key}
                    onClick={() => setFilter(key)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                      filter === key
                        ? 'bg-blue-500/20 text-blue-200'
                        : 'text-muted hover:text-zinc-200'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <label className="flex items-center gap-1.5 rounded-lg border border-line bg-canvas px-2.5 py-1 text-xs text-muted">
                <Search className="size-3.5" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={dict.live.searchPlaceholder}
                  aria-label={dict.live.searchPlaceholder}
                  className="w-36 bg-transparent text-zinc-100 placeholder:text-muted focus:outline-none"
                />
              </label>
            </div>
          </div>

          {events.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <Radio className="mx-auto mb-3 size-6 text-blue-300" />
              <p className="text-sm font-semibold text-zinc-100">
                {dict.live.emptyTitle}
              </p>
              <p className="mt-1 text-xs text-muted">
                {paused ? dict.live.emptyPausedBody : dict.live.emptyBody}
              </p>
            </div>
          ) : filteredEvents.length === 0 ? (
            <p className="px-6 py-10 text-center text-xs text-muted">
              {dict.live.noMatches}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-xs">
                <thead className="border-b border-line bg-canvas text-muted">
                  <tr>
                    <th className="px-3.5 py-2.5 font-medium">
                      {dict.live.columns.time}
                    </th>
                    <th className="px-3.5 py-2.5 font-medium">
                      {dict.live.columns.method}
                    </th>
                    <th className="px-3.5 py-2.5 font-medium">
                      {dict.live.columns.route}
                    </th>
                    <th className="px-3.5 py-2.5 font-medium">
                      {dict.live.columns.duration}
                    </th>
                    <th className="px-3.5 py-2.5 font-medium">
                      {dict.live.columns.sql}
                    </th>
                    <th className="px-3.5 py-2.5 font-medium">
                      {dict.live.columns.issue}
                    </th>
                    <th className="px-3.5 py-2.5 text-right font-medium">
                      {dict.live.columns.status}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {filteredEvents.map((ev) => {
                    const issue = getPrimaryIssueBadge(ev, dict);
                    const isSelected = ev.id === selectedEvent?.id;
                    return (
                      <tr
                        key={ev.id}
                        onClick={() => setSelectedId(ev.id)}
                        className={`cursor-pointer font-mono transition-colors ${
                          isSelected
                            ? 'bg-blue-500/15'
                            : 'hover:bg-white/[0.035]'
                        }`}
                      >
                        <td className="whitespace-nowrap px-3.5 py-3 text-muted">
                          {formatEventTime(ev.receivedAt)}
                        </td>
                        <td className="whitespace-nowrap px-3.5 py-3 font-semibold text-blue-300">
                          {ev.span.method}
                        </td>
                        <td className="max-w-[300px] px-3.5 py-3">
                          <div className="truncate text-zinc-100" title={ev.span.route}>
                            {ev.span.route}
                          </div>
                          {ev.redactedCount > 0 && (
                            <span className="mt-0.5 inline-flex items-center gap-1 font-sans text-[10px] text-emerald-300">
                              <ShieldCheck className="size-3" />
                              {dict.live.redactedHint(ev.redactedCount)}
                            </span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-3.5 py-3 text-zinc-200">
                          {formatDuration(ev.span.durationMs)}
                        </td>
                        <td
                          className={`whitespace-nowrap px-3.5 py-3 ${
                            ev.hasNPlusOne
                              ? issue.tone === 'amber'
                                ? 'font-semibold text-amber-300'
                                : 'font-semibold text-red-300'
                              : 'text-zinc-300'
                          }`}
                        >
                          {ev.sqlCount}
                        </td>
                        <td className="whitespace-nowrap px-3.5 py-3 font-sans">
                          <Badge tone={issue.tone}>{issue.label}</Badge>
                        </td>
                        <td
                          className={`whitespace-nowrap px-3.5 py-3 text-right font-semibold ${
                            ev.span.status >= 500
                              ? 'text-red-300'
                              : ev.span.status >= 400
                                ? 'text-amber-300'
                                : 'text-emerald-300'
                          }`}
                        >
                          {ev.span.status}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {selectedEnriched && (
          <SpanInspector
            key={selectedEnriched.span.id}
            selected={selectedEnriched}
            dict={dict}
            onClose={() => setSelectedId(null)}
          />
        )}
      </div>
    </div>
  );
}
