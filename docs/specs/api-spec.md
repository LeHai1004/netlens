# Spec Bước 13 — API Route Handlers & Rà soát bảo mật 5 lớp

> Khóa đặc tả cho `POST /api/analyze`, `POST /api/snapshots`, `GET /api/snapshots/[id]`, `DELETE /api/snapshots/[id]` và helper dùng chung `src/lib/http.ts`.

## 1. Quy ước chung & Phòng thủ 5 lớp
- **Giới hạn dung lượng thực tế (stream byte counter):** Kiểm tra cả header `Content-Length` lẫn đếm byte UTF-8 thực khi đọc body (chống giả mạo `Content-Length` / `Transfer-Encoding: chunked`). Quá ngưỡng trả `413 Payload Too Large`.
- **Rate Limiting:** Gọi `checkRateLimit(bucket, clientIp)` (băm IP bằng `hashClientIp` + `RATE_LIMIT_SALT`, Upstash Redis ở Production / RAM fallback ở local). Vượt ngưỡng trả `429 Too Many Requests` kèm `Retry-After` và `X-RateLimit-*`.
- **Security Headers:** Mọi phản hồi API đính `Cache-Control: no-store` và `X-Content-Type-Options: nosniff`.
- **Che giấu lỗi nội bộ:** Không bao giờ trả stack trace, tên biến môi trường, hay lỗi SQL thô ra client.
- **Mã lỗi cấu hình vs nhà cung cấp:**
  - Thiếu `AI_API_KEY` hoặc `DATABASE_URL` → `503 Service Unavailable` (`SERVER_NOT_CONFIGURED`).
  - Lỗi từ nhà cung cấp AI (timeout, HTTP error, JSON hỏng) → `502 Bad Gateway` (`AI_PROVIDER_ERROR`).

## 2. `POST /api/analyze`
- **Giới hạn body:** `<= 8 KB` (`ANALYZE_MAX_BYTES`).
- **Rate limit:** bucket `'analyze'` (10 req / phút / hashed IP).
- **Validate:** `analyzeRequestSchema` (`{ summary: CompactAISummary, locale?: 'en' | 'vi' }`).
- **Re-scan Redactor server-side:** Chạy `redactUnknown(summary, DEFAULT_REDACTION_RULES)` trước khi gửi sang `analyzeWithAI` (chống bypass bằng `curl` gửi bí mật trong `summary`).
- **Response `200 OK`:** `{ diagnosis: AIDiagnosis }`.
- **Mã lỗi:** `400`, `413`, `429`, `502`, `503`.

## 3. `POST /api/snapshots`
- **Giới hạn body:** `<= 512 KB` (`SNAPSHOT_MAX_BYTES`).
- **Rate limit:** bucket `'snapshots'` (20 req / phút / hashed IP).
- **Validate:** `createSnapshotRequestSchema` (`kind`, `title <= 120`, `summaryStats`, `payload`, `aiResult?`, `ttlDays? 1..30` mặc định `14`).
- **Re-scan Redactor lần 2 bắt buộc ở server:**
  - Nếu `payload.kind === 'har'`: chạy `redactTrace(payload.spans, DEFAULT_REDACTION_RULES)` trước, sau đó chạy `redactUnknown` lên toàn bộ `title`, `payload`, `aiResult` với `DEFAULT_REDACTION_RULES`.
  - DB chỉ lưu dữ liệu sau khi re-scan xong.
- **Zero-Auth tokens:** Tạo `id = nanoid(10)`, `deleteToken` ngẫu nhiên 24 bytes base64url, lưu `deleteTokenHash = sha256(deleteToken)`, `expiresAt = computeExpiresAt(ttlDays)`.
- **Response `201 Created`:** `{ id, shareUrl, deleteToken, expiresAt, serverRedactedCount }`.
- **Mã lỗi:** `400`, `413`, `429`, `503`.

## 4. `GET /api/snapshots/[id]`
- **Validate `id`:** Khớp `/^[A-Za-z0-9_-]{10}$/`; sai trả `404` ngay không query DB.
- **Query:** `id = ? AND expires_at > NOW()`. Không tồn tại hoặc hết hạn trả `404`.
- **Response `200 OK`:** `{ id, kind, title, summaryStats, payload, aiResult, createdAt, expiresAt }`.
- **Cấm lộ bí mật:** TUYỆT ĐỐI không trả `deleteTokenHash`.

## 5. `DELETE /api/snapshots/[id]`
- **Validate `id`:** Khớp `/^[A-Za-z0-9_-]{10}$/`; sai trả `404`.
- **Đọc `deleteToken`:** Ưu tiên header `x-delete-token`; dự phòng JSON body `{ deleteToken }` (giới hạn `<= 2 KB`). **Cấm** đọc từ URL query để tránh lộ token vào server access log.
- **Kiểm tra quyền:** Không thấy snapshot hoặc đã hết hạn → `404`. Thiếu token hoặc `!verifyDeleteToken(rawToken, row.deleteTokenHash)` → `403 Forbidden`.
- **Response `200 OK`:** `{ deleted: true, id }`.
- **Mã lỗi:** `400` (JSON body hỏng khi gửi body), `403`, `404`, `503`.
