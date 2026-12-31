# Spec Local Collector — NetLens (`collector/server.ts`, Bước 16)

> Đặc tả kỹ thuật đã chốt cho máy chủ thu thập log cục bộ (Phase 4 — Bước 16). **CHỈ chạy trên máy cá nhân (`127.0.0.1:3001`), KHÔNG deploy lên Vercel.**

## 1. Mục tiêu & Ranh giới
- Nhận sự kiện HTTP + SQL từ middleware dev (Next.js, Flask, ASP.NET...) qua `POST /api/ingest`.
- Tự động che bí mật ngay khi nhận (`redactTrace` từ `src/lib/core/redactor.ts`) và chấm lỗi xác định (`runRules` từ `src/lib/core/rules.ts`).
- Lưu tối đa **200 sự kiện gần nhất** trong RAM (Ring Buffer FIFO) — tắt terminal là sạch dữ liệu, không ghi ổ đĩa hay DB.
- Phục vụ UI Local Live Stream (Bước 17) polling mỗi 1.5s qua `GET /api/events` và xóa nhanh qua `DELETE /api/events`.
- **Runtime:** Node `v24+` thuần (`node collector/server.ts`) dùng `node:http`, **0 dependency mới**. Script chạy: `npm.cmd run collector`.
- **Tách khỏi Vercel:** Thư mục `collector/` đã được loại khỏi `.vercelignore`, `tsconfig.json` chính và `eslint.config.mjs`; dùng `collector/tsconfig.json` riêng để typecheck độc lập.

## 2. Cấu hình & Bảo mật
| Hạng mục | Quy định bắt buộc |
| :--- | :--- |
| Bind Host / Port | Mặc định `127.0.0.1:3001` (ghi đè qua `COLLECTOR_HOST`, `COLLECTOR_PORT`). Chỉ chấp nhận loopback (`127.0.0.1`, `localhost`, `::1`) để tránh lộ ra mạng LAN. |
| Chống DNS Rebinding | Kiểm tra `Host` header (nếu có): chỉ cho phép `127.0.0.1`, `localhost`, `[::1]` (và khớp cổng đang mở); từ chối `403 Forbidden` nếu nhận domain lạ. |
| CORS Allowlist | Mặc định chỉ cho `http://localhost:3000` và `http://127.0.0.1:3000` (tùy biến qua `COLLECTOR_ALLOWED_ORIGINS`, phân tách bằng dấu phẩy). Request có `Origin` ngoài allowlist (kể cả rỗng) bị từ chối `403 Forbidden`. Request server-to-server không có `Origin` vẫn đi qua bình thường. |
| Giới hạn kích thước | `POST /api/ingest` giới hạn body **<= 64 KB (`65,536 bytes`)**, đếm byte thực tế trên luồng đọc; vượt trần hủy đọc, trả `413 Payload Too Large` kèm `Connection: close` và đóng kết nối. |
| Content-Type | `POST /api/ingest` yêu cầu media type chính đúng `application/json`; sai trả `415 Unsupported Media Type`. |
| Lọc bí mật 2 tầng | (1) Xóa thẳng các header bị cấm (`authorization`, `proxy-authorization`, `cookie`, `set-cookie`, `x-api-key`, `x-auth-token`) nếu middleware lỡ gửi. (2) Chạy `redactTrace([span], DEFAULT_REDACTION_RULES)` để che query nhạy cảm, JWT, API key, email/SĐT trong `route`, `headers`, và `sqlSpans[].template`. |
| Security Headers | Mọi response gắn `Cache-Control: no-store`, `X-Content-Type-Options: nosniff`, `Vary: Origin`. |

## 3. Hợp đồng API

### `GET /health`
- **Response `200`:**
```json
{
  "status": "ok",
  "service": "netlens-collector",
  "host": "127.0.0.1",
  "port": 3001,
  "buffered": 12,
  "maxBuffer": 200,
  "uptimeSec": 45
}
```

### `POST /api/ingest`
- **Request JSON (validate bằng Zod):**
```json
{
  "method": "GET",
  "route": "/orders?token=secret123&page=2",
  "status": 200,
  "durationMs": 1240,
  "payloadBytes": 28200,
  "ttfbMs": 1198,
  "timestamp": 1735600000000,
  "headers": {
    "content-type": "application/json"
  },
  "sqlLogs": [
    { "template": "SELECT name FROM customers WHERE id = 42", "durationMs": 18, "count": 1 }
  ]
}
```
  - Bắt buộc: `method` (chuỗi 1–16 ký tự, chuẩn hóa in hoa), `route` (1–2048 ký tự), `status` (`100..599`), `durationMs` (`0..3_600_000`).
  - Tùy chọn: `payloadBytes` (mặc định `0`), `ttfbMs` (mặc định `durationMs`), `timestamp` (epoch ms hoặc ISO string, mặc định `Date.now()`), `headers` (tối đa 50 cặp key-value), `sqlLogs` (tối đa 200 mục; mỗi mục nhận `template` hoặc `sql`, `durationMs >= 0`, `count >= 1` mặc định `1`), `sqlCount` (tùy chọn nếu middleware chỉ gửi tổng số query).
- **Xử lý:**
  1. Chuẩn hóa SQL bằng `normalizeSqlTemplate` (từ `src/lib/core/rules.ts`) và dựng `TraceSpan`.
  2. Chạy `redactTrace([span], DEFAULT_REDACTION_RULES)`.
  3. Đẩy vào Ring Buffer (tối đa 200 mục, FIFO bỏ mục cũ nhất).
  4. Chạy `runRules` trên cửa sổ các event trong buffer để gắn `findings` (`N_PLUS_ONE_SQL`, `DUPLICATE_CALL`, `HEAVY_PAYLOAD`, `SLOW_SERVER`) và cờ `hasNPlusOne`.
- **Response `201`:** `{ "ok": true, "event": LiveEvent }` (chỉ trả bản đã redact sạch).
- **Mã lỗi:** `400` (JSON/schema sai), `403` (Origin bị chặn), `413` (`> 64 KB`), `415` (sai `Content-Type`).

### `GET /api/events`
- **Query tùy chọn:**
  - `since`: số nguyên `>= 0` — chỉ trả các event có `seq > since`.
  - `limit`: số nguyên `1..200` (mặc định `200`).
- **Response `200`:**
```json
{
  "events": [/* LiveEvent[], sắp xếp mới nhất trước (seq giảm dần) */],
  "count": 12,
  "totalBuffered": 12,
  "latestSeq": 12,
  "maxBuffer": 200,
  "updatedAt": "2026-12-31T08:00:00.000Z"
}
```

### `DELETE /api/events`
- Xóa toàn bộ sự kiện trong Ring Buffer (giữ `seq` tiếp tục tăng để UI không trùng khóa).
- **Response `200`:** `{ "ok": true, "cleared": 12, "latestSeq": 12 }`.

## 4. Cấu trúc `LiveEvent`
```ts
export interface LiveEvent {
  seq: number;
  id: string;
  receivedAt: string;
  span: TraceSpan;        // đã qua Redactor
  sqlCount: number;       // tổng số lần chạy SQL
  redactedCount: number;  // số field đã bị che khi ingest
  findings: Finding[];    // các lỗi Rule Engine khớp với event này
  hasNPlusOne: boolean;   // true nếu có finding ruleId === 'N_PLUS_ONE_SQL'
}
```
