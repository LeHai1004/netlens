---
trigger: model_decision
description: Quy tắc đặt tài liệu, spec, ghi chú tiến độ và file bàn giao trong thư mục docs/ của NetLens
---

# Quy tắc đặt tài liệu (`docs/`)

- Mọi spec ngắn viết tay trước khi code (ví dụ `redactor-spec.md`), tài liệu bàn giao (`HANDOFF.md`) và tiến độ dự án đặt trong `docs/`.
- Tiến độ dự án luôn cập nhật tại `docs/99-ghi-chu/tien-do-project.md`.
- Bàn giao giữa các phiên Antigravity/Codex luôn cập nhật tại `docs/HANDOFF.md`.
- `docs/references/` chỉ chứa tài liệu tham khảo gốc (`.docx`, `figma-ui/`). Tuyệt đối không xóa/sửa nội dung trong `docs/references/figma-ui/` và không chạy Vite app bên trong đó làm app chính.
