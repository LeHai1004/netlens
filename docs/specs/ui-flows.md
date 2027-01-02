# Spec Luồng Giao Diện — NetLens UI Flows (Phase 1–2)

> Tài liệu khóa các quyết định UX đã chốt qua `/grill-me` cho Bước 7 (Tab 1) và các tab tiếp theo. Tham khảo màu sắc/layout dark developer UI từ `docs/references/figma-ui/`.

## 1. Quy ước chung
- **Ngôn ngữ `EN / VI`:** Nút toggle gọn trên Topbar (mặc định `EN`, lưu `localStorage`), dùng từ điển nhẹ `src/lib/i18n.ts` (0 thư viện ngoài, không đổi URL).
- **Giữ trạng thái điều hướng khi refresh:** Chế độ làm việc (`mode`: `public` | `live`) và tab đang mở (`import` | `waterfall` | `sql`) được lưu trong `localStorage` qua `src/hooks/useWorkspaceNav.ts` (dùng `useSyncExternalStore` tương tự `useLocale.ts`), đảm bảo F5 ở **Local Live Stream** hoặc bất kỳ tab nào không bị nhảy về Tab 1.
- **4 trạng thái chuẩn:** Mọi luồng xử lý Worker / API đều xử lý đủ `idle` → `loading` → `success` / `error`.
- **Cấu trúc gọn:** `src/app/page.tsx` < 100 dòng; primitive dùng chung đặt tại `src/components/ui/`; mỗi component ≤ ~180 dòng.

## 2. Tab 1 — Import & Privacy Shield (Bước 7)
- **Trạng thái `idle` (mới mở web):** Hiện Dropzone sạch (chỉ kéo thả / chọn file `.har`, không làm nút Paste HAR) + nút nổi bật **Load Sample: `slow-ecommerce.har`**.
- **Load Sample:** Phục vụ file qua `public/samples/slow-ecommerce.har` (`fetch` dạng text → đẩy vào `useAnalyzerWorker`), không nhúng vào bundle JS trang chủ.
- **Privacy Redaction Proof (Before vs After):**
  - 5 checkbox tương ứng `RedactionRules` (mặc định bật hết). Bật/tắt gọi `reRedact(rules)` qua Worker (`RE_REDACT`).
  - Số đếm `"X sensitive fields redacted"` tính động 100% từ `redactedCount` (không fix cứng 14).
  - Mặc định hiện **10 dòng đầu** + nút *"View all X redacted fields"* (giới hạn hiển thị tối đa **200 dòng** chống giật DOM) + bộ lọc theo từng loại rule.
- **Trạng thái `error`:** Hiện `StatusBanner` rõ lý do (`TOO_LARGE`, `INVALID_JSON`, `INVALID_SCHEMA`, `EMPTY_INPUT`) + nút thử lại, không bao giờ trắng trang.

## 3. Tab 2 — Trace Waterfall & Bottlenecks (Bước 8)
- **Điều hướng từ Tab 1:** Sau khi nạp `.har` thành công ở Tab 1, giữ nguyên ở Tab 1 để người dùng xem Redaction Proof trước, đồng thời hiển thị nút **View Trace Waterfall → / Xem biểu đồ Waterfall →** ở cuối bảng để chuyển sang Tab 2 (hoặc bấm trực tiếp Tab 2 trên Topbar).
- **Trạng thái trống (chưa nạp `.har`):** Hiển thị card trạng thái trống gọn gàng kèm nút quay về Tab 1.
- **4 KPI Card (tính động 100%, không fix cứng):**
  1. `Total Load Time` (`max(startMs + durationMs) - min(startMs)`).
  2. `Requests` (tổng số request + số request lỗi HTTP 4xx/5xx).
  3. `Flagged Bottlenecks` (tổng số findings từ Rule Engine + số request bị ảnh hưởng).
  4. `Total Payload` (tổng dung lượng tải về KB/MB + số request nặng `> 300 KB`).
- **Trạng thái từng dòng Waterfall:**
  - **Đỏ (`Critical` / `Nghiêm trọng`):** có finding `critical` (`N_PLUS_ONE_SQL`) hoặc HTTP `status >= 500`.
  - **Vàng (`Warning` / `Cảnh báo`):** có finding `warning` (`SLOW_SERVER`, `HEAVY_PAYLOAD`, `DUPLICATE_CALL`) hoặc HTTP `400 <= status < 500`.
  - **Xanh (`Good` / `Ổn`):** không dính finding nào và HTTP `< 400`.
- **Bộ lọc & Tìm kiếm:** Tìm theo `method / route` + filter chips (`All`, `Issues`, `Slow TTFB (>500ms)`, `Duplicate`, `Heavy (>300KB)`, `Good`).
- **Span Inspector:** Hiển thị Method/Route/Status, Duration/TTFB/Payload, thanh Timing Breakdown 4 pha (`DNS`, `Connect`, `TTFB`, `Download`), danh sách Rule Engine Findings khớp với span đang chọn, và Sanitized Headers (thu gọn/mở rộng, đã qua Redactor).

## 4. Tab 3 — SQL EXPLAIN Tree (Bước 10)
- **Tách hoàn toàn khỏi `.har`:** Không dính nhãn `slow-ecommerce.har` ở Tab 3. Nếu người dùng mới nạp `.har` ở Tab 1 mà chuyển sang Tab 3 thì hiện ô dán JSON `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)` riêng kèm nút **Load Sample: Slow SQL EXPLAIN** (`public/samples/slow-query-explain.json`).
- **Cây thực thi bằng React Flow (`@xyflow/react`):**
  - Tự động tính tọa độ cây cân đối theo chiều rộng nhánh con, hỗ trợ kéo pan/zoom, `Controls` và `fitView`.
  - Tô màu node theo kết quả Luật 4 (`SEQ_SCAN_HEAVY` đỏ kèm `%` thời gian, `ROW_EST_MISMATCH` vàng, node ổn/index xanh).
  - Bấm vào bất kỳ node nào trên cây để xem chi tiết ở cột **SQL Inspector** (Buffer hits, Disk reads, thanh so sánh Estimated vs Actual rows, và danh sách Rule Engine Findings của node đó).
- **Trạng thái lỗi:** Dán JSON sai/rỗng/sai schema hiện `StatusBanner` rõ lỗi (`EMPTY_INPUT`, `INVALID_JSON`, `INVALID_SCHEMA`, `TOO_LARGE`), không trắng trang.

## 5. Chế độ Local Live Stream (Bước 17)
- **Điều hướng trên Topbar:** Bộ chuyển chế độ `Public Analyzer` | `Local Live Stream` ngay trên Topbar. Khi chọn `Local Live Stream`, ẩn thanh 3 tab của Public Analyzer và hiển thị giao diện Live Stream.
- **Chống CORS & Mixed Content (Vercel HTTPS vs Localhost HTTP):**
  - Chỉ cho phép polling `GET http://127.0.0.1:3001/api/events` mỗi `1.5s` khi mở ứng dụng trên HTTP loopback (`http://localhost:*`, `http://127.0.0.1:*`, `http://[::1]:*`).
  - Khi mở trên Vercel / HTTPS: **không gọi `fetch` tới `localhost:3001`**, hiển thị banner **Chế độ Demo** kèm hướng dẫn 2 lệnh chạy local (`npm.cmd run collector` và `npm.cmd run dev`), nạp sẵn vài sự kiện mẫu và cho phép bấm **Simulate Live Request** chạy trực tiếp qua `redactTrace` + `runRules` ở trình duyệt.
- **Hành động & Bảng Live Stream:**
  - Nút **Pause / Resume Stream**, **Clear Feed** (gọi `DELETE /api/events` khi đang nối Collector), và **Simulate Live Request** (đẩy thật vào `POST /api/ingest` khi Collector đang chạy, hoặc tạo sự kiện demo cục bộ khi chưa bật Collector).
  - Bảng hiển thị `Time`, `Method`, `Route`, `Duration`, `SQL`, `Issue`, `Status`, có bộ lọc (`All`, `Issues`, `N+1 SQL`) và tìm kiếm route.
  - Bấm vào bất kỳ dòng nào sẽ mở **Span Inspector** bên phải (tái sử dụng `SpanInspector` của Tab 2 kèm mục **SQL Spans** đã chuẩn hóa).
- **Hộp Kết nối nhanh — Quick Connect Middleware (Bước 18):**
  - Panel thu gọn/mở rộng nằm trên bảng Live Request Stream, cung cấp sẵn 6 snippet copy-paste cho: **ASP.NET Core + EF Core**, **Next.js App Router**, **Express (Node.js)**, **FastAPI**, **Flask**, và **Spring Boot**.
  - Mọi snippet tuân thủ 3 quy tắc bắt buộc: (1) chỉ chạy khi bật môi trường DEV (`IsDevelopment` / `NODE_ENV=development` / `NETLENS_ENABLED=true` / `@Profile("dev")`), (2) **tuyệt đối không đọc/gửi `Authorization` hay `Cookie`**, (3) gửi non-blocking với timeout ngắn (`<= 500ms`) và nuốt lỗi khi Collector chưa chạy.
