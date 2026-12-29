# HANDOFF.md — Bàn giao phiên làm việc NetLens

> Mẫu 1 trang. Cập nhật cuối mỗi phiên để Antigravity và Codex tiếp nối liền mạch.

## Đã xong
- Kiểm tra môi trường Windows PowerShell: `D:\CNTT\Project_NetLent`, Node `v24.15.0`, `npm.cmd` `11.12.1`, `npx.cmd` `11.12.1`, Git `2.47.1.windows.2`, ExecutionPolicy `CurrentUser: RemoteSigned` / `LocalMachine: Restricted`.
- Dựng khung nhớ dùng chung & cấu hình tách biệt: `AGENTS.md`, `docs/HANDOFF.md`, `docs/99-ghi-chu/tien-do-project.md`, `.gitignore`, `.agents/{mcp_config.json,hooks.json,rules/*}`, `.codex/{config.toml,hooks.json,rules/default.rules}`. Không tạo `GEMINI.md`.
- Cài/chép đủ **6 skill** vào `.agents/skills/`: `codebase-design`, `diagnosing-bugs`, `handoff`, `simplify-codebase`, `test-value`, và `impeccable` (`7,923 bytes`) — tổng `SKILL.md` là `41,226 bytes` (`≈ ~10,307 tokens`).
- Đã có **5 subagent** `impeccable_*.toml` trong `.codex/agents/`: `impeccable_asset_producer.toml`, `impeccable_documenter.toml`, `impeccable_finish_reviewer.toml`, `impeccable_manual_edit_applier.toml`, `impeccable_motion_reviewer.toml`.
- Trích & biên tập tài liệu thiết kế gốc thành `docs/references/netlens-blueprint.md` (giữ nguyên file `.docx` gốc).
- Tạo `docs/references/diagrams.md` gồm 5 sơ đồ Mermaid (kiến trúc tổng thể, pipeline nén ngữ cảnh, sequence flow, waterfall `GET /orders` N+1, lộ trình 4 Phase).
- Cập nhật mục 4 trong `AGENTS.md` trỏ tới `netlens-blueprint.md` và `diagrams.md`.
- **Bước 1 hoàn tất (đã commit trên nhánh `develop`: `06902d4`):** Khởi tạo khung Next.js `16.5.3` (App Router, `src/`, TypeScript strict, Tailwind CSS `4.3.3`, ESLint `10`), đặt `"name": "netlens"`, cài `lucide-react`, `zod`, `@types/node@^24`, `vitest`, tạo các thư mục ranh giới (`src/lib/core/`, `src/components/`, `src/workers/`, `tests/`), cấu hình loại trừ `docs/` trong `tsconfig.json`, `eslint.config.mjs`, `vitest.config.ts`, và thêm smoke test `tests/smoke.test.ts`. Không ghi đè `AGENTS.md`, `.agents/`, `.codex/`, `docs/`, `.gitignore`.
- **Bước 2 hoàn tất (đã merge về `develop`):** Đã tạo và kiểm tra xong 3 file: `src/lib/core/types.ts` (pure TS, 0 import), `src/samples/slow-ecommerce.har` (`7` entries, dữ liệu nhạy cảm giả), `src/samples/slow-query-explain.json` (mảng có `[0].Plan` gốc `Hash Join`). Tạm bỏ qua 2 cảnh báo vàng (`globals.css` dòng 8, `tsconfig.json` dòng 9).
- **Bước 3 hoàn tất (đã merge vào `develop` ở mốc `630906d`):** Tạo `src/lib/core/har-parser.ts` (pure TS, chỉ `import type` từ `./types`, đo trần 30 MB bằng `TextEncoder`, giữ nguyên query param trong `route` và giữ `set-cookie` để Bước 4 `redactor.ts` tạo diff Before/After) và `tests/har-parser.test.ts` (8 test case, gồm test với `src/samples/slow-ecommerce.har`).
- **Hoàn thiện quy trình & chuẩn bị Bước 4 (đã commit trên `develop` ở mốc `4400559`):** Tạo `.agents/rules/workflow-gate.md`, `.agents/rules/git-workflow.md`, `.github/workflows/ci.yml`, `docs/specs/redactor-spec.md`, và bổ sung sơ đồ số 6 (Module Dependency Graph) vào `docs/references/diagrams.md`.
- **Bước 4 hoàn tất (đã commit `b3ce151` & merge vào `develop` ở mốc `68cecd2`):** Tạo `src/lib/core/redactor.ts` (pure TS, immutable, 5 rule + thứ tự ưu tiên, `redactTrace` đếm động 1 field = 1 diff, `redactUnknown` đệ quy chống vòng lặp cho re-scan Bước 13) và `tests/redactor.test.ts` (9 test case, gồm test sample `slow-ecommerce.har` ra đúng 11 field động).
- **Bước 5 hoàn tất (đã commit `167f4bc` + cập nhật cấu trúc `af9baf3`, merge vào `develop` ở mốc `320af29`):** Tạo `docs/specs/rules-spec.md`, `src/lib/core/rules.ts` (pure TS, `RULES_CONFIG`, `normalizeSqlTemplate`, `runRules` cho Luật 1–3) và `tests/rules.test.ts` (7 test case, sample `slow-ecommerce.har` bắt đủ 3 lỗi). Đã chuẩn hóa `.agents/rules/folder-structure.md` và Sơ đồ 6 trong `docs/references/diagrams.md` (thêm `src/components/ui/` và `src/hooks/`).
- **Bước 6 hoàn tất (đã commit `2ea1513` & merge vào `develop` ở mốc `9e49e53`):** Tạo `docs/specs/worker-spec.md`, `docs/specs/ui-flows.md`, `src/workers/analyze.worker.ts` (`ANALYZE_HAR` + `RE_REDACT` cache `lastParsedSpans` + `RESET`), `src/hooks/useAnalyzerWorker.ts` và `tests/analyze-worker.test.ts` (4 test case).
- **Bước 7 hoàn tất — XONG PHASE 1 (đã commit & merge vào `develop`):** Tạo `public/samples/slow-ecommerce.har`, `src/lib/i18n.ts` (`EN/VI` lưu `localStorage`), `src/components/ui/{Badge,CopyButton,StatusBanner}.tsx`, `src/components/layout/Topbar.tsx` (có toggle `EN/VI`), `src/components/import/{DropzoneCard,RedactionDiffTable}.tsx` (5 checkbox động, đếm động, lọc theo rule, 10→200 dòng, kèm preview findings), cập nhật `src/app/{globals.css,layout.tsx,page.tsx}`. Đã test chạy thật trên `http://localhost:3000` (11 field động, 7 request trong 1ms, 3 findings, toggle `EN/VI` hoạt động mượt).
- **Bước 8 hoàn tất (đã commit `3aed491` & merge vào `develop`):** Cập nhật spec Tab 2 trong `docs/specs/ui-flows.md`, bổ sung từ điển `EN/VI` trong `src/lib/i18n.ts`, tạo `src/components/waterfall/{helpers.ts,KpiCards.tsx,WaterfallList.tsx,SpanInspector.tsx,WaterfallView.tsx}` (4 KPI tính động 100%, bộ lọc + tìm kiếm, Waterfall HTML/CSS có nhãn `Good/Warning/Critical`, Span Inspector có Timing Breakdown 4 pha + Rule Engine Findings + Sanitized Headers), mở khóa Tab 2 trong `Topbar.tsx`, thêm nút `View Trace Waterfall →` trong `RedactionDiffTable.tsx`, và nối vào `src/app/page.tsx`.
- **Bước 9 hoàn tất (đã commit `885e617` & merge vào `develop`):** Tạo `src/lib/core/explain-parser.ts` (pure TS, đệ quy dựng `PlanNode`, chấp nhận cả `[ { Plan } ]` lẫn `{ Plan }`, trần 5 MB & depth 64), bổ sung Luật 4 (`SEQ_SCAN_HEAVY`, `ROW_EST_MISMATCH`, chống chia 0 khi `estRows/actualRows = 0`) vào `src/lib/core/rules.ts`, tạo `tests/explain-parser.test.ts` (5 tests) và bổ sung 2 tests Luật 4 vào `tests/rules.test.ts`.
- **Bước 10 hoàn tất — XONG PHASE 2 (đã test UI & commit trên nhánh `feat/step-10-sql-tree`, chờ user xác nhận merge vào `develop` & push):** Cài `@xyflow/react`, copy `public/samples/slow-query-explain.json`, cập nhật `docs/specs/ui-flows.md` và `src/lib/i18n.ts` (`EN/VI`), tạo `src/hooks/useSqlExplain.ts` và `src/components/sql-tree/{layout.ts,PlanNodeCard.tsx,SqlInspector.tsx,SqlTreeView.tsx}` (tách hoàn toàn khỏi `.har`, hỗ trợ dán JSON `EXPLAIN` hoặc nạp mẫu, pan/zoom React Flow, SQL Inspector), mở khóa Tab 3 trong `Topbar.tsx` và nối vào `src/app/page.tsx`. Đã test UI thật trên `http://localhost:3000` (cây React Flow + SQL Inspector + 2 cảnh báo Rule Engine hiển thị chuẩn).
- **Sửa lỗi GitHub Actions CI (`.github/workflows/ci.yml`):** Đã chẩn đoán lỗi đỏ (`TS2304: Cannot find name 'LayoutProps'` do máy Ubuntu trắng trên CI chưa có `.next/types/` trước khi chạy `tsc --noEmit`), bổ sung bước `npx next typegen` ngay trước `npx tsc --noEmit`, giả lập xóa `.next` và kiểm chứng pass toàn bộ chuỗi (`next typegen`, `tsc`, `vitest`, `next build`).
- **Sổ tay & GitHub remote:** Đã tạo `docs/99-ghi-chu/kinh-nghiem-va-cai-dat.md` (tổng hợp gói đã cài, lỗi thực tế & tư duy kiến trúc). User đã tự tạo repo GitHub `https://github.com/LeHai1004/netlens`, add `origin` và `git push` nhánh `develop` (mốc Bước 9 `c1f3477`) + `main` (mốc khung cũ `36dfaae`).

## Đang sửa dở
- Nhánh `feat/step-10-sql-tree` đã commit sạch (tách riêng commit sửa CI và commit Bước 10 + sổ tay + cập nhật `AGENTS.md`), đang chờ user xác nhận để merge vào `develop` và `git push origin develop` kiểm tra CI xanh trên GitHub. Chưa đụng vào `docs/references/figma-ui/`.

## Quyết định kỹ thuật
- **UI mẫu:** `docs/references/figma-ui/` (Vite/React từ Figma Make) chỉ dùng tham khảo UI/CSS/màu sắc, không chạy trực tiếp làm app chính.
- **Sửa lệch từ Figma Make khi code thật:** Tính động số field redact từ `redactTrace()` (không fix cứng 14); không dính nhãn `.har` cứng ở Tab SQL EXPLAIN; tách `collector/` (`localhost:3001`) để tránh CORS/Mixed Content trên Vercel.
- **Hoãn công cụ/skill:**
  - `cloudflare/security-audit-skill`: hoãn tới **Bước 13** (trước khi chốt bảo mật API & deploy).
  - `thedotmack/claude-mem`: hoãn tới **sau khi test xong quy trình handoff**.
- **Encoding & CLI:** UTF-8 KHÔNG BOM; lệnh trên Windows PowerShell dùng `npm.cmd` / `npx.cmd`.

## Lệnh test gần nhất
- `npx.cmd tsc --noEmit` -> exit `0`.
- `npx.cmd vitest run` -> exit `0`, `6 passed (6)` (`36 passed (36)`: `tests/har-parser.test.ts` 8, `tests/redactor.test.ts` 9, `tests/explain-parser.test.ts` 5, `tests/rules.test.ts` 9, `tests/analyze-worker.test.ts` 4, `tests/smoke.test.ts` 1).
- `npm.cmd run build` -> exit `0` (Next.js 16.5.3 Turbopack production build pass).

## Bước tiếp theo
1. **Merge `feat/step-10-sql-tree` vào `develop` và `git push origin develop`** (khi user xác nhận) để kiểm tra GitHub Actions CI chuyển sang tích xanh ✅.
2. **User tự thực hành đẩy GitHub & Deploy thử lên Vercel** (chỉ hướng dẫn, không làm thay) với bản Phase 1+2 Local-First.
3. **Bước 11 (Mở màn Phase 3 — tách nhánh `feat/step-11-ai-summarize` từ `develop`):** Viết `src/lib/core/summarize.ts` (~180 tokens), `src/lib/ai/prompts.ts`, `src/lib/ai/adapter.ts` & `src/lib/validation.ts` (Zod ép JSON output từ LLM).
