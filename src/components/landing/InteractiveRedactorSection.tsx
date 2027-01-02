'use client';

import { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  Lock,
  RotateCcw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';

import {
  DEFAULT_REDACTION_RULES,
  redactUnknown,
} from '@/lib/core/redactor';
import type { RedactionRules } from '@/lib/core/types';
import type { Locale } from '@/lib/i18n';
import { Reveal } from './Reveal';

interface Scenario {
  id: string;
  label: Record<Locale, string>;
  endpoint: string;
  fields: ReadonlyArray<{ key: string; label: string; raw: string }>;
}

const SCENARIOS: readonly Scenario[] = [
  {
    id: 'checkout',
    label: { en: 'Checkout Auth Leak', vi: 'Lộ token thanh toán' },
    endpoint: 'POST /api/v2/checkout',
    fields: [
      {
        key: 'authorization',
        label: 'headers.authorization',
        raw: 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOjQyLCJyb2xlIjoiYWRtaW4ifQ.demoSig9x',
      },
      {
        key: 'cookie',
        label: 'headers.cookie',
        raw: 'session_id=live_987654; csrf_token=c41f02a8d9',
      },
      {
        key: 'url',
        label: 'request.url',
        raw: '/api/v2/orders?page=1&token=tok_live_98a7bc&sort=desc',
      },
      {
        key: 'x-api-key',
        label: 'headers.x-api-key',
        raw: 'sk_test_demo_0000000000',
      },
      {
        key: 'customer_note',
        label: 'body.customer',
        raw: 'Contact nguyen.dev@company.vn or +84 912 345 678',
      },
    ],
  },
  {
    id: 'oauth',
    label: { en: 'OAuth Callback #Fragment', vi: 'OAuth Callback #Fragment' },
    endpoint: 'GET /auth/callback',
    fields: [
      {
        key: 'url',
        label: 'request.url',
        raw: '/auth/callback?code=oa_88219x#access_token=eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.xyz&state=ok',
      },
      {
        key: 'set-cookie',
        label: 'response.set-cookie',
        raw: 'refresh_sid=rf_001928374; HttpOnly; Secure',
      },
      {
        key: 'x-csrf-token',
        label: 'headers.x-csrf-token',
        raw: 'csrf_9a8f7c6b5d4e3a21',
      },
      {
        key: 'referer',
        label: 'headers.referer',
        raw: 'https://accounts.example.com/login?api_key=ghp_demoToken99887766',
      },
    ],
  },
  {
    id: 'support',
    label: { en: 'Customer PII Trace', vi: 'Dữ liệu khách hàng (PII)' },
    endpoint: 'GET /api/customers/export',
    fields: [
      {
        key: 'authorization',
        label: 'headers.authorization',
        raw: 'Bearer eyJhbGciOiJSUzI1NiJ9.eyJzY29wZSI6ImV4cG9ydCJ9.sigDemo88',
      },
      {
        key: 'email',
        label: 'response.owner_email',
        raw: 'billing.lead@enterprise.io',
      },
      {
        key: 'phone',
        label: 'response.hotline',
        raw: '0987.654.321 / +84-903-111-222',
      },
      {
        key: 'x-amz-security-token',
        label: 'headers.amz-security-token',
        raw: 'IQoJb3JpZ2luX2VjEP___wEaCXVzLWVhc3QtMQ==',
      },
    ],
  },
];

const RULE_META: ReadonlyArray<{
  key: keyof RedactionRules;
  label: Record<Locale, string>;
}> = [
  { key: 'jwtBearer', label: { en: 'JWT / Bearer', vi: 'JWT / Bearer' } },
  { key: 'cookies', label: { en: 'Cookies', vi: 'Cookie phiên' } },
  { key: 'apiKeys', label: { en: 'API / CSRF Keys', vi: 'API / CSRF Key' } },
  { key: 'emailsPhones', label: { en: 'Email & Phone', vi: 'Email & SĐT' } },
  { key: 'queryParams', label: { en: 'URL Query & #Hash', vi: 'Token URL & #Hash' } },
];

const DEFAULT_CUSTOM_INPUT =
  'GET /orders?token=tok_demo_991 | Bearer eyJhbGciOiJIUzI1NiJ9.eyJpZCI6MX0.sig | dev@netlens.io';

export function InteractiveRedactorSection({ locale }: { locale: Locale }) {
  const isVi = locale === 'vi';
  const [scenarioId, setScenarioId] = useState<string>(SCENARIOS[0].id);
  const [rules, setRules] = useState<RedactionRules>({ ...DEFAULT_REDACTION_RULES });
  const [showRaw, setShowRaw] = useState(false);
  const [customInput, setCustomInput] = useState(DEFAULT_CUSTOM_INPUT);
  const [copied, setCopied] = useState(false);

  const scenario =
    SCENARIOS.find((s) => s.id === scenarioId) ?? SCENARIOS[0];

  // Execute the REAL pure-TS NetLens redactor live in the browser (0 network requests)
  const { rows, totalScrubbed } = useMemo(() => {
    const computed = scenario.fields.map((field) => {
      const payload = { [field.key]: field.raw };
      const res = redactUnknown(payload, rules);
      const sanitizedObj = res.sanitized as Record<string, string>;
      const clean = sanitizedObj[field.key] ?? field.raw;
      const changed = clean !== field.raw;
      return { ...field, clean, changed };
    });
    const scrubbed = computed.filter((row) => row.changed).length;
    return { rows: computed, totalScrubbed: scrubbed };
  }, [scenario, rules]);

  const customResult = useMemo(() => {
    if (!customInput.trim()) {
      return { sanitized: '', redactedCount: 0 };
    }
    const res = redactUnknown(customInput, rules);
    return {
      sanitized: String(res.sanitized),
      redactedCount: res.redactedCount,
    };
  }, [customInput, rules]);

  const toggleRule = (key: keyof RedactionRules) => {
    setRules((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleCopySafe = async () => {
    const safeObject: Record<string, string> = {};
    for (const r of rows) {
      safeObject[r.label] = r.clean;
    }
    try {
      await navigator.clipboard.writeText(JSON.stringify(safeObject, null, 2));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore if clipboard permission denied
    }
  };

  return (
    <section
      id="sandbox"
      className="relative scroll-mt-24 border-t border-white/[0.07] py-24 sm:py-28"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <Reveal>
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div className="max-w-2xl space-y-4">
              <h2 className="text-balance text-3xl font-bold tracking-[-0.03em] text-white sm:text-4xl lg:text-5xl">
                {isVi
                  ? 'Bật tắt từng luật bảo mật. Hoặc tự gõ thử bí mật ngay tại đây.'
                  : 'Toggle real redaction rules. Or type your own fake secret live.'}
              </h2>
              <p className="text-pretty text-base leading-relaxed text-zinc-400 sm:text-lg">
                {isVi
                  ? 'Khung bên dưới đang chạy thẳng hàm redactUnknown() thật của NetLens trong trình duyệt bạn—mở F12 → Network để kiểm chứng 0 byte rời máy.'
                  : 'This sandbox executes NetLens’s real Pure TypeScript redactor right in your browser—open F12 → Network to verify 0 bytes leave your machine.'}
              </p>
            </div>

            <div className="inline-flex items-center gap-2.5 self-start rounded-full border border-emerald-400/25 bg-emerald-500/10 px-4 py-2 font-mono text-xs text-emerald-300 lg:self-auto">
              <ShieldCheck className="size-4 shrink-0" aria-hidden="true" />
              <span>
                {isVi
                  ? `Đang che ${totalScrubbed}/${rows.length} trường · 0 byte gửi đi`
                  : `Scrubbing ${totalScrubbed}/${rows.length} fields · 0 bytes sent`}
              </span>
            </div>
          </div>
        </Reveal>

        <Reveal delayMs={80} className="mt-10">
          <div className="overflow-hidden rounded-2xl border border-white/12 bg-[#0b0f19] shadow-[0_28px_80px_-24px_rgba(0,0,0,0.85)]">
            {/* Top Toolbar: Scenarios + Raw/Sanitized Toggle + Copy */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#0e1320] px-4 py-3.5 sm:px-6">
              <div
                role="tablist"
                aria-label={isVi ? 'Chọn kịch bản thử nghiệm' : 'Select test scenario'}
                className="flex flex-wrap items-center gap-1.5"
              >
                {SCENARIOS.map((item) => {
                  const active = item.id === scenario.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setScenarioId(item.id)}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                        active
                          ? 'bg-sky-500/20 text-sky-200 ring-1 ring-sky-400/45'
                          : 'text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-100'
                      }`}
                    >
                      {item.label[locale]}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                <div className="inline-flex rounded-full border border-white/10 bg-[#070a12] p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setShowRaw(true)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-medium transition-colors ${
                      showRaw
                        ? 'bg-rose-500/20 text-rose-200'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <Eye className="size-3.5" aria-hidden="true" />
                    <span>{isVi ? 'HAR gốc' : 'Raw HAR'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowRaw(false)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-medium transition-colors ${
                      !showRaw
                        ? 'bg-emerald-500/20 text-emerald-200'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <EyeOff className="size-3.5" aria-hidden="true" />
                    <span>{isVi ? 'Đã che sạch' : 'Sanitized'}</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleCopySafe}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:border-white/25 hover:bg-white/[0.08]"
                >
                  {copied ? (
                    <Check className="size-3.5 text-emerald-400" aria-hidden="true" />
                  ) : (
                    <Copy className="size-3.5" aria-hidden="true" />
                  )}
                  <span>{copied ? (isVi ? 'Đã chép' : 'Copied') : (isVi ? 'Chép JSON sạch' : 'Copy Safe')}</span>
                </button>
              </div>
            </div>

            {/* Interactive 5-Rule Checkboxes */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] bg-[#0a0d16] px-4 py-3 sm:px-6">
              <div className="flex flex-wrap items-center gap-2">
                {RULE_META.map((rule) => {
                  const enabled = rules[rule.key];
                  return (
                    <button
                      key={rule.key}
                      type="button"
                      aria-pressed={enabled}
                      onClick={() => toggleRule(rule.key)}
                      className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 font-mono text-xs transition-colors ${
                        enabled
                          ? 'border-emerald-400/35 bg-emerald-500/12 text-emerald-200'
                          : 'border-white/10 bg-white/[0.02] text-zinc-500 hover:border-white/20 hover:text-zinc-300'
                      }`}
                    >
                      <span
                        className={`size-2 rounded-full ${
                          enabled ? 'bg-emerald-400' : 'bg-zinc-600'
                        }`}
                      />
                      <span>{rule.label[locale]}</span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setRules({ ...DEFAULT_REDACTION_RULES })}
                className="inline-flex items-center gap-1.5 text-xs text-zinc-400 transition-colors hover:text-white"
              >
                <RotateCcw className="size-3.5" aria-hidden="true" />
                <span>{isVi ? 'Bật lại tất cả' : 'Reset all rules'}</span>
              </button>
            </div>

            {/* Live Diff Rows */}
            <div className="divide-y divide-white/[0.06] px-4 py-2 sm:px-6">
              {rows.map((row) => {
                const displayingSafe = !showRaw && row.changed;
                return (
                  <div
                    key={row.label}
                    className="grid grid-cols-1 items-center gap-2 py-3.5 md:grid-cols-[220px_minmax(0,1fr)_auto] md:gap-4"
                  >
                    <span className="font-mono text-xs text-zinc-400">
                      {row.label}
                    </span>
                    <code
                      className={`block truncate rounded-lg border px-3 py-2 font-mono text-xs transition-colors ${
                        displayingSafe
                          ? 'border-emerald-400/25 bg-emerald-500/[0.07] text-emerald-300'
                          : 'border-rose-400/25 bg-rose-500/[0.07] text-rose-300'
                      }`}
                    >
                      {showRaw ? row.raw : row.clean}
                    </code>
                    <span
                      className={`inline-flex w-fit items-center rounded-md px-2.5 py-1 font-mono text-[11px] font-medium ${
                        row.changed
                          ? 'bg-emerald-500/12 text-emerald-300'
                          : 'bg-amber-500/12 text-amber-300'
                      }`}
                    >
                      {row.changed
                        ? isVi
                          ? 'Đã che'
                          : 'Redacted'
                        : isVi
                          ? 'Đang tắt luật'
                          : 'Rule off'}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Live Type-Your-Own-Secret Tester */}
            <div className="border-t border-white/10 bg-[#080b13] px-4 py-5 sm:px-6">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5">
                <label
                  htmlFor="live-redact-input"
                  className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-200"
                >
                  <Sparkles className="size-3.5 text-sky-400" aria-hidden="true" />
                  <span>
                    {isVi
                      ? 'Tự gõ thử chuỗi có JWT, email, SĐT VN hoặc ?token=... để xem bộ lọc phản ứng tức thì:'
                      : 'Type or paste any fake JWT, email, phone, or ?token=... to test the live redactor:'}
                  </span>
                </label>
                <span className="font-mono text-[11px] text-zinc-400">
                  {isVi
                    ? `Phát hiện: ${customResult.redactedCount} mẫu nhạy cảm`
                    : `Detected: ${customResult.redactedCount} sensitive match(es)`}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                <input
                  id="live-redact-input"
                  type="text"
                  value={customInput}
                  onChange={(e) => setCustomInput(e.target.value)}
                  spellCheck={false}
                  placeholder={
                    isVi
                      ? 'Ví dụ: Bearer eyJhbG... hoặc email@domain.com'
                      : 'e.g. Bearer eyJhbG... or user@company.com'
                  }
                  className="w-full rounded-xl border border-white/12 bg-[#0d1220] px-3.5 py-2.5 font-mono text-xs text-zinc-100 placeholder:text-zinc-500"
                />

                <div className="flex items-center gap-2.5 rounded-xl border border-emerald-400/25 bg-emerald-500/[0.06] px-3.5 py-2.5 font-mono text-xs text-emerald-200">
                  <Lock className="size-3.5 shrink-0 text-emerald-400" aria-hidden="true" />
                  <span className="truncate">
                    {customResult.sanitized || (isVi ? '(Trống)' : '(Empty)')}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
