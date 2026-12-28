# Spec Bước 04 — Redactor (`src/lib/core/redactor.ts`)

> Ranh giới: Pure TypeScript trong `src/lib/core/`, chỉ `import type` từ `./types`. Tuyệt đối không mutate đầu vào (immutable).

## 1. Function Contract
- `DEFAULT_REDACTION_RULES: RedactionRules` — mặc định bật cả 5 rule (`true`).
- `redactTrace(spans: TraceSpan[], rules: RedactionRules): RedactionResult`
  - Trả `{ sanitized, redactedCount, diffPreview }`.
  - Quét trên `span.route`, từng key-value trong `span.headers`, và `span.sqlSpans[].template`.
- `redactUnknown(value: unknown, rules: RedactionRules): { sanitized: unknown; redactedCount: number }`
  - Quét đệ quy mọi `string` / `array` / plain `object` (kể cả lồng 3+ tầng) để tái sử dụng cho re-scan server ở Bước 13 (`POST /api/snapshots`).

## 2. Quy tắc 5 Rule & Thứ tự ưu tiên
1. **Khớp tên Header trước (case-insensitive — che trọn giá trị header):**
   - `jwtBearer`: `authorization` → `<REDACTED_JWT>`
   - `cookies`: `cookie`, `set-cookie` → `<REDACTED_COOKIE>`
   - `apiKeys`: `x-api-key`, `x-auth-token` → `<REDACTED_API_KEY>`
2. **Query Params trong `span.route` (khi `queryParams: true`):**
   - Tên param chứa (không phân biệt hoa thường): `token`, `session`, `sig`, `key`, `secret`, `password`, `code`.
   - Thay **giá trị** bằng `<REDACTED_QUERY>`, giữ nguyên param thường (vd: `/orders?token=abc&page=2` → `/orders?token=<REDACTED_QUERY>&page=2`).
3. **Quét Regex nội dung** (cho các header còn lại, `route`, `sqlSpans[].template`, và mọi chuỗi trong `redactUnknown`):
   - `jwtBearer`: JWT 3 phần `eyJ... . ... . ...` → `<REDACTED_JWT>`
   - `apiKeys`: chuỗi bắt đầu bằng `sk_live_`, `sk_test_`, `AIza`, `ghp_`, `gho_`, `xoxb-` → `<REDACTED_API_KEY>`
   - `emailsPhones`: email chuẩn → `<REDACTED_EMAIL>`; SĐT VN (`0[35789]\d{8}`, `+84[35789]\d{8}`, có thể có khoảng trắng/dấu gạch ngang) → `<REDACTED_PHONE>`

## 3. Quy tắc đếm & Diff (`Before vs After`)
- **1 field bị sửa = 1 mục** trong `diffPreview` (`spanId`, `field` dạng `"route"` / `"headers.<name>"` / `"sqlSpans[i].template"`, `rule` là rule ưu tiên khớp đầu tiên, `before`, `after`).
- `redactedCount = diffPreview.length` (tính động 100%, không fix cứng).

## 4. Các Edge Case bắt buộc có Unit Test (`tests/redactor.test.ts`)
1. **Immutability:** `spans` gốc, `headers` và `sqlSpans` không bị thay đổi sau khi gọi `redactTrace`.
2. **Toggle rule động:** Tắt hết 5 rule → `redactedCount === 0`, `diffPreview === []`; bật lẻ từng rule → chỉ che đúng nhóm đó.
3. **Header nhạy cảm:** `authorization: Bearer eyJ...` → `<REDACTED_JWT>`; `cookie` / `set-cookie` nhiều cặp `a=1; b=2` → `<REDACTED_COOKIE>`; `x-api-key` → `<REDACTED_API_KEY>`.
4. **Query Params hỗn hợp:** `/orders?token=abc&page=2&sig=xyz` → `/orders?token=<REDACTED_QUERY>&page=2&sig=<REDACTED_QUERY>` (tính 1 dòng diff cho `route`, giữ nguyên `page=2`).
5. **1 field khớp nhiều rule:** Vẫn ra đúng 1 dòng `diffPreview` với chuỗi `after` đã che sạch tất cả phần khớp.
6. **JSON lồng 3+ tầng (`redactUnknown`):** Che sạch email, SĐT, JWT, API key ở mọi cấp; an toàn với `null`, `number`, `boolean`, mảng rỗng.
7. **Tích hợp sample thật:** `parseHar(slow-ecommerce.har)` → `redactTrace(..., DEFAULT_REDACTION_RULES)` ra `redactedCount > 0` và không còn chuỗi bí mật thô trong `sanitized`.

## 5. Tiêu chí Done
- `src/lib/core/redactor.ts` pure TS, không import ngoài `./types`.
- `npx.cmd tsc --noEmit` exit `0` và `npx.cmd vitest run` pass toàn bộ `tests/redactor.test.ts`.
