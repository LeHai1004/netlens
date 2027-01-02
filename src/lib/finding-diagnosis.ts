import type { Finding } from './core/types';
import type { Locale } from './i18n';

export interface SqlContext {
  table?: string;
  filterColumn?: string;
}

export interface LocalFindingDiagnosis {
  title: string;
  why: string;
  impact: string;
  approach: string;
  copyText: string;
}

function readMetric(finding: Finding, key: string): number | undefined {
  const val = finding.metrics[key];
  return typeof val === 'number' && Number.isFinite(val) ? val : undefined;
}

function formatNumber(value: number): string {
  return Math.round(value).toLocaleString('en-US');
}

export function extractSqlContext(sampleSql?: string): SqlContext {
  if (!sampleSql) {
    return {};
  }

  const tableMatch = sampleSql.match(
    /\b(?:from|into|update)\s+(?:["`[]?[\w]+["`\]]?\.)?["`[]?([\w]+)["`\]]?/i
  );
  const filterMatch = sampleSql.match(
    /\bwhere\s+(?:not\s+)?(?:["`[]?[\w]+["`\]]?\.)?["`[]?([\w]+)["`\]]?\s*(?:=|in\b|is\b)/i
  );

  return {
    table: tableMatch?.[1],
    filterColumn: filterMatch?.[1],
  };
}

function buildCopyText(
  finding: Finding,
  locale: Locale,
  title: string,
  why: string,
  impact: string,
  approach: string
): string {
  const lines =
    locale === 'vi'
      ? [
          `[NetLens] ${finding.ruleId} (${finding.severity.toUpperCase()}) — ${title}`,
          `Mục tiêu: ${finding.target}`,
          `Giải thích: ${why}`,
          `Tác động: ${impact}`,
          `Hướng tiếp cận: ${approach}`,
        ]
      : [
          `[NetLens] ${finding.ruleId} (${finding.severity.toUpperCase()}) — ${title}`,
          `Target: ${finding.target}`,
          `Why: ${why}`,
          `Impact: ${impact}`,
          `Approach: ${approach}`,
        ];

  if (finding.sampleSql) {
    lines.push(`SQL: ${finding.sampleSql}`);
  }

  return lines.join('\n');
}

export function explainFinding(
  finding: Finding,
  locale: Locale
): LocalFindingDiagnosis {
  const isVi = locale === 'vi';

  switch (finding.ruleId) {
    case 'N_PLUS_ONE_SQL': {
      const count = readMetric(finding, 'count') ?? 0;
      const totalSqlMs = readMetric(finding, 'totalDurationMs') ?? 0;
      const spanMs = readMetric(finding, 'spanDurationMs') ?? 0;
      const { table, filterColumn } = extractSqlContext(finding.sampleSql);

      const title = isVi
        ? finding.severity === 'critical'
          ? 'Lỗi lặp truy vấn SQL (N+1)'
          : 'Nguy cơ N+1 SQL trên DB cục bộ'
        : finding.severity === 'critical'
          ? 'N+1 SQL Query Loop'
          : 'Potential N+1 SQL (Local DB)';

      const tablePhraseVi = table
        ? filterColumn
          ? ` trên bảng "${table}" (lọc theo cột "${filterColumn}")`
          : ` trên bảng "${table}"`
        : '';
      const tablePhraseEn = table
        ? filterColumn
          ? ` on table "${table}" (filtering by "${filterColumn}")`
          : ` on table "${table}"`
        : '';

      const timingPhraseVi =
        totalSqlMs > 0
          ? `tổng SQL ${formatNumber(totalSqlMs)}ms trong request ${formatNumber(spanMs)}ms`
          : `thời gian SQL ghi nhận 0ms trên DB local, tổng request ${formatNumber(spanMs)}ms`;
      const timingPhraseEn =
        totalSqlMs > 0
          ? `${formatNumber(totalSqlMs)}ms SQL total inside a ${formatNumber(spanMs)}ms request`
          : `SQL timing 0ms/unmeasured on local DB, total request ${formatNumber(spanMs)}ms`;

      const why = isVi
        ? `Trong 1 request duy nhất (${finding.target}), cùng một mẫu SQL${tablePhraseVi} bị chạy lặp ${count} lần theo dạng O(N) — thường do gọi DB bên trong vòng lặp for/map (${timingPhraseVi}).`
        : `Within a single request (${finding.target}), the same SQL template${tablePhraseEn} executed ${count} times in an O(N) pattern — typically caused by querying inside a loop (${timingPhraseEn}).`;

      const impact = isVi
        ? 'Trên DB local ít dữ liệu có thể chưa chậm rõ rệt, nhưng khi danh sách tăng lên 500–1.000 mục hoặc qua Cloud DB (20–50ms/lượt), thời gian phản hồi sẽ phình thành nhiều giây và dễ cạn connection pool.'
        : 'It may feel fast on a tiny local DB, but at 500–1,000 items or over a Cloud DB (20–50ms/round-trip) latency multiplies into seconds and exhausts the connection pool.';

      const filterHint = filterColumn
        ? `WHERE ${filterColumn} IN (...)`
        : 'WHERE ... IN (...)';
      const approach = isVi
        ? `Gom truy vấn ra ngoài vòng lặp thành 1 lệnh JOIN hoặc ${filterHint} (hoặc dùng eager-load / DataLoader của ORM đang dùng).`
        : `Batch the query outside the loop using a single JOIN or ${filterHint} (or your ORM's eager-loading / DataLoader).`;

      return {
        title,
        why,
        impact,
        approach,
        copyText: buildCopyText(finding, locale, title, why, impact, approach),
      };
    }

    case 'DUPLICATE_CALL': {
      const count = readMetric(finding, 'count') ?? 0;
      const windowMs = readMetric(finding, 'windowMs') ?? 0;
      const totalMs = readMetric(finding, 'totalDurationMs') ?? 0;

      const title = isVi ? 'Gọi trùng API liên tiếp' : 'Duplicate API Calls';
      const why = isVi
        ? `Endpoint ${finding.target} bị gọi lặp ${count} lần chỉ trong ${formatNumber(windowMs)}ms (tổng thời gian xử lý ${formatNumber(totalMs)}ms) — thường do re-render React, thiếu dependency/cache hoặc nhiều widget gọi trùng cùng lúc.`
        : `Endpoint ${finding.target} was called ${count} times within ${formatNumber(windowMs)}ms (${formatNumber(totalMs)}ms combined) — commonly triggered by component re-renders, uncached mounts, or concurrent widgets.`;
      const impact = isVi
        ? 'Lãng phí băng thông, tăng tải CPU/DB gấp nhiều lần cho cùng một dữ liệu và dễ gây race condition trên giao diện.'
        : 'Wastes network bandwidth, multiplies backend/DB load for identical data, and risks UI race conditions.';
      const approach = isVi
        ? 'Dùng bộ nhớ đệm / dedupe request (SWR, TanStack Query, in-flight Map) hoặc gom lời gọi lên tầng cha thay vì gọi lại ở từng component.'
        : 'Deduplicate/cache in-flight requests (e.g. TanStack Query, SWR, or a shared promise cache) or lift the fetch to a common parent.';

      return {
        title,
        why,
        impact,
        approach,
        copyText: buildCopyText(finding, locale, title, why, impact, approach),
      };
    }

    case 'HEAVY_PAYLOAD': {
      const bytes = readMetric(finding, 'payloadBytes') ?? 0;
      const kb = (bytes / 1024).toFixed(1);

      const title = isVi
        ? 'Dung lượng phản hồi quá lớn'
        : 'Heavy Response Payload';
      const why = isVi
        ? `Request ${finding.target} trả về ${kb} KB, vượt ngưỡng khuyến nghị 300 KB — thường do trả nguyên bảng (SELECT *), thiếu phân trang hoặc chưa bật nén gzip/brotli.`
        : `Request ${finding.target} returned ${kb} KB, exceeding the 300 KB budget — often from returning unpaginated lists, extra columns, or uncompressed JSON.`;
      const impact = isVi
        ? 'Làm chậm thời gian tải trên mạng di động, tốn RAM trình duyệt khi JSON.parse và chặn luồng render giao diện.'
        : 'Slows down downloads on mobile networks, spikes browser memory during JSON.parse, and delays rendering.';
      const approach = isVi
        ? 'Thêm phân trang (limit/cursor), chỉ select đúng các cột UI cần dùng và bật nén gzip/brotli ở tầng HTTP.'
        : 'Add pagination (cursor/limit), project only the fields the UI needs, and ensure gzip/brotli compression is enabled.';

      return {
        title,
        why,
        impact,
        approach,
        copyText: buildCopyText(finding, locale, title, why, impact, approach),
      };
    }

    case 'SLOW_SERVER': {
      const ttfbMs = readMetric(finding, 'ttfbMs') ?? 0;
      const durationMs = readMetric(finding, 'durationMs') ?? ttfbMs;

      const title = isVi
        ? 'Server phản hồi chậm (TTFB cao)'
        : 'Slow Server Response (High TTFB)';
      const why = isVi
        ? `Thời gian chờ byte đầu tiên (TTFB) của ${finding.target} đạt ${formatNumber(ttfbMs)}ms (tổng ${formatNumber(durationMs)}ms), vượt ngưỡng 500ms — điểm nghẽn nằm ở xử lý backend, truy vấn DB hoặc gọi dịch vụ ngoài đồng bộ.`
        : `Time to First Byte (TTFB) for ${finding.target} reached ${formatNumber(ttfbMs)}ms (${formatNumber(durationMs)}ms total), exceeding 500ms — the bottleneck is in backend compute, DB queries, or upstream calls.`;
      const impact = isVi
        ? 'Người dùng cảm nhận rõ trang bị khựng/đứng chờ trước khi dữ liệu bắt đầu tải về, ảnh hưởng trực tiếp trải nghiệm và SEO.'
        : 'Users experience noticeable waiting before content begins streaming, degrading perceived speed and throughput.';
      const approach = isVi
        ? 'Kiểm tra danh sách SQL bên dưới (hoặc chạy EXPLAIN ở Tab 3), song song hóa các lời gọi độc lập (Promise.all) và cache dữ liệu ít đổi.'
        : 'Inspect the SQL queries below (or profile the query in the SQL EXPLAIN tab), parallelize independent I/O, and cache hot reads.';

      return {
        title,
        why,
        impact,
        approach,
        copyText: buildCopyText(finding, locale, title, why, impact, approach),
      };
    }

    case 'SEQ_SCAN_HEAVY': {
      const sharePct = readMetric(finding, 'sharePct') ?? 0;
      const rowsRemoved = readMetric(finding, 'rowsRemoved') ?? 0;
      const isSqlitePlan = readMetric(finding, 'isSqlitePlan') === 1;
      const isCritical = finding.severity === 'critical';

      if (isSqlitePlan) {
        const isAutoIndex = finding.target
          .toLowerCase()
          .includes('automatic index');
        const title = isVi
          ? isAutoIndex
            ? 'SQLite tạo Automatic Index tạm thời'
            : 'Quét toàn bảng SQLite (Thiếu Index)'
          : isAutoIndex
            ? 'SQLite Transient Automatic Index'
            : 'SQLite Full Table Scan (Missing Index)';

        const why = isVi
          ? isAutoIndex
            ? `Bước "${finding.target}" buộc SQLite phải tự dựng một bảng chỉ mục tạm (AUTOMATIC INDEX) mỗi lần chạy truy vấn vì thiếu Index cố định. (Lưu ý: EXPLAIN QUERY PLAN của SQLite không ghi số ms hay số dòng).`
            : `Bước "${finding.target}" đang quét tuần tự toàn bộ bảng (SCAN) mà không đi qua Index nào. (Lưu ý: EXPLAIN QUERY PLAN của SQLite chỉ báo chiến lược quét, không ghi số ms hay số dòng).`
          : isAutoIndex
            ? `Operation "${finding.target}" forces SQLite to build a transient AUTOMATIC INDEX at runtime because no permanent index exists. (Note: SQLite EXPLAIN QUERY PLAN does not emit ms or row counters).`
            : `Operation "${finding.target}" performs a full sequential table scan (SCAN) without using an index. (Note: SQLite EXPLAIN QUERY PLAN reports scan strategy only, without ms or row counters).`;

        const impact = isVi
          ? 'Tốn CPU/RAM lặp đi lặp lại (hoặc đọc O(N) toàn bộ bảng) — trên file SQLite nhỏ có thể chưa thấy chậm nhưng khi dữ liệu phình to sẽ kéo trễ trực tiếp các truy vấn đọc/ghi.'
          : 'Costs repeated O(N) scans or transient index builds — fast on tiny dev databases, but degrades query latency and lock duration as the SQLite file grows.';

        const approach = isVi
          ? 'Tạo Index cố định (CREATE INDEX idx_... ON ten_bang (cot_where_hoac_join)) cho các cột trong WHERE, JOIN hoặc ORDER BY, sau đó chạy lại EXPLAIN QUERY PLAN để xác nhận chuyển sang SEARCH ... USING INDEX.'
          : 'Create a permanent index (CREATE INDEX idx_... ON table_name (filter_or_join_col)) for WHERE/JOIN/ORDER BY columns, then re-run EXPLAIN QUERY PLAN to confirm it switches to SEARCH ... USING INDEX.';

        return {
          title,
          why,
          impact,
          approach,
          copyText: buildCopyText(finding, locale, title, why, impact, approach),
        };
      }

      const title = isVi
        ? isCritical
          ? 'Quét toàn bảng nặng (Thiếu Index)'
          : 'Quét toàn bảng trên bảng nhỏ (Sớm thiếu Index)'
        : isCritical
          ? 'Heavy Full Table Scan (Missing Index)'
          : 'Full Table Scan on Small Table';

      const why = isVi
        ? `Bước "${finding.target}" chiếm ${sharePct}% tổng thời gian/chi phí truy vấn và phải đọc rồi lọc bỏ ${formatNumber(rowsRemoved)} dòng vì không đi qua Index phù hợp.`
        : `Operation "${finding.target}" consumed ${sharePct}% of total plan time/cost and scanned then discarded ${formatNumber(rowsRemoved)} rows without a selective index.`;
      const impact = isVi
        ? isCritical
          ? 'Độ phức tạp O(N) theo toàn bộ số dòng của bảng — gây tốn I/O đĩa, tăng CPU DB và khóa tài nguyên khi nhiều người truy cập.'
          : 'Ở bảng dev hiện tại chưa quá chậm, nhưng khi bảng tăng lên hàng chục nghìn dòng truy vấn này sẽ trở thành điểm nghẽn chính.'
        : isCritical
          ? 'Scales linearly O(N) with total table size, driving heavy disk/buffer I/O and CPU contention under concurrent load.'
          : 'Manageable at current dev table size, but will turn into a primary bottleneck once the table grows to tens of thousands of rows.';
      const approach = isVi
        ? 'Tạo B-Tree / Composite Index cho các cột xuất hiện trong mệnh đề WHERE, JOIN hoặc ORDER BY (tránh bọc hàm lên cột đã đánh Index).'
        : 'Add a B-Tree or composite index matching the WHERE, JOIN, and ORDER BY predicates (and avoid wrapping indexed columns in functions).';

      return {
        title,
        why,
        impact,
        approach,
        copyText: buildCopyText(finding, locale, title, why, impact, approach),
      };
    }

    case 'ROW_EST_MISMATCH': {
      const estRows = readMetric(finding, 'estRows') ?? 0;
      const actualRows = readMetric(finding, 'actualRows') ?? 0;
      const factor = readMetric(finding, 'mismatchFactor') ?? 0;

      const title = isVi
        ? 'Lệch ước lượng số dòng (Thống kê cũ)'
        : 'Planner Row Estimate Mismatch';
      const why = isVi
        ? `Tại "${finding.target}", bộ lập kế hoạch DB ước tính ${formatNumber(estRows)} dòng nhưng thực tế là ${formatNumber(actualRows)} dòng (lệch ${factor}×) — thường do thống kê bảng bị cũ hoặc điều kiện lọc phức tạp.`
        : `At "${finding.target}", the planner estimated ${formatNumber(estRows)} rows vs ${formatNumber(actualRows)} actual rows (${factor}× off) — usually caused by stale table statistics or correlated filters.`;
      const impact = isVi
        ? 'Ước lượng sai khiến DB dễ chọn nhầm chiến lược thực thi (ví dụ dùng Nested Loop thay vì Hash Join), làm truy vấn chậm bất thường.'
        : 'Inaccurate cardinality causes the planner to pick suboptimal join/scan strategies (such as Nested Loop over Hash Join), degrading query speed.';
      const approach = isVi
        ? 'Cập nhật lại thống kê bảng (ANALYZE trên PostgreSQL/MySQL hoặc UPDATE STATISTICS trên SQL Server) và kiểm tra lại điều kiện lọc.'
        : 'Refresh table statistics (ANALYZE on PostgreSQL/MySQL or UPDATE STATISTICS on SQL Server) and review skewed/correlated predicates.';

      return {
        title,
        why,
        impact,
        approach,
        copyText: buildCopyText(finding, locale, title, why, impact, approach),
      };
    }
  }
}
