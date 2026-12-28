import type { ParseError, RedactionRules } from './core/types';

export type Locale = 'en' | 'vi';

export const LOCALE_STORAGE_KEY = 'netlens:locale';

export interface Dictionary {
  tagline: string;
  localBadge: string;
  privacyPill: string;
  tabs: {
    import: string;
    waterfall: string;
    sql: string;
    comingSoon: string;
  };
  dropzone: {
    title: string;
    subtitle: string;
    chooseFile: string;
    loadSample: string;
    loadingSample: string;
    hint: string;
    activeCapture: string;
    reset: string;
  };
  status: {
    analyzing: string;
    retry: string;
    sampleLoadFailed: string;
  };
  redaction: {
    heading: string;
    subheading: string;
    countLabel: (count: number) => string;
    spansProcessed: (count: number, ms: number) => string;
    rulesTitle: string;
    filterAll: string;
    beforeCol: string;
    afterCol: string;
    fieldCol: string;
    noMatches: string;
    viewAll: (total: number, max: number) => string;
    showLess: string;
    truncatedNotice: (max: number, total: number) => string;
    copySafeJson: string;
    copied: string;
    copyUnavailable: string;
    ruleLabels: Record<keyof RedactionRules, string>;
  };
  findings: {
    heading: string;
    empty: string;
  };
  errors: Record<ParseError['code'], string>;
}

const en: Dictionary = {
  tagline: 'Local-First HAR & SQL Observability',
  localBadge: 'Local-First',
  privacyPill: '0 bytes uploaded • Runs in Web Worker',
  tabs: {
    import: 'Import & Privacy Shield',
    waterfall: 'Trace Waterfall',
    sql: 'SQL EXPLAIN Tree',
    comingSoon: 'Phase 2',
  },
  dropzone: {
    title: 'Drop a Chrome DevTools .har file to inspect locally',
    subtitle:
      'Parsed, redacted, and diagnosed inside a browser Web Worker. Secrets never leave your device.',
    chooseFile: 'Choose .har file',
    loadSample: 'Load Sample: slow-ecommerce.har',
    loadingSample: 'Loading sample...',
    hint: 'Supports Chrome / Edge Export HAR • Up to 30 MB',
    activeCapture: 'Active capture',
    reset: 'Clear capture',
  },
  status: {
    analyzing: 'Analyzing capture in background Web Worker...',
    retry: 'Clear & try again',
    sampleLoadFailed: 'Could not fetch sample HAR file from /samples/slow-ecommerce.har.',
  },
  redaction: {
    heading: 'Privacy Redaction Proof (Before vs After)',
    subheading:
      'Toggle any rule to verify redaction dynamically in milliseconds without re-parsing the file.',
    countLabel: (count) =>
      `${count} sensitive ${count === 1 ? 'field' : 'fields'} redacted`,
    spansProcessed: (count, ms) => `${count} requests parsed in ${ms}ms`,
    rulesTitle: 'Active redaction rules',
    filterAll: 'All rules',
    beforeCol: 'Before (Local RAM only)',
    afterCol: 'After (Safe to inspect / share)',
    fieldCol: 'Field',
    noMatches: 'No sensitive fields matched the active rules or filter.',
    viewAll: (total, max) =>
      total > max
        ? `View first ${max} of ${total} redacted fields`
        : `View all ${total} redacted fields`,
    showLess: 'Show top 10',
    truncatedNotice: (max, total) =>
      `Showing ${max} of ${total} redacted fields to keep the browser responsive.`,
    copySafeJson: 'Copy safe JSON',
    copied: 'Copied',
    copyUnavailable: 'Copy unavailable',
    ruleLabels: {
      jwtBearer: 'JWT / Bearer',
      cookies: 'Cookies',
      apiKeys: 'API Keys',
      emailsPhones: 'Emails / Phones',
      queryParams: 'Query Params',
    },
  },
  findings: {
    heading: 'Deterministic Rule Engine Findings (0 AI calls)',
    empty: 'No bottlenecks detected by the local Rule Engine.',
  },
  errors: {
    EMPTY_INPUT: 'The file is empty or contains no network entries.',
    INVALID_JSON: 'The file is not valid JSON.',
    INVALID_SCHEMA: 'Invalid HAR structure (missing log.entries or request.url).',
    TOO_LARGE: 'File exceeds the 30 MB browser limit.',
  },
};

const vi: Dictionary = {
  tagline: 'Phân tích HAR & SQL ưu tiên cục bộ',
  localBadge: 'Local-First',
  privacyPill: '0 byte gửi lên mạng • Chạy trong Web Worker',
  tabs: {
    import: 'Nạp file & Lá chắn bảo mật',
    waterfall: 'Biểu đồ Waterfall',
    sql: 'Cây SQL EXPLAIN',
    comingSoon: 'Phase 2',
  },
  dropzone: {
    title: 'Kéo thả file .har từ Chrome DevTools để phân tích cục bộ',
    subtitle:
      'Đọc file, che bí mật và soi lỗi ngay trong Web Worker trình duyệt. Token & Cookie không bao giờ rời khỏi máy bạn.',
    chooseFile: 'Chọn file .har',
    loadSample: 'Nạp mẫu: slow-ecommerce.har',
    loadingSample: 'Đang nạp file mẫu...',
    hint: 'Hỗ trợ Chrome / Edge Export HAR • Tối đa 30 MB',
    activeCapture: 'Bản ghi đang mở',
    reset: 'Xóa bản ghi',
  },
  status: {
    analyzing: 'Đang phân tích trong Web Worker nền...',
    retry: 'Xóa & thử lại',
    sampleLoadFailed: 'Không tải được file mẫu từ /samples/slow-ecommerce.har.',
  },
  redaction: {
    heading: 'Bằng chứng che bí mật (Trước vs Sau)',
    subheading:
      'Bật/tắt từng quy tắc để kiểm chứng lại trong vài mili-giây mà không cần đọc lại file gốc.',
    countLabel: (count) => `Đã che ${count} trường nhạy cảm`,
    spansProcessed: (count, ms) => `Đã đọc ${count} request trong ${ms}ms`,
    rulesTitle: 'Quy tắc che đang bật',
    filterAll: 'Tất cả',
    beforeCol: 'Trước (Chỉ ở RAM máy bạn)',
    afterCol: 'Sau (An toàn để xem / chia sẻ)',
    fieldCol: 'Trường dữ liệu',
    noMatches: 'Không có trường nhạy cảm nào khớp quy tắc hoặc bộ lọc hiện tại.',
    viewAll: (total, max) =>
      total > max
        ? `Xem ${max} / ${total} trường đã che`
        : `Xem tất cả ${total} trường đã che`,
    showLess: 'Thu gọn còn 10 dòng',
    truncatedNotice: (max, total) =>
      `Đang hiển thị ${max} / ${total} dòng để trình duyệt luôn mượt.`,
    copySafeJson: 'Sao chép JSON sạch',
    copied: 'Đã sao chép',
    copyUnavailable: 'Không sao chép được',
    ruleLabels: {
      jwtBearer: 'JWT / Bearer',
      cookies: 'Cookies',
      apiKeys: 'API Keys',
      emailsPhones: 'Email / SĐT',
      queryParams: 'Tham số URL',
    },
  },
  findings: {
    heading: 'Lỗi phát hiện bởi Rule Engine thuần (0 lượt gọi AI)',
    empty: 'Rule Engine cục bộ không phát hiện điểm nghẽn nào.',
  },
  errors: {
    EMPTY_INPUT: 'File trống hoặc không có request nào trong log.entries.',
    INVALID_JSON: 'File không đúng định dạng JSON hợp lệ.',
    INVALID_SCHEMA: 'Cấu trúc HAR không hợp lệ (thiếu log.entries hoặc request.url).',
    TOO_LARGE: 'File vượt quá giới hạn 30 MB trên trình duyệt.',
  },
};

export const DICTIONARIES: Record<Locale, Dictionary> = { en, vi };
