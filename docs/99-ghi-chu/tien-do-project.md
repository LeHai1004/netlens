# Tiến độ dự án NetLens (Lộ trình 4 Phase — 20 bước)

> Ghi chú: Bảng này bám sát lộ trình NetLens 4 Phase trong `docs/references/NetLens_Tai_Lieu_Thiet_Ke_Va_Lo_Trinh.docx`. Nếu muốn thay bằng mẫu gốc "Code Web Không Khó" thì có thể chỉnh sửa lại sau.

Ký hiệu: `⬜` chưa làm | `🔄` đang làm | `✅` xong

| Bước | Phase / Đợt | Hạng mục công việc | Trạng thái | Ghi chú |
| :---: | :--- | :--- | :---: | :--- |
| 1 | Phase 1 (Tuần 1–2) | Khởi tạo Git (`main`/`develop`) & app Next.js App Router + TS strict + Tailwind + Lucide + Zod + Vitest | ✅ | Git `main`/`develop` có sẵn; Next.js 16.5.3 + Tailwind 4 + Lucide + Zod + Vitest pass (`tsc`, `test`, `build`) |
| 2 | Phase 1 (Tuần 1–2) | Tạo `src/lib/core/types.ts` và 2 file dữ liệu mẫu (`slow-ecommerce.har`, `slow-query-explain.json`) | ✅ | `types.ts` pure TS (0 import), `tsc --noEmit` exit 0; Node check JSON: HAR `entries=7`, EXPLAIN `isArray=true, hasPlan=true` |
| 3 | Phase 1 (Tuần 1–2) | Viết `har-parser.ts` + unit test `tests/har-parser.test.ts` | ✅ | Pure TS (`TextEncoder` 30 MB, giữ query param cho Bước 4); `tsc --noEmit` exit 0, `vitest run` 8/8 tests pass |
| 4 | Phase 1 (Tuần 1–2) | Viết `redactor.ts` (5 rule che bí mật, diff Before/After, đếm động) + `tests/redactor.test.ts` | ✅ | Pure TS (`redactTrace` + `redactUnknown` đệ quy); `tsc --noEmit` exit 0, `vitest run` 9/9 tests pass (sample HAR 11 field động) |
| 5 | Phase 1 (Tuần 1–2) | Viết `rules.ts` (Luật 1–3: N+1, Duplicate, Heavy Payload/Slow Server) + `tests/rules.test.ts` | ✅ | Pure TS (`RULES_CONFIG`, `normalizeSqlTemplate`, `runRules`); `tsc --noEmit` exit 0, `vitest run` 7/7 tests pass (sample HAR bắt đủ 3 lỗi) |
| 6 | Phase 1 (Tuần 1–2) | Dựng Web Worker `src/workers/analyze.worker.ts` (parse -> redact -> rules ngoài main thread) | ✅ | Hỗ trợ `ANALYZE_HAR` + `RE_REDACT` (cache `lastParsedSpans`), hook `useAnalyzerWorker.ts`, 4 tests pass; `tsc`, `vitest` (29/29) và `next build` exit 0 |
| 7 | Phase 1 (Tuần 1–2) | Dựng layout chính & Tab 1 Import / Privacy Redaction Proof (Before vs After) theo tham khảo `figma-ui/` | ✅ | Hoàn tất Phase 1: `public/samples/slow-ecommerce.har`, `src/lib/i18n.ts` (`EN/VI`), `components/ui/*`, `Topbar`, `DropzoneCard`, `RedactionDiffTable`, `page.tsx`; `tsc`, `vitest` (29/29) và `next build` exit 0 |
| 8 | Phase 2 (Tuần 3) | Dựng Tab 2: 4 KPI card, bộ lọc, Waterfall tương tác & Span Inspector | ✅ | Nhánh `feat/step-08-waterfall`: `components/waterfall/{helpers,KpiCards,WaterfallList,SpanInspector,WaterfallView}`, mở khóa Tab 2 trên `Topbar`, hỗ trợ `EN/VI`; `tsc`, `vitest` (29/29), `next build` exit 0 |
| 9 | Phase 2 (Tuần 3) | Viết `explain-parser.ts` (đệ quy cây `PlanNode`) + Luật 4 (`SEQ_SCAN_HEAVY`, `ROW_EST_MISMATCH`) + unit test | ✅ | Nhánh `feat/step-09-explain-parser`: hỗ trợ mảng & object `{ Plan }`, chống chia 0 (`estRows/actualRows = 0`), sample bắt đúng `SEQ_SCAN_HEAVY` + 2 `ROW_EST_MISMATCH`; `tsc`, `vitest` (36/36) exit 0 |
| 10 | Phase 2 (Tuần 3) | Dựng Tab 3 SQL EXPLAIN Tree bằng React Flow (`@xyflow/react`) + SQL Inspector | ✅ | Hoàn tất Phase 2 (`feat/step-10-sql-tree`): `@xyflow/react`, `public/samples/slow-query-explain.json`, `useSqlExplain.ts`, `components/sql-tree/{layout,PlanNodeCard,SqlInspector,SqlTreeView}`, mở khóa Tab 3 (không dính nhãn `.har`); `tsc`, `vitest` (36/36), `next build` exit 0 |
| 11 | Phase 3 (Tuần 4) | Viết `summarize.ts` (~180 tokens), `src/lib/ai/prompts.ts`, `src/lib/ai/adapter.ts` & `src/lib/validation.ts` | ✅ | Nhánh `feat/step-11-ai-summarize`: `docs/specs/ai-spec.md`, `summarize.ts` (<300 tokens, <2 KB), Zod `validation.ts`, `prompts.ts` (`EN/VI`), `adapter.ts` (`gemini`/`groq`/`openrouter`); `tsc` & `vitest` (49/49) exit 0 |
| 12 | Phase 3 (Tuần 4) | Thiết lập PostgreSQL (Neon/Supabase) + Drizzle ORM bảng `snapshots` & Upstash Redis rate-limiter | ✅ | Nhánh `feat/step-12-db-redis`: cài `drizzle-orm`, `postgres`, `nanoid`, `@upstash/redis`, `@upstash/ratelimit`, `drizzle-kit`; tạo `drizzle.config.ts`, `src/lib/db/{schema,client,tokens,redis}.ts`, `.env.example`, `tests/db-helpers.test.ts`; `tsc` & `vitest` (54/54) exit 0 |
| 13 | Phase 3 (Tuần 4) | **Đợt 4 bảo mật / API:** Rà soát 5 lớp bảo mật & dựng `POST /api/analyze` (<= 8 KB) + `POST/GET/DELETE /api/snapshots` (<= 512 KB, re-scan Redactor lần 2) | ✅ | Nhánh `feat/step-13-api-routes`: `docs/specs/api-spec.md`, `src/lib/http.ts`, mở rộng `validation.ts`, 3 Route Handler (`/api/analyze`, `/api/snapshots`, `/api/snapshots/[id]`), 15 route/security tests mới; `tsc`, `vitest` (69/69), `next build` exit 0 |
| 14 | Phase 3 (Tuần 4) | Dựng trang `/s/[id]` (Snapshot read-only, cache `ai_result`, xóa bằng `deleteToken`) & modal Share | ⬜ | Test 403/404/413/429 |
| 15 | Phase 3 (Tuần 4) | Deploy bản Public MVP lên Vercel (kiểm tra env vars, tách `collector/` khỏi build) & merge `main` | ⬜ | Live MVP |
| 16 | Phase 4 (Tuần 5+) | Dựng `collector/server.ts` chạy riêng local (`localhost:3001`, `POST /api/ingest`, `GET /api/events`, ring buffer 200 dòng) | ⬜ | Không deploy Vercel |
| 17 | Phase 4 (Tuần 5+) | Dựng UI Local Live Stream (polling 1.5s, demo mode trên Vercel hướng dẫn chạy local) | ⬜ | Tránh CORS/Mixed Content |
| 18 | Phase 4 (Tuần 5+) | Viết snippet middleware dev (Next.js, Flask, ASP.NET) để gửi log & SQL hooks vào Collector | ⬜ | Cấm gửi Authorization/Cookie |
| 19 | Phase 4 (Tuần 5+) | Kiểm thử biên toàn diện (checklist bảo mật, Redactor, Parser, Rule Engine, Snapshot) | ⬜ | Đọc `git diff` từng module |
| 20 | Phase 4 (Tuần 5+) | Bonus (Chrome Extension 1-click), quay GIF demo, hoàn thiện README & hồ sơ CV | ⬜ | Chốt dự án |
