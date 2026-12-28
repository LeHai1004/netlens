---
trigger: always_on
description: Nhịp làm việc và cổng hỏi lại trước khi lập kế hoạch hoặc viết code trong NetLens
---

# Nhịp làm việc & Cổng xác nhận (Workflow Gate)

1. **Đọc trạng thái trước:** Đầu mỗi phiên đọc `docs/99-ghi-chu/tien-do-project.md` và `docs/HANDOFF.md` để xác định đúng bước hiện tại.
2. **Hỏi lại trước khi code:** Nếu bước sắp làm chưa có spec trong `docs/specs/` hoặc còn edge case/luồng nghiệp vụ chưa rõ, **bắt buộc hỏi lại ngắn gọn (kèm gợi ý)** để chốt spec trước khi viết code.
3. **Phạm vi nhỏ:** Mỗi lượt chỉ chốt và sửa/tạo **1–2 file** liên quan trực tiếp (ví dụ: module lõi + unit test tương ứng), không đẻ hàng loạt file ngoài phạm vi.
4. **Kiểm chứng bắt buộc:** Sau khi sửa code, chạy `npx.cmd tsc --noEmit` và `npx.cmd vitest run` (bằng PowerShell `npm.cmd` / `npx.cmd`) đảm bảo pass trước khi báo xong.
5. **Cập nhật bộ nhớ:** Cuối phiên hoặc khi xong bước, cập nhật lại `docs/99-ghi-chu/tien-do-project.md` và `docs/HANDOFF.md`.
