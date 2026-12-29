# Sổ tay Kinh nghiệm, Sai sót & Cài đặt — NetLens

> File ghi chép sống (cập nhật xuyên suốt dự án) để đọc lại sau khi xong NetLens và áp dụng nhanh cho các dự án tiếp theo.

---

## 1. Danh sách công cụ & gói đã cài từ mạng

### A. Môi trường máy phát triển (Windows PowerShell)
- **Node.js:** `v24.15.0` | **npm:** `11.12.1` | **Git:** `2.47.1`
- **Lưu ý PowerShell:** Khi `ExecutionPolicy` bị giới hạn (`Restricted`), luôn gõ **`npm.cmd`** và **`npx.cmd`** thay vì `npm` / `npx`.

### B. Các gói đã cài (`package.json` — đến hết Phase 2 / Bước 10)
| Gói | Nhóm | Bước cài | Công dụng trong dự án |
| :--- | :--- | :---: | :--- |
| `next` (`16.5.3`), `react`, `react-dom` | `dependencies` | Bước 1 | Khung web App Router + API Route Handlers chung 1 repo |
| `tailwindcss`, `@tailwindcss/turbopack` | `devDependencies` | Bước 1 | CSS utility-first viết thẳng trong `className` |
| `typescript`, `@types/node`, `@types/react`, `@types/react-dom` | `devDependencies` | Bước 1 | TypeScript strict bắt lỗi kiểu ngay lúc code |
| `lucide-react` | `dependencies` | Bước 1 | Bộ icon SVG nhẹ, gọn |
| `zod` | `dependencies` | Bước 1 | Validate dữ liệu đầu vào API & ép JSON output từ AI |
| `vitest` | `devDependencies` | Bước 1 | Chạy unit test cho lõi `src/lib/core/` siêu nhanh (~500ms) |
| `eslint`, `eslint-config-next` | `devDependencies` | Bước 1 | Kiểm tra chất lượng code chuẩn Next.js |
| `@xyflow/react` | `dependencies` | Bước 10 | Vẽ cây `SQL EXPLAIN Tree` hỗ trợ kéo pan/zoom ở Tab 3 |

**Lệnh cài nhanh các gói bổ sung (sau khi tạo khung Next.js):**
```powershell
npm.cmd install lucide-react zod @xyflow/react
npm.cmd install -D vitest @types/node
```

### C. Các gói dự kiến cài thêm ở Phase 3–4 *(sẽ cập nhật khi tới bước)*
- **Bước 12 (DB & Rate-limit):** `drizzle-orm`, `drizzle-kit`, driver PostgreSQL (`@neondatabase/serverless` hoặc `pg`), `@upstash/redis`, `nanoid`.
- **Bước 16 (Local Collector):** `tsx` (chạy `collector/server.ts` riêng ở `localhost:3001`).

---

## 2. Những lỗi / bẫy thực tế từng gặp & Cách xử lý

1. **PowerShell báo lỗi script execution với `npm` / `npx`:**
   - *Nguyên nhân:* Chính sách chạy file `.ps1` trên Windows.
   - *Cách xử lý:* Dùng `npm.cmd` và `npx.cmd` trong mọi lệnh terminal.
2. **File thiết kế mẫu (Figma Make) có nhiều chỗ fix cứng gây lệch logic thật:**
   - *Lỗi gặp:* Đếm cứng `14 sensitive fields`, fix cứng `Est. Payload Saved: 412 KB`, và để dính nhãn `slow-ecommerce.har` sang cả Tab 3 SQL EXPLAIN.
   - *Bài học:* Bản Figma chỉ dùng tham khảo **màu sắc & bố cục**. Khi code thật, **mọi con số KPI và số trường redact phải tính động 100% từ dữ liệu thật**, và mỗi loại input (`.har` vs `EXPLAIN JSON`) phải có luồng nạp riêng biệt.
3. **Cache `.next` bị kẹt sau lần build lỗi (Turbopack):**
   - *Triệu chứng:* Lần build sau vẫn báo lại đúng port cũ bị lỗi kết nối.
   - *Cách xử lý:* Xóa sạch thư mục `.next` (`Remove-Item -Recurse -Force .next`) rồi chạy lại `npm.cmd run build`.
4. **`next dev` tự sửa file `AGENTS.md`:**
   - *Nguyên nhân:* Next.js 16 tự chèn/cập nhật block nhắc nhở agent.
   - *Bài học:* Luôn chạy `git status` trước khi `git add` — chỉ stage đúng file thuộc bước đang làm, tránh `git add .` mù quáng.
5. **Cảnh báo `ERESOLVE peer dependency` của `eslint@10` khi cài gói mới:**
   - *Bài học:* Phân biệt **warning** (npm tự override và cài xong `found 0 vulnerabilities`, build vẫn pass) với **error** thực sự.
6. **Chống giật trình duyệt & phình bundle JS:**
   - File dữ liệu mẫu (`slow-ecommerce.har`, `slow-query-explain.json`) đặt trong `public/samples/` rồi `fetch()` khi người dùng bấm nút, **không** `import` trực tiếp vào code trang chủ.
   - Bảng diff chỉ render mặc định **10 dòng** và giới hạn tối đa **200 dòng** để không làm đơ DOM khi file `.har` lớn.

---

## 3. Tư duy kiến trúc & Code nên mang sang mọi dự án sau

1. **Tách rạch ròi Pure Logic (`src/lib/core/`) khỏi UI (`src/components/`):**
   - Logic tính toán (parser, redactor, rule engine) viết bằng **Pure TypeScript** (0 import React/Next/DB/`fetch`).
   - *Lợi ích:* Viết unit test cực dễ, chạy 36 test chỉ mất ~0.6 giây, sửa giao diện không bao giờ làm hỏng thuật toán.
2. **Đẩy tác vụ nặng sang Web Worker + chống race condition bằng `requestIdRef`:**
   - Parse file 10–30 MB trong `analyze.worker.ts` để UI không bị đơ.
   - Dùng bộ đếm `requestIdRef` trong hook `useAnalyzerWorker` để bỏ qua kết quả cũ nếu người dùng nạp file mới trước khi file cũ chạy xong.
3. **Lifting State Up & Luồng dữ liệu 1 chiều (React):**
   - Component hiển thị thuần (`Topbar`, `KpiCards`) **không tự giữ `useState`**, chỉ nhận dữ liệu qua `Props` và báo sự kiện ngược lên cha qua hàm callback (`onSelectTab`, `onToggleLocale`).
   - State dùng chung đặt ở cha chung (`page.tsx`) hoặc tách ra custom hook mỏng (`src/hooks/`).
4. **Luôn khóa biên (Edge Cases) trước khi vui mừng:**
   - Giới hạn kích thước đầu vào (`.har` ≤ 30 MB, `EXPLAIN` ≤ 5 MB).
   - Chống chia cho 0 (`estRows === 0` hoặc `actualRows === 0`).
   - Giới hạn độ sâu đệ quy (`MAX_EXPLAIN_DEPTH = 64`) chống tràn stack.
   - Khóa kiểu bằng Union Type (`'import' | 'waterfall' | 'sql'`) thay vì `string` chung chung.
5. **Chọn mô hình Deploy vừa đúng quy mô:**
   - App Next.js + Cloud DB (Neon/Supabase) + Upstash Redis → **Vercel** (Serverless, không cần Docker/Termius/Kubernetes).
   - Backend chạy lâu (Java Spring Boot, Go, worker riêng...) trên VPS Linux → **Docker + Termius (SSH)**, luôn tách riêng container App và container DB.

---

## 4. Quy trình làm việc chuẩn (áp dụng cho dự án sau)
1. **Chốt Spec ngắn trước khi code** (đầu vào, đầu ra, ca biên).
2. **Mỗi bước 1 nhánh Git riêng** (`feat/step-XX-...`) tách từ `develop`; `main` chỉ chứa bản ổn định để deploy Production.
3. **3 cổng kiểm chứng bắt buộc trước khi commit:**
   ```powershell
   npx.cmd tsc --noEmit
   npx.cmd vitest run
   npm.cmd run build
   ```
4. **Chạy thực tế trên trình duyệt kiểm tra kỹ** rồi mới commit & merge.
