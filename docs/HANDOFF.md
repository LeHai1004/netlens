# HANDOFF.md — Bàn giao phiên làm việc NetLens

> Mẫu 1 trang. Cập nhật cuối mỗi phiên để Antigravity và Codex tiếp nối liền mạch.

## Đã xong
- Kiểm tra môi trường Windows PowerShell: `D:\CNTT\Project_NetLent`, Node `v24.15.0`, `npm.cmd` `11.12.1`, `npx.cmd` `11.12.1`, Git `2.47.1.windows.2`, ExecutionPolicy `CurrentUser: RemoteSigned` / `LocalMachine: Restricted`.
- Dựng khung nhớ dùng chung & cấu hình tách biệt: `AGENTS.md`, `docs/HANDOFF.md`, `docs/99-ghi-chu/tien-do-project.md`, `.gitignore`, `.agents/{mcp_config.json,hooks.json,rules/*}`, `.codex/{config.toml,hooks.json,rules/default.rules}`. Không tạo `GEMINI.md`.
- Cài/chép 5 skill lẻ vào `.agents/skills/`: `codebase-design`, `diagnosing-bugs`, `handoff`, `simplify-codebase`, `test-value`. *(Skill thứ 6 `impeccable` chưa thấy trong `.agents/skills/` — cần chạy lệnh tương tác `npx.cmd impeccable install --scope=project --no-hooks` để tự chọn harness trỏ vào `.agents/skills/` mà không nhân bản sang `.claude/` hoặc `.agent/`.)*
- Trích & biên tập tài liệu thiết kế gốc thành `docs/references/netlens-blueprint.md` (giữ nguyên file `.docx` gốc).
- Tạo `docs/references/diagrams.md` gồm 5 sơ đồ Mermaid (kiến trúc tổng thể, pipeline nén ngữ cảnh, sequence flow, waterfall `GET /orders` N+1, lộ trình 4 Phase).
- Cập nhật mục 4 trong `AGENTS.md` trỏ tới `netlens-blueprint.md` và `diagrams.md`.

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
- Chưa chạy test (chưa có `package.json` / Vitest).

## Bước tiếp theo
- **Sáng mai bắt đầu Bước 01:** Khởi tạo repo Git (`main`/`develop`) & app **Next.js App Router + TypeScript strict + Tailwind CSS + Vitest** (xem `docs/99-ghi-chu/tien-do-project.md`).
- Nếu chưa cài `impeccable`, chạy `npx.cmd impeccable install --scope=project --no-hooks` trước khi dựng UI.
