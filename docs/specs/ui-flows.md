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

## 3. Lưu ý tách Tab 3 (Bước 10 — nhắc sẵn)
- Không dính nhãn `slow-ecommerce.har` cho Tab 3 (SQL EXPLAIN Tree). Nếu người dùng mới nạp `.har` mà chuyển sang Tab 3 thì hiện ô dán JSON `EXPLAIN` riêng kèm nút *Load Sample: Slow SQL EXPLAIN*.
