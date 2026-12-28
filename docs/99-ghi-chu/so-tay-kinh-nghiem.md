# Sổ tay kinh nghiệm (NetLens & các dự án vibe code)

> Lưu lại lỗi gặp phải, quyết định kỹ thuật và mẹo setup để tái sử dụng cho các dự án sau.

## 1. Mẫu ghi nhận khi gặp lỗi mới

| Ngày / Bước | Vấn đề | Nguyên nhân | Cách xử lý |
| :--- | :--- | :--- | :--- |
| `YYYY-MM-DD / Bước X` | Mô tả ngắn lỗi hoặc cảnh báo | Nguyên nhân gốc | Cách sửa dứt điểm / lý do tạm bỏ qua |

## 2. Kinh nghiệm đã gặp ở NetLens (tới hết Bước 2)

| Ngày / Bước | Vấn đề | Nguyên nhân | Cách xử lý |
| :--- | :--- | :--- | :--- |
| Setup / Bước 1 | Lệnh `npm` / `npx` dễ vướng chính sách script trên Windows PowerShell | PowerShell `LocalMachine: Restricted` chặn wrapper `.ps1` | Luôn dùng `npm.cmd` và `npx.cmd` thay cho `npm` / `npx`. |
| Setup | Nguy cơ xung đột khi trộn UI mẫu với app chính | Bản xuất từ Figma Make dùng Vite/React riêng | Để riêng vào `docs/references/figma-ui/` chỉ để tham khảo UI/CSS/màu sắc; không giải nén đè ra thư mục gốc Next.js. |
| Setup | Luật agent bị trùng lặp hoặc mâu thuẫn giữa các công cụ | Dùng nhiều file hướng dẫn giống nhau ở root | Chỉ giữ `AGENTS.md` làm bộ nhớ chung; không tạo `GEMINI.md` trùng. Tách riêng cấu hình `.agents/` (Antigravity) và `.codex/` (Codex). |
| Bước 1–2 | Cảnh báo vàng `@theme` ở `globals.css` (Tailwind 4) và `esModuleInterop` ở `tsconfig.json` | Linter/IDE báo cảnh báo hiển thị dù trình biên dịch chấp nhận | Chưa cần sửa vội khi `npx.cmd tsc --noEmit` và `npm.cmd run build` vẫn qua (`exit 0`). |
| Bước 1–2 | Trạng thái bàn giao dễ bị lệch sau mỗi bước | Chỉ sửa code mà quên cập nhật tài liệu tiến độ | Khi xong một bước, cập nhật đồng bộ cả `docs/99-ghi-chu/tien-do-project.md` và `docs/HANDOFF.md` trước khi commit. |

## 3. Mẫu prompt ngắn khi chưa rành code
- Dùng khung 3 dòng: **Mục tiêu** (ghi rõ số bước trong bảng tiến độ + khóa *"chưa sửa code, chưa commit"*) → **Chỉ file cần đọc** (`AGENTS.md`, file kiểu dữ liệu, blueprint `.md` đã trích từ Word) → **Yêu cầu** giải thích kế hoạch bằng tiếng Việt dễ hiểu rồi chờ duyệt.

## 4. Cách đọc hiểu code ngược từ agent
- Sau mỗi file mới, hỏi 3 câu:
  1. File này làm nhiệm vụ gì?
  2. Đầu vào là gì / trả về gì?
  3. Giải thích đoạn khó nhất bằng ví dụ đời thường.

## 5. Quy tắc setup skill & Git flow cho dự án sau
- **Bộ tài liệu & skill gọn cần tái sử dụng:** `AGENTS.md`, `HANDOFF.md`, `tien-do-project.md`, `so-tay-kinh-nghiem.md`, blueprint `.md` trích từ Word, và 6 skill (`codebase-design`, `diagnosing-bugs`, `handoff`, `impeccable`, `simplify-codebase`, `test-value`).
- **Git flow (sẽ bổ sung vào `AGENTS.md` khi cần):** Cho agent tự tạo nhánh `feat/...` và tự `commit` sau khi chạy test/kiểm tra kiểu qua; **bắt buộc hỏi người dùng duyệt trước khi `merge` vào `develop`/`main` hoặc `push` lên GitHub**. Không bao giờ tự `push` thẳng lên `main`.
