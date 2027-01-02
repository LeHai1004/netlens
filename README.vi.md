<div align="center">

# NetLens

**Công cụ Phân tích Hiệu năng HAR & Đa hệ SQL Ưu tiên Cục bộ (Local-First)**

*70% Engine xác định chạy cục bộ (Web Worker) + 30% AI chẩn đoán siêu gọn (~180 tokens)*

[![CI](https://github.com/LeHai1004/netlens/actions/workflows/ci.yml/badge.svg)](https://github.com/LeHai1004/netlens/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Next.js 16](https://img.shields.io/badge/Next.js-16.5-black?logo=next.js)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tests](https://img.shields.io/badge/Vitest-117%20passing-10b981?logo=vitest&logoColor=white)](#cổng-kiểm-chứng-chất-lượng)
[![Live Demo](https://img.shields.io/badge/Live%20Demo-Vercel-000000?logo=vercel)](https://netlens-three.vercel.app)

[English](./README.md) · **Tiếng Việt** · [Trang chủ Demo](https://netlens-three.vercel.app) · [Mở Web App](https://netlens-three.vercel.app/app) · [Chính sách Bảo mật](./SECURITY.md)

</div>

---

## Vì sao chọn NetLens?

File `.har` xuất từ Chrome DevTools và kế hoạch thực thi SQL (`EXPLAIN`) cực kỳ hữu ích khi debug API chậm, nhưng nếu tải trực tiếp lên các dịch vụ bên thứ ba sẽ rất dễ làm lộ **JWT, Cookie phiên đăng nhập, API Key và thông tin cá nhân (Email/SĐT)**.

**NetLens** xử lý **100% cục bộ ngay trong Web Worker của trình duyệt** (`0 byte` gửi lên mạng):
- Mở `F12 → tab Network` khi kéo thả file `.har`: bạn có thể tự kiểm chứng **không có bất kỳ request nào rời khỏi máy tính**.
- Nén file `.har` thô (`~45,000` tokens) xuống còn **`~180` tokens (`nhẹ hơn 99.6%`)** đã lọc sạch 2 tầng chỉ khi bạn chủ động bấm **Chẩn đoán AI**.

| Tiêu chí | Công cụ HAR / APM Cloud thông thường | NetLens (Ưu tiên cục bộ) |
| :--- | :--- | :--- |
| **An toàn bí mật** | Tải nguyên file `.har` chứa Cookie & JWT | **0 byte gửi đi** · che 5 nhóm bí mật + đối chiếu Trước/Sau |
| **Kế hoạch SQL** | Chỉ 1 hệ DB hoặc bắt gắn agent trả phí | **4 Hệ CSDL** (PostgreSQL, SQL Server, MySQL/MariaDB, SQLite) |
| **Đăng ký & Cài đặt** | Bắt đăng nhập & cấu hình token cloud | **Zero-Auth** · mở `/app` và thả file phân tích ngay |
| **Bắt N+1 dev local** | Cần tunnel ra ngoài hoặc SaaS key | Collector loopback `127.0.0.1:3001` + 6 snippet middleware dev |

---

## Tính năng nổi bật

| Phân hệ | Mô tả chi tiết |
| :--- | :--- |
| **1. Lá chắn Bảo mật (Privacy Redaction Proof)** | Đọc file `.har` tối đa `30 MB` ngoài main thread, tự che 5 nhóm bí mật (JWT/Bearer, Cookie, Header API/CSRF/Session, Email/SĐT, Query & `#fragment` nhạy cảm) và đối chiếu trực tiếp **Trước vs Sau** kèm nút **Sao chép JSON an toàn**. |
| **2. Biểu đồ Waterfall & Rule Engine 2 tầng** | Thẻ KPI tính động, phân rã độ trễ (`DNS`, `Connect`, `TTFB`, `Download`), tự động bắt lỗi **N+1 SQL**, **Gọi API trùng lặp**, **Payload nặng (>300 KB)** và **Server TTFB chậm (>500 ms)** kèm chẩn đoán cục bộ song ngữ Anh/Việt. |
| **3. Cây SQL EXPLAIN Đa hệ CSDL (4 Engines)** | Bộ phân tích Pure TypeScript + cây React Flow tương tác hỗ trợ **PostgreSQL** (`EXPLAIN ANALYZE FORMAT JSON`), **SQL Server** (`.sqlplan` XML / `SET STATISTICS XML ON`), **MySQL / MariaDB** (`EXPLAIN FORMAT=JSON`) và **SQLite** (`EXPLAIN QUERY PLAN` JSON/CLI/bảng). Tự bắt quét toàn bảng (`Seq/Table Scan`) và lệch ước lượng dòng (`>= 10x`). |
| **4. AI Chẩn đoán & Chia sẻ Snapshot Zero-Auth** | Nén các điểm nghẽn chính xuống `< 300 tokens` gửi qua AI Adapter hỗ trợ **Gemini / Groq / OpenRouter**. Chia sẻ bằng Capability URL `nanoid(10)` (`/s/[id]`), tự hết hạn (`1–30` ngày) và bảo vệ quyền xóa bằng `SHA-256` + `timingSafeEqual`. |
| **5. Local Live Stream Collector** | Máy chủ thu log chạy riêng trên `127.0.0.1:3001` (bộ đệm RAM 200 sự kiện, 0 thư viện ngoài, chống DNS rebinding & siết CORS) kèm sẵn middleware mẫu cho **ASP.NET Core + EF Core**, **Next.js**, **Express**, **FastAPI**, **Flask** và **Spring Boot**. |

---

## Cài đặt & Chạy cục bộ

### 1. Chạy Web App

```bash
git clone https://github.com/LeHai1004/netlens.git
cd netlens
npm install
cp .env.example .env.local
npm run dev
```

Mở `http://localhost:3000`. Dự án có sẵn nút nạp mẫu nhanh (`slow-ecommerce.har` và 4 file mẫu PostgreSQL, SQL Server, MySQL, SQLite) để trải nghiệm ngay mà không cần cấu hình DB hay AI key.

### 2. Bật Local Live Stream Collector (tùy chọn)

Mở terminal thứ hai (yêu cầu **Node.js 24+**):

```bash
npm run collector
```

Chuyển chế độ trên thanh trên cùng sang **Live Stream Cục bộ** và sao chép đoạn middleware cho backend của bạn trong khung **Kết nối nhanh Middleware**.

*(Trên Windows PowerShell, dùng `npm.cmd` và `npx.cmd` thay cho `npm` / `npx`.)*

---

## Cổng kiểm chứng chất lượng

```bash
npm run lint                # ESLint (0 errors, 0 warnings)
npx tsc --noEmit            # TypeScript strict (web app)
npm run typecheck:collector # TypeScript độc lập cho collector
npm test                    # Vitest (14 suites, 117 tests)
npm run build               # Next.js 16 Turbopack production build
```

---

## Đóng góp & Giấy phép

Mọi đóng góp đều được hoan nghênh! Vui lòng xem [CONTRIBUTING.md](./CONTRIBUTING.md), [CODE_OF_CONDUCT.md](./CODE_OF_CONDUCT.md) và [SECURITY.md](./SECURITY.md).

Phát hành theo giấy phép [MIT License](./LICENSE).
