---
trigger: always_on
description: Quy ước nhánh Git, cổng kiểm chứng trước khi commit/merge và quy tắc push/deploy Vercel cho NetLens
---

# Quy trình Git & Kiểm chứng (Git Workflow)

1. **Phân tầng nhánh:**
   - `main`: Chỉ chứa bản ổn định để deploy Vercel Production. Không code trực tiếp trên `main`.
   - `develop`: Nhánh tích hợp chính (Vercel Preview).
   - `feat/step-XX-<ten-ngan>` (vd: `feat/step-04-redactor`): Mỗi bước tách nhánh mới từ `develop`.
2. **Cổng chất lượng trước khi commit/merge:** Bắt buộc chạy `npx.cmd tsc --noEmit` và `npx.cmd vitest run`; chạy thêm `npm.cmd run build` khi có thay đổi trong `src/app/`, `src/components/`, `src/workers/` hoặc file cấu hình.
3. **Commit gọn & chuẩn:** Dùng Conventional Commits (`feat(core): ...`, `test(core): ...`, `docs: ...`, `fix(ui): ...`).
4. **Quyền duyệt của người dùng:** AI **không** tự ý `git push`, merge vào `develop`/`main`, hay xóa nhánh nếu người dùng chưa xác nhận sau khi xem thay đổi.
