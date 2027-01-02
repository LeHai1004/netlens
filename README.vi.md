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

[English](./README.md) · **Tiếng Việt** · [Trang chủ Demo](https://netlens-three.vercel.app) · [Mở Web App](https://netlens-three.vercel.app/app) · [Hướng dẫn sử dụng](./docs/USER_GUIDE.md) · [Bảo mật](./SECURITY.md)

<br />

<a href="https://netlens-three.vercel.app/demo/netlens-demo.mp4">
  <img src="./public/demo/showcase-intro.jpg" alt="Video giới thiệu NetLens 25 giây — Bấm để xem bản 1080p 60fps" width="880" />
</a>

<sub>▶ <b><a href="https://netlens-three.vercel.app/demo/netlens-demo.mp4">Xem Video Giới thiệu 25 giây (1080p · 60fps · Nhạc nền Lo-fi)</a></b> — hoặc mở <a href="https://netlens-three.vercel.app">trang Landing tương tác</a> và bấm nút <b>Xem video 25s</b>.</sub>

</div>

---

## Mục lục & Hướng dẫn nhanh

| Chủ đề | Liên kết nhanh |
| :--- | :--- |
| **Bắt đầu nhanh** | [Mở Web App (`/app`)](https://netlens-three.vercel.app/app) · [Chạy cục bộ](#cài-đặt--chạy-cục-bộ) · [Cách xuất file `.har`](./docs/USER_GUIDE.md#1-export--inspect-chrome-devtools-har-files) |
| **Từng lớp tính năng** | [Lá chắn Bảo mật](#1-lá-chắn-bảo-mật-privacy-redaction-proof) · [Biểu đồ Waterfall & N+1](#2-biểu-đồ-waterfall--rule-engine-2-tầng) · [Cây SQL 4 Hệ CSDL](#3-cây-sql-explain-đa-hệ-4-engines) |
| **Bắt log dev thực chiến** | [Local Collector (`127.0.0.1:3001`)](./docs/USER_GUIDE.md#3-local-live-stream--6-backend-middleware-snippets) · [6 Snippet Middleware Backend](./docs/USER_GUIDE.md#connect-your-backend-dev-only) |
| **Bảo mật & Mã nguồn mở** | [Chính sách Bảo mật](./SECURITY.md) · [Hướng dẫn Đóng góp](./CONTRIBUTING.md) · [Giấy phép MIT](./LICENSE) |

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

## Bên trong NetLens

### 1. Lá chắn Bảo mật (Privacy Redaction Proof)

Đọc file `.har` tối đa `30 MB` ngoài main thread, tự động che sạch **JWT/Bearer, Cookie phiên, Header API/CSRF/Session, Email/SĐT và Query/`#fragment` nhạy cảm**—kèm bảng đối chiếu **Trước vs Sau** trực quan và nút **Sao chép JSON an toàn**.

<p align="center">
  <img src="./public/demo/netlens-demo-poster.jpg" alt="Lá chắn Bảo mật NetLens — Đối chiếu che bí mật Trước và Sau" width="840" />
</p>

### 2. Biểu đồ Waterfall & Rule Engine 2 tầng

Thẻ KPI tính động, phân rã độ trễ 4 pha (`DNS`, `Connect`, `TTFB`, `Download`) và bộ luật xác định tự động bắt lỗi **N+1 SQL**, **Gọi API trùng lặp**, **Payload nặng (>300 KB)** và **Server TTFB chậm (>500 ms)** kèm chẩn đoán hướng sửa song ngữ Anh/Việt ngay tại máy.

<p align="center">
  <img src="./public/demo/showcase-waterfall.jpg" alt="Biểu đồ HTTP Waterfall và phát hiện lỗi N+1 SQL của NetLens" width="840" />
</p>

### 3. Cây SQL EXPLAIN Đa hệ (4 Engines)

Bộ phân tích Pure TypeScript + cây React Flow tương tác hỗ trợ sẵn **4 hệ cơ sở dữ liệu**. Mọi điểm nghẽn quét toàn bảng (`Seq / Table Scan`) và lệch ước lượng dòng (`>= 10x`) đều tự động bật cảnh báo đỏ.

<p align="center">
  <img src="./public/demo/showcase-sql-tree.jpg" alt="Cây thực thi SQL EXPLAIN đa hệ cho PostgreSQL, SQL Server, MySQL và SQLite" width="840" />
</p>

| Hệ CSDL | Lệnh xuất kế hoạch thực thi |
| :--- | :--- |
| **PostgreSQL** | `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) SELECT ...;` |
| **SQL Server (SSMS)** | `Ctrl+M` → **Save Execution Plan As... (`.sqlplan`)** hoặc `SET STATISTICS XML ON;` |
| **MySQL / MariaDB** | `EXPLAIN FORMAT=JSON SELECT ...;` |
| **SQLite** | `EXPLAIN QUERY PLAN SELECT ...;` (JSON rows, cây CLI hoặc bảng pipe) |

> Xem thêm hướng dẫn chi tiết từng bước tại [docs/USER_GUIDE.md](./docs/USER_GUIDE.md).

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

### 2. Bật Local Live Stream (Không cần clone repo — Tải 1 file `.exe`)

Bạn **không cần** clone repo hay cài Node.js để dùng Live Stream trực tiếp trên `https://netlens-three.vercel.app/app?mode=live`:

- **Windows:** Tải [`netlens-collector-win-x64.exe`](https://github.com/LeHai1004/netlens/releases/latest/download/netlens-collector-win-x64.exe) ở mục GitHub Releases rồi click đúp chạy. Agent tự bật cổng `127.0.0.1:3001` và mở thẳng trang Live Stream (Chrome / Edge / Firefox).
- **macOS / Linux:** Tải 1 file [`netlens-collector.cjs`](https://github.com/LeHai1004/netlens/releases/latest/download/netlens-collector.cjs) và chạy `node netlens-collector.cjs`.
- **Chạy từ mã nguồn (Node.js 24+):** Chạy `npm.cmd run collector` ở terminal thứ hai.

Chuyển chế độ trên thanh trên cùng sang **Live Stream Cục bộ** và sao chép đoạn middleware cho backend của bạn (**ASP.NET Core + EF Core**, **Next.js**, **Express**, **FastAPI**, **Flask**, **Spring Boot**) trong khung **Kết nối nhanh Middleware**.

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
