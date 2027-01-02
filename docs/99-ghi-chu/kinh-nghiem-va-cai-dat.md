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

### C. Các gói đã cài thêm ở Phase 3–4
- **Bước 12 (DB & Rate-limit):** `drizzle-orm`, `postgres`, `nanoid`, `@upstash/redis`, `@upstash/ratelimit`, `drizzle-kit` (dev).
- **Bước 16 (Local Collector):** **0 gói mới** — tận dụng Node `v24.15.0` chạy thẳng `node collector/server.ts` bằng native TypeScript type-stripping + `node:http`.
- **Bước 18b (Multi-DB SQL EXPLAIN):** **0 gói mới** — tự viết bộ XML parser Pure TS nội bộ cho SQL Server `.sqlplan` (chặn `<!DOCTYPE`/`<!ENTITY`) và chuẩn hóa MySQL/MariaDB `EXPLAIN FORMAT=JSON`.

---

## 2. Những lỗi / bẫy thực tế từng gặp & Cách xử lý

1. **PowerShell báo lỗi script execution với `npm` / `npx`:**
   - *Nguyên nhân:* Chính sách chạy file `.ps1` trên Windows.
   - *Cách xử lý:* Dùng `npm.cmd` và `npx.cmd` trong mọi lệnh terminal.
2. **File thiết kế mẫu (Figma Make) có nhiều chỗ fix cứng gây lệch logic thật:**
   - *Lỗi gặp:* Đếm cứng `14 sensitive fields`, fix cứng `Est. Payload Saved: 412 KB`, và để dính nhãn `slow-ecommerce.har` sang cả Tab 3 SQL EXPLAIN.
   - *Bài học:* Bản Figma chỉ dùng tham khảo **màu sắc & bố cục**. Khi code thật, **mọi con số KPI và số trường redact phải tính động 100% từ dữ liệu thật**, và mỗi loại input (`.har` vs `EXPLAIN JSON`) phải có luồng nạp riêng biệt.
3. **Cache `.next` bị kẹt sau lần build lỗi (Turbopack):**
   - *Triệu chứng:* Lần build sau vẫn báo lại đúng port cũ bị lỗi kết nối (rất nhanh trong ~40–80ms vì replay lỗi đã cache).
   - *Cách xử lý:* Nếu `next dev` đang chạy ở terminal khác, chỉ cần xóa `.next\cache\turbopack` và `.next\turbopack` (giữ nguyên `.next\dev`) rồi chạy lại `npm.cmd run build`; nếu không chạy `next dev` thì xóa hẳn `.next`.
4. **`next dev` tự sửa file `AGENTS.md`:**
   - *Nguyên nhân:* Next.js 16 tự chèn/cập nhật block nhắc nhở agent.
   - *Bài học:* Luôn chạy `git status` trước khi `git add` — chỉ stage đúng file thuộc bước đang làm, tránh `git add .` mù quáng.
5. **Cảnh báo `ERESOLVE peer dependency` của `eslint@10` khi cài gói mới:**
   - *Bài học:* Phân biệt **warning** (npm tự override và cài xong `found 0 vulnerabilities`, build vẫn pass) với **error** thực sự.
6. **Chống giật trình duyệt & phình bundle JS:**
   - File dữ liệu mẫu (`slow-ecommerce.har`, `slow-query-explain.json`) đặt trong `public/samples/` rồi `fetch()` khi người dùng bấm nút, **không** `import` trực tiếp vào code trang chủ.
   - Bảng diff chỉ render mặc định **10 dòng** và giới hạn tối đa **200 dòng** để không làm đơ DOM khi file `.har` lớn.
7. **Sót trạng thái hiển thị cho HTTP `4xx` / `5xx` khi `findings.length === 0` (lộ ra khi test thực chiến với AgentDeck):**
   - *Lỗi sót:* Bộ lọc `Có lỗi` lọc theo `findings.length > 0 || status >= 400`, nên `400`/`404`/`500` lọt vào tab `Có lỗi`, nhưng:
     - Cột **Cảnh báo** trong bảng Live Stream mới xử lý `>= 500` (`Lỗi 5xx`), chưa có nhánh `>= 400` → dòng `400`/`404` hiện badge xanh **`Ổn`** ngay cạnh mã HTTP `400`/`404`.
     - Khung **Chi tiết Request (`SpanInspector`)** chỉ kiểm tra `findings.length === 0` → dù HTTP là `500` hay `404`, hộp bên phải vẫn hiện xanh lá **`✓ Không kích hoạt luật lỗi nào. Request hoạt động ổn.`**.
     - Cột số **SQL** của lỗi N+1 mức `warning` (vàng) lại tô chữ đỏ giống `critical`.
   - *Cách sửa:* Bổ sung nhãn `Lỗi 4xx` (vàng) ở `LiveStreamView.tsx`, đồng bộ màu số cột SQL theo mức `warning`/`critical`, và tách 3 nhánh hiển thị trong `SpanInspector.tsx` khi `findings.length === 0` (`>= 500` khung đỏ, `>= 400` khung vàng, `< 400` mới hiện khung xanh).
   - *Bài học:* **Bộ lọc (Filter), Badge bảng và Panel chi tiết phải dùng chung một ma trận trạng thái** (`findings` + `HTTP 4xx/5xx`), tránh cảnh tab "Có lỗi" nhưng bên trong lại khen "Hoạt động ổn".
8. **Rule Engine bỏ sót N+1 trên DB local do đặt ngưỡng thời gian cứng (`>= 100ms`):**
   - *Lỗi sót:* Ban đầu luật `N_PLUS_ONE_SQL` đòi hỏi vừa lặp `>= 5` lần vừa tổng SQL `>= 100ms`. Khi chạy trên DB local ít dữ liệu hoặc ORM logger trả `0ms`, request lặp 17–22 câu SQL chỉ mất 4ms nên bị bỏ lọt hoàn toàn.
   - *Cách sửa:* Nâng cấp luật **2 tầng** — `warning` (vàng) ngay khi lặp `>= 5` lần dù `0ms`, `critical` (đỏ) khi tổng SQL `>= 100ms` hoặc `>= 20` lần hoặc tổng request `>= 300ms`; chuẩn hóa thêm `@p0` (EF Core), `:param`, `IN (?, ?, ?)` → `IN (?)` và bỏ qua lệnh điều khiển (`BEGIN`/`COMMIT`/`ROLLBACK`/`PRAGMA`/`SET`/`SELECT 1`). Áp dụng tư duy 2 tầng tương tự cho `SEQ_SCAN_HEAVY` (`warning` từ `100` dòng bị lọc, `critical` từ `> 1.000` dòng).
9. **Đo `payloadBytes` chỉ bằng header `Content-Length` dễ về `0` ở middleware backend:**
   - *Lỗi sót (khi nối middleware Fastify/Node):* Đọc `Content-Length` ở giai đoạn `onResponse` thường về `0` khi server trả dạng `Transfer-Encoding: chunked` hoặc từ error handler → luật `HEAVY_PAYLOAD` không bao giờ nổ.
   - *Cách sửa:* Đo đúng byte thực (`Buffer.byteLength(payload, 'utf8')`) ở hook trước khi gửi (`onSend`), chỉ dùng `Content-Length` làm fallback.
10. **Những điểm sót bảo mật & kỹ thuật đã phát hiện qua Review độc lập (Bước 15 & Bước 19):**
    - **Rò rỉ Postgres connection pool trên Vercel Production:** Phải cache singleton trên `globalThis` cho cả `dev` lẫn `prod` (`max: 3` trên prod), không chỉ cache riêng `dev`.
    - **Race condition khi polling / tải bất đồng bộ (`useLiveStream`, `useSqlExplain`):** Luôn kèm `AbortController` + bộ đếm `generationRef` / `requestSeqRef` để hủy hoặc bỏ qua phản hồi cũ khi user bấm `Clear` / `Pause` / đổi mẫu nhanh.
    - **Mất tab / chế độ đang xem khi F5 + lỗi React 19 `set-state-in-effect`:** Không gọi `setState` đồng bộ trong `useEffect` để đọc `localStorage`; dùng `useSyncExternalStore` (như `useLocale.ts`, `useWorkspaceNav.ts`).
    - **Bảo mật Local Collector & Redactor:** Kiểm tra `Host` header chống DNS rebinding, mở CORS cho cả IPv6 `[::1]:3000`, lọc khóa prototype (`__proto__`, `constructor`, `prototype`), và re-scan Redactor cả khi user tắt checkbox ở Tab 1 trước khi bấm Share.
    - **Cô lập code giả lập lỗi khi test tích hợp:** Không tiêm lỗi N+1 tạm vào hàm nghiệp vụ thật (rất dễ quên hoàn tác rồi lỡ commit). Luôn gom cụm test vào file riêng bọc `NODE_ENV !== 'production'` / `import.meta.env.DEV` để test xong xóa gọn sạch sẽ.
11. **Sót prompt AI fix cứng 1 hệ DB sau khi mở rộng Multi-DB (lộ ra khi test thật SQL Server `.sqlplan`):**
    - *Lỗi sót:* `prompts.ts` viết từ Bước 11 ghi cứng `"senior Web and PostgreSQL performance engineer"` và `CompactAISummary` chưa có trường `dialect`. Khi mở rộng Tab 3 sang 4 hệ DB (PostgreSQL, SQL Server, MySQL, SQLite), chạy AI trên file `.sqlplan` của SQL Server vẫn bị AI gọi nhầm là PostgreSQL!
    - *Cách sửa:* Bổ sung trường tùy chọn `dialect?: SqlExplainDialect` vào `CompactAISummary` / `summarizeForAI` / `compactAISummarySchema` và truyền `Database dialect: Microsoft SQL Server (T-SQL) | PostgreSQL | MySQL / MariaDB | SQLite` vào prompt hệ thống để AI gọi đúng hệ DB và sinh đúng cú pháp SQL tương ứng.
    - *Bài học:* Mỗi khi mở rộng phạm vi dữ liệu đầu vào (từ 1 DB → 4 DB), phải rà lại **cả system prompt của AI** xem có còn giả định cũ bị ghi cứng hay không.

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
3. **4 cổng kiểm chứng bắt buộc trước khi commit:**
   ```powershell
   npx.cmd tsc --noEmit
   npm.cmd run lint
   npx.cmd vitest run
   npm.cmd run build
   ```
4. **Chạy thực tế trên trình duyệt kiểm tra kỹ** rồi mới commit & merge.

---

## 5. Kinh nghiệm tối ưu hiệu năng Web / API (Rút ra từ test thực chiến bằng NetLens)

1. **Chống bắn lại API thừa khi người dùng đổi tab (`@tanstack/react-query`):**
   - *Hiện tượng thực tế:* Mặc định React Query đặt `staleTime: 0` và `refetchOnWindowFocus: true`. Chỉ cần người dùng chuyển sang tab khác rồi quay lại, trình duyệt tự bắn lại toàn bộ API (`/api/tags`, `/api/universities`, `/api/map/pins`...) dù dữ liệu hầu như chưa đổi.
   - *Cách cấu hình tối ưu ngay khi khởi tạo dự án mới:*
     ```ts
     const queryClient = new QueryClient({
       defaultOptions: {
         queries: {
           staleTime: 60 * 1000,       // Giữ dữ liệu "tươi" ít nhất 1 phút
           gcTime: 5 * 60 * 1000,      // Giữ cache trong RAM 5 phút sau khi unmount
           refetchOnWindowFocus: false, // Không tự bắn lại toàn app khi đổi tab
           retry: 1,
         },
       },
     });
     ```
   - *Phân tầng 3 nhóm dữ liệu khi gọi API:*
     - **Danh mục tĩnh / ít đổi** (`tags`, `universities`, `provinces`, `categories`): đặt `staleTime: 10 * 60 * 1000` (10–30 phút) hoặc `Infinity`; phía Backend gắn thêm `Cache-Control: public, max-age=300` (hoặc `ETag`).
     - **Thông tin phiên đăng nhập (`/api/auth/me`):** chỉ gọi qua **1 nguồn duy nhất** (`AuthContext` hoặc 1 `queryKey: ['auth', 'me']` chung với `staleTime: 5 * 60 * 1000`), **không** để từng component con tự gọi `fetch('/api/auth/me')` trong `useEffect` (dễ nổ lỗi `DUPLICATE_CALL` ×5–8 lần/giây).
     - **Dữ liệu thời gian thực** (tin nhắn, thông báo, đơn hàng): bật riêng `refetchOnWindowFocus: true` cho đúng query đó (hoặc dùng SSE / WebSocket).
2. **Phân biệt Cold Start với API chậm thật:**
   - Lượt gọi đầu tiên sau khi khởi động Backend (EF Core build model, mở SQL Connection Pool, JIT compile) thường chậm hơn 5–10 lần so với các lượt sau. Khi đo hiệu năng thật, luôn chạy warm-up 1–2 lượt rồi mới đánh giá độ trễ ổn định.
3. **Phân biệt dung lượng file Dev vs Production (Vite / Next.js):**
   - Ở chế độ `vite dev`, các file trong `/node_modules/.vite/deps/*.js` chưa nén và chưa tách chunk nên nặng vài MB là bình thường. Khi build Production cần bật tách chunk (`manualChunks` / `React.lazy`) và nén `gzip`/`brotli` trên server/CDN.
4. **Dùng đúng công cụ cho đúng bệnh Database:**
   - **Lỗi N+1 (1 API bắn hàng chục câu SQL giống nhau):** bắt bằng **Local Live Stream** + `DbCommandInterceptor` / ORM logger, sửa bằng `.Include()` / `JOIN` / batch `WHERE id IN (...)`.
   - **1 câu SQL đơn nhưng chạy chậm (Full Table Scan):** xuất **Execution Plan** (`.sqlplan` ở SQL Server, `EXPLAIN FORMAT=JSON` ở PostgreSQL/MySQL) thả vào **Tab 3 NetLens** để soi `Table Scan` / `Clustered Index Scan` / `Seq Scan` rồi đánh đúng `INDEX`.
