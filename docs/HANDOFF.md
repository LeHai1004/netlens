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
- **Bước 1 hoàn tất (trên nhánh `develop`, chưa commit):** Khởi tạo khung Next.js `16.5.3` (App Router, `src/`, TypeScript strict, Tailwind CSS `4.3.3`, ESLint `10`), đặt `"name": "netlens"`, cài `lucide-react`, `zod`, `@types/node@^24`, `vitest`, tạo các thư mục ranh giới (`src/lib/core/`, `src/components/`, `src/workers/`, `tests/`), cấu hình loại trừ `docs/` trong `tsconfig.json`, `eslint.config.mjs`, `vitest.config.ts`, và thêm smoke test `tests/smoke.test.ts`. Không ghi đè `AGENTS.md`, `.agents/`, `.codex/`, `docs/`, `.gitignore`.

## Đang sửa dở
- Chưa có (chưa code Next.js, chưa chạy `npm install`, chưa đụng vào `docs/references/figma-ui/`).

## Quyết định kỹ thuật
- **UI mẫu:** `docs/references/figma-ui/` (Vite/React từ Figma Make) chỉ dùng tham khảo UI/CSS/màu sắc, không chạy trực tiếp làm app chính.
- **Sửa lệch từ Figma Make khi code thật:** Tính động số field redact từ `redactTrace()` (không fix cứng 14); không dính nhãn `.har` cứng ở Tab SQL EXPLAIN; tách `collector/` (`localhost:3001`) để tránh CORS/Mixed Content trên Vercel.
- **Hoãn công cụ/skill:**
  - `cloudflare/security-audit-skill`: hoãn tới **Bước 13** (trước khi chốt bảo mật API & deploy).
  - `thedotmack/claude-mem`: hoãn tới **sau khi test xong quy trình handoff**.
- **Encoding & CLI:** UTF-8 KHÔNG BOM; lệnh trên Windows PowerShell dùng `npm.cmd` / `npx.cmd`.

## Lệnh test gần nhất
- `npx.cmd tsc --noEmit` -> exit `0` (sau khi `next build` sinh `.next/types/` cho `LayoutProps`).
- `npm.cmd test` (`vitest run`) -> exit `0`, `1 passed (1)` (`tests/smoke.test.ts`).
- `npm.cmd run build` -> exit `0` (Turbopack, static `/` & `/_not-found`).

## Bước tiếp theo
- Kiểm tra `git status`, quyết định thêm `next-env.d.ts` và `tsconfig.tsbuildinfo` vào `.gitignore` nếu cần, rồi commit Bước 1 trên nhánh `develop`.
- Tiếp theo **Bước 02:** Tạo `src/lib/core/types.ts` và 2 file dữ liệu mẫu (`slow-ecommerce.har`, `slow-query-explain.json`) (xem `docs/99-ghi-chu/tien-do-project.md`).
