# Spec Luồng Giao Diện — NetLens UI Flows (Phase 1–2)

> Tài liệu khóa các quyết định UX đã chốt qua `/grill-me` cho Bước 7 (Tab 1) và các tab tiếp theo. Tham khảo màu sắc/layout dark developer UI từ `docs/references/figma-ui/`.

## 1. Quy ước chung
- **Ngôn ngữ `EN / VI`:** Nút toggle gọn trên Topbar (mặc định `EN`, lưu `localStorage`), dùng từ điển nhẹ `src/lib/i18n.ts` (0 thư viện ngoài, không đổi URL).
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
