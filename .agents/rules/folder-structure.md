---
trigger: glob
globs: "{src/**,collector/**,tests/**}"
description: Ranh giới kiến trúc và quy ước thư mục cho src/, collector/ và tests/ trong dự án NetLens
---

# Quy tắc cấu trúc thư mục & ranh giới kiến trúc

- `src/lib/core/`: Chỉ chứa Pure TypeScript & utility nội bộ. **Cấm** import React, Next.js, DB, Redis hoặc `fetch`.
- `src/components/`: Chỉ render giao diện. **Cấm** query DB trực tiếp, đọc AI API key hoặc parse `.har` trên main thread (phải đẩy sang `src/workers/analyze.worker.ts`).
- `src/app/api/`: Mọi route phải validate Zod, giới hạn dung lượng (`/api/analyze` <= 8 KB, `/api/snapshots` <= 512 KB), rate-limit Redis và chạy lại Redactor lần 2 trước khi ghi DB.
- `collector/`: Tách riêng cho Local Live Stream (`localhost:3001`), **cấm** import vào bundle build của Vercel.
- `tests/`: Unit test bằng Vitest cho `src/lib/core/`, chạy bằng `npm.cmd` / `npx.cmd`.
