# AGENTS.md — NetLens Shared Memory (Antigravity & Codex)

> **BẮT BUỘC ĐẦU MỖI PHIÊN:** Trước khi lập kế hoạch hay sửa code, hãy đọc `docs/99-ghi-chu/tien-do-project.md` và `docs/HANDOFF.md` để nắm trạng thái hiện tại, quyết định kỹ thuật và bước tiếp theo.

## 1. Tổng quan dự án
- **Tên dự án:** NetLens (Local-First Observability cho file `.har` của Chrome DevTools và JSON `EXPLAIN ANALYZE` của PostgreSQL).
- **Thư mục gốc:** `Project_NetLent` (giữ nguyên tên).
- **Nguyên tắc cốt lõi:** 70% Engine xác định chạy cục bộ trên trình duyệt (parse, redact, rule engine) + 30% AI suy luận (chỉ nhận tóm tắt lỗi ~180 tokens đã lọc sạch).
- **Quy ước lệnh Windows PowerShell:** Luôn dùng `npm.cmd` và `npx.cmd` thay vì `npm` / `npx`. Không tạo `GEMINI.md` ở root để tránh trùng lặp hoặc mâu thuẫn với file này.

## 2. Tech Stack
- **Web & API:** Next.js (App Router), TypeScript strict.
- **Giao diện:** Tailwind CSS, Lucide Icons.
- **Xử lý nền trình duyệt:** Web Worker (`src/workers/analyze.worker.ts`) để parse/redact/runRules ngoài main thread.
- **Trực quan hóa:** HTML/CSS cho Waterfall + React Flow (`@xyflow/react`) cho cây SQL EXPLAIN.
- **Validation & Test:** Zod, Vitest.
- **Lưu trữ & Rate-limit:** PostgreSQL (Neon/Supabase) + Drizzle ORM (duy nhất bảng `snapshots`), Upstash Redis.
- **Lớp AI:** AI Adapter (`src/lib/ai/adapter.ts`) bọc provider (Gemini / Groq / OpenRouter) sau 1 interface chung.
- **Local Live Stream:** `collector/server.ts` chạy riêng trên máy local (`http://localhost:3001`, RAM ring buffer 200 event, **không** deploy lên Vercel).

## 3. Ranh giới kiến trúc (BẮT BUỘC tuân thủ)
- `src/lib/core/` — **Pure TypeScript**. **Cấm** import React, Next.js, DB, Redis, hoặc `fetch`.
- `src/components/` — **Chỉ render UI**. **Cấm** query DB trực tiếp, đọc AI API key, hoặc parse file `.har` trên main thread.
- `src/app/api/` — Validate đầu vào bằng Zod, giới hạn dung lượng (`/api/analyze` <= 8 KB, `/api/snapshots` <= 512 KB), rate-limit bằng Upstash Redis, và **re-scan Redactor lần 2** ở server trước khi ghi DB.
- `collector/` — Tách hoàn toàn khỏi bundle build của Vercel.
- **Zero-Auth MVP:** Không làm Login/Register. Chia sẻ bằng Capability URL `nanoid(10)` (`/s/[id]`) và quyền xóa bằng `delete_token_hash` (SHA-256).

## 4. Tài liệu & UI tham khảo
- `docs/references/netlens-blueprint.md` — Bản biên tập Markdown gọn gàng từ tài liệu thiết kế kiến trúc, API, schema, Redactor, Rule Engine và lộ trình 4 Phase v1.0.
- `docs/references/diagrams.md` — 5 sơ đồ Mermaid (kiến trúc tổng thể, pipeline nén ngữ cảnh, sequence flow, waterfall N+1, lộ trình 4 Phase).
- `docs/references/figma-ui/` — Bản thiết kế giao diện Vite/React xuất từ Figma Make. **CHỈ dùng tham khảo UI/CSS/màu sắc** khi dựng component Next.js; không chạy trực tiếp làm app chính, và **không** xóa/sửa nội dung bên trong.
- `docs/references/NetLens_Tai_Lieu_Thiet_Ke_Va_Lo_Trinh.docx` — Tài liệu thiết kế kiến trúc, đặc tả kỹ thuật và lộ trình 4 Phase v1.0 (bản gốc lưu trữ).

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
