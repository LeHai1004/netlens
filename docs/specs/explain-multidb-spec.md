# Spec Bước 18b — Multi-DB SQL Execution Plan (`explain-parser.ts`, `rules.ts`, Tab 3 UI)

> Ranh giới kiến trúc: `src/lib/core/explain-parser.ts` và `src/lib/core/rules.ts` là **Pure TypeScript** (0 import React/Next/Node/DOMParser/fetch). Toàn bộ quá trình parse JSON & XML chạy cục bộ 100% trong trình duyệt.

## 1. Mục tiêu
Mở rộng Tab 3 (`SQL EXPLAIN Tree`) từ chỉ đọc PostgreSQL JSON sang tự động nhận diện và chuẩn hóa **3 hệ quản trị CSDL phổ biến nhất** về chung cấu trúc cây `PlanNode`:
1. **PostgreSQL** — `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)` (`[{ "Plan": ... }]` hoặc `{ "Plan": ... }`).
2. **SQL Server / Azure SQL** — Execution Plan XML (`.sqlplan` từ SSMS `Ctrl+M` hoặc `SET STATISTICS XML ON`).
3. **MySQL / MariaDB** — `EXPLAIN FORMAT=JSON` (và `ANALYZE FORMAT=JSON` của MariaDB).

## 2. Hợp đồng dữ liệu (`src/lib/core/types.ts` & `src/lib/validation.ts`)
- Bổ sung kiểu `SqlExplainDialect = 'postgresql' | 'sqlserver' | 'mysql'`.
- Bổ sung trường tùy chọn `dialect?: SqlExplainDialect` vào `PlanNode` (giữ tương thích ngược 100% với snapshot cũ đã lưu trong PostgreSQL).
- Cập nhật `planNodeSchema` trong `src/lib/validation.ts` chấp nhận `dialect` tùy chọn.

## 3. Quy tắc Parse & Auto-Detect (`src/lib/core/explain-parser.ts`)
- Giới hạn an toàn chung: `MAX_EXPLAIN_BYTES = 5 * 1024 * 1024` (5 MB), `MAX_EXPLAIN_DEPTH = 64`, `MAX_PLAN_NODES = 2_000`, `MAX_XML_NODES = 10_000` (chống XML/JSON lồng sâu hoặc phình DOM).
- Tự động loại bỏ UTF-8 BOM (`\uFEFF`) đầu chuỗi trước khi nhận diện:
  1. **SQL Server XML (`dialect: 'sqlserver'`)**: chuỗi sau trim bắt đầu bằng `<`.
     - Dùng bộ XML parser Pure TS nội bộ (hỗ trợ `<?xml ...?>`, `<!-- ... -->`, `<![CDATA[...]]>`, namespace, thẻ tự đóng `/>`, thuộc tính `"` và `'`, giải mã entity cơ bản `&quot; &apos; &lt; &gt; &amp;`).
     - Tìm `<RelOp>` gốc (ưu tiên `<QueryPlan><RelOp>` hoặc `<RelOp>` cấp cao nhất có `EstimatedTotalSubtreeCost` lớn nhất nếu có nhiều statement).
     - Ánh xạ từng `<RelOp>`:
       - `nodeType`: thuộc tính `PhysicalOp` (fallback `LogicalOp`).
       - `relation`: lấy `Table` từ `<Object>` trực tiếp thuộc operator hiện tại (bỏ dấu `[` và `]`), không đi nhầm xuống `<RelOp>` con.
       - `estRows`: thuộc tính `EstimateRows`.
       - Nếu có `<RunTimeInformation>` (Actual Plan): gom tất cả `<RunTimeCountersPerThread>` → `actualRows = sum(ActualRows)`, `actualTimeMs = max(ActualElapsedms)`, `bufferHits = sum(ActualLogicalReads)`, `diskReads = sum(ActualPhysicalReads + ActualReadAheads)`, và nếu `sum(ActualRowsRead) > actualRows` thì `rowsRemoved = sum(ActualRowsRead) - actualRows`.
       - Nếu không có `<RunTimeInformation>` (Estimated Plan): `actualRows = estRows`, `actualTimeMs = EstimatedTotalSubtreeCost` (quy về số dương) để giữ được tỷ trọng tương đối mà không báo giả `ROW_EST_MISMATCH`.
       - `children`: mọi `<RelOp>` con trực tiếp dưới nhánh operator của node hiện tại.
  2. **MySQL / MariaDB JSON (`dialect: 'mysql'`)**: JSON object có khóa `query_block`.
     - Chuẩn hóa các wrapper (`ordering_operation`, `grouping_operation`, `duplicates_removal`, `union_result`, `nested_loop`) và node `table`:
       - `access_type = 'ALL'` → `Full Table Scan (ALL)`.
       - `access_type = 'index'` → `Full Index Scan (index)`.
       - `access_type = 'range'` → `Index Range Scan (range)`.
       - `access_type` dạng `ref`/`eq_ref`/`const`/`system`/`ref_or_null`/`unique_subquery`/`index_subquery` → `Index Lookup (<access_type>)`.
       - `relation`: `table_name`.
       - `estRows`: `rows_examined_per_scan ?? rows ?? 0`.
       - `actualRows`: ưu tiên `r_rows` (MariaDB ANALYZE); nếu là MySQL `EXPLAIN` ước lượng (không có `r_rows`) thì đặt bằng `estRows = Math.round(rowsExamined * filtered / 100)` kèm `isEstimated: true` để tránh báo giả `ROW_EST_MISMATCH` ở bảng `eq_ref`.
       - `rowsRemoved`: nếu `estRows > actualRows` tính `Math.round(estRows - actualRows)` (hoặc theo `r_filtered` nếu có).
       - `actualTimeMs`: ưu tiên `r_total_time_ms` (MariaDB ANALYZE), fallback tổng `read_cost + eval_cost` / `prefix_cost` / `query_cost` (hỗ trợ cả chuỗi số như `"12840.50"` của MySQL 8).
       - `children`: đệ quy `nested_loop`, `materialized_from_subquery.query_block`, `attached_subqueries[].query_block`.
  3. **PostgreSQL JSON (`dialect: 'postgresql'`)**: giữ nguyên hành vi cũ cho `[ { Plan } ]` và `{ Plan }`, gắn `dialect: 'postgresql'`.

## 4. Luật Rule Engine (`src/lib/core/rules.ts`)
- Mở rộng Luật 4 (`SEQ_SCAN_HEAVY`) khớp đầy đủ các toán tử full-scan tương đương của 3 DB:
  - PostgreSQL: `Seq Scan`, `Parallel Seq Scan`
  - SQL Server: `Table Scan`, `Clustered Index Scan`
  - MySQL / MariaDB: `Full Table Scan (ALL)`, `Full Index Scan (index)`
- Giữ nguyên điều kiện ngưỡng (`actualTimeMs / rootTimeMs >= 0.3` VÀ `rowsRemoved > 1000`) và giữ nguyên Luật `ROW_EST_MISMATCH` (`>= 10x`, chống chia 0).

## 5. Giao diện Tab 3 (`SqlTreeView.tsx` & `useSqlExplain.ts`)
- Hỗ trợ cả **dán text (JSON/XML)** và **kéo-thả / chọn file (`.json`, `.sqlplan`, `.xml`, tối đa 5 MB)**.
- Cung cấp **3 nút nạp mẫu nhanh**: PostgreSQL (`slow-query-explain.json`), SQL Server (`sqlserver-slow-plan.sqlplan`), MySQL (`mysql-slow-explain.json`).
- Hiển thị **badge hệ DB nhận diện được** (`PostgreSQL` / `SQL Server` / `MySQL / MariaDB`) khi đang mở cây thực thi.
- Sửa thông báo lỗi riêng cho Tab 3 (`dict.sqlTree.errors`) để không hiển thị nhầm chuỗi lỗi `.har`.
- Không đánh nhãn xanh `Indexed Access` cho `Clustered Index Scan` hay `Full Index Scan`.

## 6. Tiêu chí Done
- Pure TS 100% trong `src/lib/core/`.
- Unit test phủ đủ PostgreSQL, SQL Server (Actual + Estimated + malformed XML + depth/size guard), MySQL/MariaDB JSON và Rule 4 trên cả 3 hệ DB.
- `npx.cmd tsc --noEmit`, `npm.cmd run typecheck:collector`, `npm.cmd run lint`, `npx.cmd vitest run` và `npm.cmd run build` đều exit `0`.
