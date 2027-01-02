import type {
  ParseError,
  RedactionRules,
  SqlExplainDialect,
} from './core/types';

export type Locale = 'en' | 'vi';

export const LOCALE_STORAGE_KEY = 'netlens:locale';

export interface Dictionary {
  locale: Locale;
  tagline: string;
  localBadge: string;
  privacyPill: string;
  diagnosisLabels: {
    why: string;
    impact: string;
    approach: string;
    copy: string;
    copied: string;
    copyUnavailable: string;
  };
  modes: {
    public: string;
    live: string;
  };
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
    jumpToWaterfall: string;
    ruleLabels: Record<keyof RedactionRules, string>;
  };
  findings: {
    heading: string;
    empty: string;
  };
  waterfall: {
    emptyTitle: string;
    emptyBody: string;
    openImport: string;
    kpi: {
      totalLoadTime: string;
      totalLoadHint: string;
      requests: string;
      requestsHint: (errorCount: number) => string;
      bottlenecks: string;
      bottlenecksHint: (affectedSpans: number) => string;
      totalPayload: string;
      totalPayloadHint: (heavyCount: number) => string;
    };
    listTitle: string;
    searchPlaceholder: string;
    colRequest: string;
    colDuration: string;
    showing: (shown: number, total: number) => string;
    noMatches: string;
    filters: {
      all: string;
      issues: string;
      slow: string;
      duplicate: string;
      heavy: string;
      good: string;
    };
    health: {
      good: string;
      warning: string;
      critical: string;
    };
    inspector: {
      title: string;
      empty: string;
      duration: string;
      ttfb: string;
      payload: string;
      timingHeading: string;
      noTiming: string;
      findingsHeading: string;
      noFindings: string;
      httpServerError: (status: number) => string;
      httpClientError: (status: number) => string;
      sqlHeading: string;
      sqlTimes: (count: number) => string;
      headersHeading: string;
      noHeaders: string;
      showHeaders: (count: number) => string;
      hideHeaders: string;
    };
  };
  sqlTree: {
    emptyTitle: string;
    emptySubtitle: string;
    uploadTitle: string;
    uploadButton: string;
    uploadHint: string;
    pasteLabel: string;
    pastePlaceholder: string;
    analyzeButton: string;
    samplePrefix: string;
    loadSample: string;
    loadingSample: string;
    sampleLoadFailed: string;
    activePlan: string;
    pastedSource: string;
    clearPlan: string;
    treeTitle: string;
    treeHint: string;
    dialects: Record<SqlExplainDialect, string>;
    exportGuideTitle: string;
    exportHints: Record<SqlExplainDialect, { label: string; command: string }>;
    errors: Record<ParseError['code'], string>;
    bottleneckBadge: (pct: number) => string;
    scanWarnBadge: string;
    mismatchBadge: string;
    indexedBadge: string;
    okBadge: string;
    sqliteStrategyHint: string;
    rowsRemoved: (count: string) => string;
    estVsActual: (est: string, actual: string) => string;
    inspector: {
      title: string;
      empty: string;
      actualTime: string;
      timeShare: string;
      bufferHits: string;
      diskReads: string;
      rowEstimation: string;
      estimated: string;
      actual: string;
      rowsRemoved: string;
      findingsHeading: string;
      noFindings: string;
    };
  };
  ai: {
    heading: string;
    subtitle: string;
    cachedBadge: string;
    tokenBadge: (tokens: number) => string;
    runButton: string;
    rerunButton: string;
    running: string;
    noFindingsHint: string;
    rootCause: string;
    impact: string;
    suggestedFix: string;
    codeSnippet: string;
    copyCode: string;
    errors: {
      notConfigured: string;
      rateLimited: string;
      providerFailed: string;
      generic: string;
    };
  };
  share: {
    button: string;
    modalTitle: string;
    modalSubtitle: string;
    titleLabel: string;
    ttlLabel: string;
    ttlOption: (days: number) => string;
    includesAi: string;
    noAiYet: string;
    privacyNote: string;
    createButton: string;
    creating: string;
    close: string;
    successHeading: string;
    shareUrlLabel: string;
    copyLink: string;
    openSnapshot: string;
    deleteTokenLabel: string;
    deleteTokenSavedHint: string;
    copyToken: string;
    serverRescanNote: (count: number) => string;
    errors: {
      notConfigured: string;
      tooLarge: string;
      rateLimited: string;
      generic: string;
    };
  };
  snapshot: {
    loading: string;
    readOnlyBadge: string;
    openAnalyzer: string;
    backHome: string;
    createdAt: string;
    expiresAt: string;
    redactedBadge: (count: number) => string;
    notFoundTitle: string;
    notFoundBody: string;
    loadErrorTitle: string;
    deleteHeading: string;
    ownerKeyFound: string;
    guestDeleteHint: string;
    deleteButton: string;
    confirmDelete: string;
    cancel: string;
    deleting: string;
    manualTokenToggle: string;
    manualTokenPlaceholder: string;
    deletedTitle: string;
    deletedBody: string;
    deleteForbidden: string;
    deleteError: string;
  };
  live: {
    heading: string;
    subtitle: string;
    endpointLabel: string;
    status: {
      connected: string;
      disconnected: string;
      paused: string;
      hostedDemo: string;
    };
    actions: {
      pause: string;
      resume: string;
      clear: string;
      simulate: string;
      simulating: string;
    };
    hostedBannerTitle: string;
    hostedBannerBody: string;
    offlineBannerTitle: string;
    offlineBannerBody: string;
    localStepsTitle: string;
    copyCmd: string;
    tableTitle: string;
    eventsCount: (count: number, max: number) => string;
    searchPlaceholder: string;
    filters: {
      all: string;
      issues: string;
      nPlusOne: string;
    };
    columns: {
      time: string;
      method: string;
      route: string;
      duration: string;
      sql: string;
      issue: string;
      status: string;
    };
    emptyTitle: string;
    emptyBody: string;
    emptyPausedBody: string;
    noMatches: string;
    issueLabels: {
      nPlusOne: (sqlCount: number) => string;
      duplicate: string;
      heavy: string;
      slow: string;
      serverError: string;
      clientError: string;
      ok: string;
    };
    redactedHint: (count: number) => string;
    quickConnect: {
      title: string;
      subtitle: string;
      securityNote: string;
      fileLabel: string;
      envLabel: string;
      sqlLabel: string;
      copySnippet: string;
    };
  };
  errors: Record<ParseError['code'], string>;
}

const en: Dictionary = {
  locale: 'en',
  tagline: 'Local-First HAR & SQL Observability',
  localBadge: 'Local-First',
  privacyPill: '0 bytes uploaded • Runs in Web Worker',
  diagnosisLabels: {
    why: 'Diagnosis',
    impact: 'Impact',
    approach: 'Approach',
    copy: 'Copy diagnosis',
    copied: 'Copied',
    copyUnavailable: 'Copy failed',
  },
  modes: {
    public: 'Public Analyzer',
    live: 'Local Live Stream',
  },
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
    jumpToWaterfall: 'View Trace Waterfall',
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
  waterfall: {
    emptyTitle: 'No HTTP traces loaded yet',
    emptyBody:
      'Import a .har file or load the sample capture in Tab 1 to inspect the request waterfall.',
    openImport: 'Go to Import',
    kpi: {
      totalLoadTime: 'Total Load Time',
      totalLoadHint: 'First request start to last end',
      requests: 'Requests',
      requestsHint: (errorCount) =>
        errorCount > 0 ? `${errorCount} HTTP 4xx/5xx` : 'All HTTP 2xx/3xx',
      bottlenecks: 'Flagged Bottlenecks',
      bottlenecksHint: (affectedSpans) =>
        affectedSpans > 0
          ? `${affectedSpans} requests affected`
          : 'No bottlenecks flagged',
      totalPayload: 'Total Payload',
      totalPayloadHint: (heavyCount) =>
        heavyCount > 0
          ? `${heavyCount} heavy (> 300 KB)`
          : 'All payloads <= 300 KB',
    },
    listTitle: 'Request Waterfall',
    searchPlaceholder: 'Search method or route...',
    colRequest: 'Request',
    colDuration: 'Duration',
    showing: (shown, total) => `Showing ${shown} of ${total} requests`,
    noMatches: 'No requests match the current filter or search.',
    filters: {
      all: 'All',
      issues: 'Issues',
      slow: 'Slow TTFB (>500ms)',
      duplicate: 'Duplicate',
      heavy: 'Heavy (>300KB)',
      good: 'Good',
    },
    health: {
      good: 'Good',
      warning: 'Warning',
      critical: 'Critical',
    },
    inspector: {
      title: 'Span Inspector',
      empty:
        'Select a request row to inspect its timings, findings, and sanitized headers.',
      duration: 'Duration',
      ttfb: 'TTFB',
      payload: 'Payload',
      timingHeading: 'Timing Breakdown',
      noTiming: 'No phase-level timing recorded.',
      findingsHeading: 'Rule Engine Findings',
      noFindings: 'No bottleneck rule triggered. Request looks healthy.',
      httpServerError: (status) =>
        `No performance bottleneck rule triggered, but the server returned HTTP ${status} (5xx). Check backend error logs and stack trace.`,
      httpClientError: (status) =>
        `No performance bottleneck rule triggered, but the request returned HTTP ${status} (4xx). Check the route, input payload, or permissions.`,
      sqlHeading: 'Normalized SQL Spans',
      sqlTimes: (count) => `${count}×`,
      headersHeading: 'Sanitized Headers',
      noHeaders: 'No headers captured for this span.',
      showHeaders: (count) => `Show ${count} sanitized headers`,
      hideHeaders: 'Hide headers',
    },
  },
  sqlTree: {
    emptyTitle: 'Multi-DB SQL Execution Plan Analyzer',
    emptySubtitle:
      'Auto-detects PostgreSQL EXPLAIN JSON, SQL Server .sqlplan XML, MySQL / MariaDB EXPLAIN JSON, and SQLite EXPLAIN QUERY PLAN — parsed 100% locally.',
    uploadTitle: 'Drop a .sqlplan, .xml, .json, or .txt execution plan file here',
    uploadButton: 'Choose plan file',
    uploadHint: 'Supports .sqlplan (SSMS), .xml, .json, .txt (SQLite) • Up to 5 MB',
    pasteLabel: 'Or paste raw EXPLAIN JSON, Showplan XML, or SQLite EXPLAIN QUERY PLAN',
    pastePlaceholder:
      'PostgreSQL: [{"Plan": {"Node Type": "Hash Join", ...}}]\nSQL Server: <ShowPlanXML ...><BatchSequence>...</ShowPlanXML>\nMySQL/MariaDB: {"query_block": {"select_id": 1, ...}}\nSQLite: [{"id":2,"parent":0,"detail":"SCAN tasks"}] or QUERY PLAN text',
    analyzeButton: 'Analyze Execution Plan',
    samplePrefix: 'Quick samples:',
    loadSample: 'Load Sample',
    loadingSample: 'Loading...',
    sampleLoadFailed: 'Could not fetch sample SQL execution plan file.',
    activePlan: 'Active SQL plan',
    pastedSource: 'Pasted Execution Plan',
    clearPlan: 'Clear plan',
    treeTitle: 'Execution Plan Tree',
    treeHint: 'Drag to pan • Scroll to zoom • Click any node to inspect',
    dialects: {
      postgresql: 'PostgreSQL',
      sqlserver: 'SQL Server',
      mysql: 'MySQL / MariaDB',
      sqlite: 'SQLite',
    },
    exportGuideTitle: 'How to export an Execution Plan',
    exportHints: {
      postgresql: {
        label: 'PostgreSQL',
        command: 'EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) SELECT ...;',
      },
      sqlserver: {
        label: 'SQL Server (SSMS)',
        command: 'Ctrl+M → Save Execution Plan As (.sqlplan) or SET STATISTICS XML ON;',
      },
      mysql: {
        label: 'MySQL / MariaDB',
        command: 'EXPLAIN FORMAT=JSON SELECT ...;',
      },
      sqlite: {
        label: 'SQLite',
        command: 'EXPLAIN QUERY PLAN SELECT ...; (JSON rows or CLI text)',
      },
    },
    errors: {
      EMPTY_INPUT: 'Execution plan input is empty.',
      INVALID_JSON: 'Input is not valid JSON, SQL Server XML, or SQLite EXPLAIN QUERY PLAN text.',
      INVALID_SCHEMA:
        'Unsupported SQL plan format (expected PostgreSQL JSON, SQL Server .sqlplan XML, MySQL FORMAT=JSON, or SQLite EXPLAIN QUERY PLAN).',
      TOO_LARGE: 'Execution plan exceeds the 5 MB browser limit.',
    },
    bottleneckBadge: (pct) => `BOTTLENECK: ${pct}% time`,
    scanWarnBadge: 'Full Table Scan',
    mismatchBadge: 'Row Est. Mismatch',
    indexedBadge: 'Indexed Access',
    okBadge: 'Execution Node',
    sqliteStrategyHint: 'SQLite query plan (strategy only • no ms/row stats)',
    rowsRemoved: (count) => `rows removed: ${count}`,
    estVsActual: (est, actual) => `est: ${est} vs actual: ${actual}`,
    inspector: {
      title: 'SQL Inspector',
      empty: 'Click a node in the execution tree to inspect buffers, rows, and findings.',
      actualTime: 'Actual time / cost',
      timeShare: 'Share of total',
      bufferHits: 'Logical reads / hits',
      diskReads: 'Physical disk reads',
      rowEstimation: 'Row Estimation',
      estimated: 'Estimated rows',
      actual: 'Actual rows',
      rowsRemoved: 'Rows removed by filter',
      findingsHeading: 'Rule Engine Findings',
      noFindings: 'No bottleneck detected on this node.',
    },
  },
  ai: {
    heading: 'AI Root-Cause Diagnosis',
    subtitle:
      'Sends only the compact redacted findings summary (~180 tokens) — never raw traces or secrets.',
    cachedBadge: 'Cached AI Diagnosis • 0 API calls',
    tokenBadge: (tokens) => `~${tokens} tokens • redacted summary only`,
    runButton: 'Diagnose with AI',
    rerunButton: 'Re-run AI Diagnosis',
    running: 'Analyzing compact findings with AI...',
    noFindingsHint:
      'No bottlenecks were flagged by the Rule Engine, so AI diagnosis is optional.',
    rootCause: 'Root Cause',
    impact: 'Impact',
    suggestedFix: 'Suggested Fix',
    codeSnippet: 'Suggested Code / SQL',
    copyCode: 'Copy snippet',
    errors: {
      notConfigured:
        'AI diagnosis is not configured on this server (missing AI_API_KEY in .env.local).',
      rateLimited:
        'Rate limit reached (10 requests/min). Please wait a moment and try again.',
      providerFailed:
        'The AI provider timed out or returned an invalid response. Please try again.',
      generic: 'Could not complete AI diagnosis. Please try again.',
    },
  },
  share: {
    button: 'Share',
    modalTitle: 'Share Sanitized Snapshot',
    modalSubtitle:
      'Creates a read-only link (/s/[id]). Server re-scans all fields with Redactor before saving.',
    titleLabel: 'Snapshot title',
    ttlLabel: 'Auto-expire after',
    ttlOption: (days) => `${days} days`,
    includesAi: 'Includes AI diagnosis (cached for viewers)',
    noAiYet: 'No AI diagnosis attached yet',
    privacyNote:
      'Only sanitized metadata, timings, and redacted payloads are saved. Raw .har files and secrets are never uploaded.',
    createButton: 'Create Share Link',
    creating: 'Saving sanitized snapshot...',
    close: 'Close',
    successHeading: 'Snapshot is ready to share',
    shareUrlLabel: 'Capability URL (read-only)',
    copyLink: 'Copy link',
    openSnapshot: 'Open snapshot',
    deleteTokenLabel: 'Delete key (saved to this browser)',
    deleteTokenSavedHint:
      'Stored in your localStorage so you can delete this snapshot later. Copy it if you may delete from another device.',
    copyToken: 'Copy delete key',
    serverRescanNote: (count) =>
      count > 0
        ? `Server re-scan caught and redacted ${count} extra sensitive field(s).`
        : 'Server re-scan verified 0 remaining secrets.',
    errors: {
      notConfigured:
        'Snapshot storage is not configured on this server (missing DATABASE_URL).',
      tooLarge: 'Snapshot payload exceeds the 512 KB share limit.',
      rateLimited:
        'Too many share requests (20/min). Please wait a moment and try again.',
      generic: 'Could not create snapshot. Please try again.',
    },
  },
  snapshot: {
    loading: 'Loading shared snapshot...',
    readOnlyBadge: 'Shared Snapshot • Read-only',
    openAnalyzer: 'Analyze new file',
    backHome: 'Analyze your own trace',
    createdAt: 'Created',
    expiresAt: 'Expires',
    redactedBadge: (count) => `${count} sensitive fields redacted`,
    notFoundTitle: 'Snapshot not found or expired',
    notFoundBody:
      'This link may be invalid, expired, or permanently deleted by its creator.',
    loadErrorTitle: 'Could not load snapshot',
    deleteHeading: 'Snapshot Ownership',
    ownerKeyFound: 'Delete key found on this browser',
    guestDeleteHint: 'Creator on another device?',
    deleteButton: 'Delete snapshot',
    confirmDelete: 'Confirm permanent delete',
    cancel: 'Cancel',
    deleting: 'Deleting...',
    manualTokenToggle: 'Enter delete key',
    manualTokenPlaceholder: 'Paste deleteToken...',
    deletedTitle: 'Snapshot permanently deleted',
    deletedBody:
      'This snapshot has been removed from PostgreSQL and its link is no longer accessible.',
    deleteForbidden: 'Invalid delete key (HTTP 403 Forbidden).',
    deleteError: 'Could not delete snapshot. Please try again.',
  },
  live: {
    heading: 'Local Live Stream',
    subtitle:
      'Inspect real-time HTTP requests and SQL N+1 patterns from your local dev server (RAM ring buffer of 200 events).',
    endpointLabel: 'Ingest Endpoint',
    status: {
      connected: 'Connected • Polling 1.5s',
      disconnected: 'Collector offline • Checking localhost (1.5s)',
      paused: 'Stream paused',
      hostedDemo: 'Hosted Demo Mode • Localhost polling disabled',
    },
    actions: {
      pause: 'Pause Stream',
      resume: 'Resume Stream',
      clear: 'Clear Feed',
      simulate: 'Simulate Live Request',
      simulating: 'Sending...',
    },
    hostedBannerTitle: 'Running on HTTPS (Demo Mode)',
    hostedBannerBody:
      'Browsers block HTTPS pages from polling http://127.0.0.1:3001 (Mixed Content / CORS). Click "Simulate Live Request" to test the deterministic engine here, or run NetLens locally for real-time capture:',
    offlineBannerTitle: 'Local Collector is not running yet',
    offlineBannerBody:
      'Start the standalone collector in a terminal to stream live traffic from your dev backend, or click "Simulate Live Request" to preview locally right away:',
    localStepsTitle: 'Start locally in 2 commands',
    copyCmd: 'Copy',
    tableTitle: 'Live Request Stream',
    eventsCount: (count, max) => `${count} / ${max} events`,
    searchPlaceholder: 'Search method or route...',
    filters: {
      all: 'All',
      issues: 'Issues',
      nPlusOne: 'N+1 SQL',
    },
    columns: {
      time: 'Time',
      method: 'Method',
      route: 'Route',
      duration: 'Duration',
      sql: 'SQL',
      issue: 'Issue',
      status: 'Status',
    },
    emptyTitle: 'No live events captured yet',
    emptyBody:
      'Click "Simulate Live Request" or send a POST request to http://127.0.0.1:3001/api/ingest.',
    emptyPausedBody: 'Resume the stream to continue receiving live events.',
    noMatches: 'No live events match the current filter or search.',
    issueLabels: {
      nPlusOne: (sqlCount) => `N+1 (${sqlCount} SQL)`,
      duplicate: 'Duplicate',
      heavy: 'Heavy Payload',
      slow: 'Slow TTFB',
      serverError: '5xx Error',
      clientError: '4xx Error',
      ok: 'Healthy',
    },
    redactedHint: (count) => `${count} secret${count === 1 ? '' : 's'} redacted`,
    quickConnect: {
      title: 'Quick Connect Middleware (6 Stacks)',
      subtitle: 'Copy dev-only middleware to stream live API & SQL logs into Collector',
      securityNote:
        'Dev-only guard • Never sends Authorization or Cookie headers • Non-blocking <= 500ms timeout',
      fileLabel: 'Target file',
      envLabel: 'Enable flag',
      sqlLabel: 'SQL support',
      copySnippet: 'Copy snippet',
    },
  },
  errors: {
    EMPTY_INPUT: 'The file is empty or contains no network entries.',
    INVALID_JSON: 'The file is not valid JSON.',
    INVALID_SCHEMA: 'Invalid HAR structure (missing log.entries or request.url).',
    TOO_LARGE: 'File exceeds the 30 MB browser limit.',
  },
};

const vi: Dictionary = {
  locale: 'vi',
  tagline: 'Phân tích HAR & SQL ưu tiên cục bộ',
  localBadge: 'Local-First',
  privacyPill: '0 byte gửi lên mạng • Chạy trong Web Worker',
  diagnosisLabels: {
    why: 'Giải thích',
    impact: 'Tác động',
    approach: 'Hướng tiếp cận',
    copy: 'Copy chẩn đoán',
    copied: 'Đã copy',
    copyUnavailable: 'Lỗi copy',
  },
  modes: {
    public: 'Phân tích File',
    live: 'Live Stream Cục bộ',
  },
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
    jumpToWaterfall: 'Xem biểu đồ Waterfall',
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
  waterfall: {
    emptyTitle: 'Chưa có dữ liệu HTTP trace',
    emptyBody:
      'Nạp file .har hoặc bấm Nạp mẫu ở Tab 1 để phân tích biểu đồ Waterfall.',
    openImport: 'Quay lại Nạp file',
    kpi: {
      totalLoadTime: 'Tổng thời gian tải',
      totalLoadHint: 'Từ request đầu đến khi kết thúc',
      requests: 'Số Request',
      requestsHint: (errorCount) =>
        errorCount > 0 ? `${errorCount} lỗi HTTP 4xx/5xx` : 'Tất cả HTTP 2xx/3xx',
      bottlenecks: 'Điểm nghẽn phát hiện',
      bottlenecksHint: (affectedSpans) =>
        affectedSpans > 0
          ? `${affectedSpans} request bị ảnh hưởng`
          : 'Không có điểm nghẽn',
      totalPayload: 'Tổng dung lượng tải',
      totalPayloadHint: (heavyCount) =>
        heavyCount > 0
          ? `${heavyCount} request nặng (> 300 KB)`
          : 'Tất cả payload <= 300 KB',
    },
    listTitle: 'Biểu đồ Waterfall',
    searchPlaceholder: 'Tìm method hoặc route...',
    colRequest: 'Request',
    colDuration: 'Thời gian',
    showing: (shown, total) => `Hiển thị ${shown} / ${total} request`,
    noMatches: 'Không có request nào khớp bộ lọc hoặc từ khóa.',
    filters: {
      all: 'Tất cả',
      issues: 'Có lỗi',
      slow: 'TTFB chậm (>500ms)',
      duplicate: 'Gọi trùng',
      heavy: 'Payload nặng (>300KB)',
      good: 'Ổn',
    },
    health: {
      good: 'Ổn',
      warning: 'Cảnh báo',
      critical: 'Nghiêm trọng',
    },
    inspector: {
      title: 'Chi tiết Request',
      empty:
        'Chọn một dòng request để xem timing, cảnh báo lỗi và header đã che bí mật.',
      duration: 'Thời gian',
      ttfb: 'TTFB',
      payload: 'Dung lượng',
      timingHeading: 'Phân rã thời gian',
      noTiming: 'Không có số liệu timing chi tiết.',
      findingsHeading: 'Phát hiện từ Rule Engine',
      noFindings: 'Không kích hoạt luật lỗi nào. Request hoạt động ổn.',
      httpServerError: (status) =>
        `Không có luật nghẽn hiệu năng nào bị kích hoạt, nhưng server trả lỗi HTTP ${status} (5xx). Kiểm tra log và stack trace phía backend.`,
      httpClientError: (status) =>
        `Không có luật nghẽn hiệu năng nào bị kích hoạt, nhưng request trả lỗi HTTP ${status} (4xx). Kiểm tra lại route, tham số hoặc quyền truy cập.`,
      sqlHeading: 'Truy vấn SQL đã chuẩn hóa',
      sqlTimes: (count) => `${count} lần`,
      headersHeading: 'Headers đã che bí mật',
      noHeaders: 'Không có header nào cho request này.',
      showHeaders: (count) => `Xem ${count} header đã che`,
      hideHeaders: 'Ẩn headers',
    },
  },
  sqlTree: {
    emptyTitle: 'Phân tích Cây thực thi SQL Đa Hệ CSDL (Multi-DB)',
    emptySubtitle:
      'Tự động nhận diện PostgreSQL EXPLAIN JSON, SQL Server .sqlplan XML, MySQL / MariaDB EXPLAIN JSON và SQLite EXPLAIN QUERY PLAN — chạy 100% cục bộ.',
    uploadTitle: 'Kéo thả file .sqlplan, .xml, .json hoặc .txt kế hoạch thực thi vào đây',
    uploadButton: 'Chọn file plan',
    uploadHint: 'Hỗ trợ .sqlplan (SSMS), .xml, .json, .txt (SQLite) • Tối đa 5 MB',
    pasteLabel: 'Hoặc dán trực tiếp EXPLAIN JSON, Showplan XML hoặc SQLite EXPLAIN QUERY PLAN',
    pastePlaceholder:
      'PostgreSQL: [{"Plan": {"Node Type": "Hash Join", ...}}]\nSQL Server: <ShowPlanXML ...><BatchSequence>...</ShowPlanXML>\nMySQL/MariaDB: {"query_block": {"select_id": 1, ...}}\nSQLite: [{"id":2,"parent":0,"detail":"SCAN tasks"}] hoặc text QUERY PLAN',
    analyzeButton: 'Phân tích Kế hoạch SQL',
    samplePrefix: 'Nạp mẫu nhanh:',
    loadSample: 'Nạp mẫu',
    loadingSample: 'Đang nạp...',
    sampleLoadFailed: 'Không tải được file mẫu kế hoạch SQL.',
    activePlan: 'Kế hoạch SQL đang mở',
    pastedSource: 'Kế hoạch SQL vừa dán',
    clearPlan: 'Xóa kế hoạch',
    treeTitle: 'Cây kế hoạch thực thi SQL',
    treeHint: 'Kéo để di chuyển • Cuộn để phóng to/thu nhỏ • Bấm vào node để xem chi tiết',
    dialects: {
      postgresql: 'PostgreSQL',
      sqlserver: 'SQL Server',
      mysql: 'MySQL / MariaDB',
      sqlite: 'SQLite',
    },
    exportGuideTitle: 'Cách xuất Execution Plan từ công cụ Database',
    exportHints: {
      postgresql: {
        label: 'PostgreSQL',
        command: 'EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) SELECT ...;',
      },
      sqlserver: {
        label: 'SQL Server (SSMS)',
        command: 'Ctrl+M → Save Execution Plan As (.sqlplan) hoặc SET STATISTICS XML ON;',
      },
      mysql: {
        label: 'MySQL / MariaDB',
        command: 'EXPLAIN FORMAT=JSON SELECT ...;',
      },
      sqlite: {
        label: 'SQLite',
        command: 'EXPLAIN QUERY PLAN SELECT ...; (JSON rows hoặc text CLI)',
      },
    },
    errors: {
      EMPTY_INPUT: 'Dữ liệu kế hoạch SQL đang trống.',
      INVALID_JSON: 'Dữ liệu không đúng định dạng JSON, XML hoặc text SQLite EXPLAIN QUERY PLAN.',
      INVALID_SCHEMA:
        'Cấu trúc kế hoạch SQL không hợp lệ (cần PostgreSQL JSON, SQL Server .sqlplan XML, MySQL FORMAT=JSON hoặc SQLite EXPLAIN QUERY PLAN).',
      TOO_LARGE: 'File kế hoạch SQL vượt quá giới hạn 5 MB trên trình duyệt.',
    },
    bottleneckBadge: (pct) => `NGHẼN: ${pct}% thời gian`,
    scanWarnBadge: 'Quét toàn bảng',
    mismatchBadge: 'Lệch ước lượng dòng',
    indexedBadge: 'Quét qua Index',
    okBadge: 'Node thực thi',
    sqliteStrategyHint: 'Kế hoạch SQLite (chỉ chiến lược quét • không có ms/dòng)',
    rowsRemoved: (count) => `đã lọc bỏ: ${count} dòng`,
    estVsActual: (est, actual) => `ước tính: ${est} vs thực tế: ${actual}`,
    inspector: {
      title: 'Chi tiết SQL Node',
      empty: 'Bấm vào một node trên cây để xem buffer, số dòng ước lượng và cảnh báo.',
      actualTime: 'Thời gian / chi phí',
      timeShare: 'Tỷ trọng tổng',
      bufferHits: 'Đọc RAM (Logical/Hit)',
      diskReads: 'Đọc đĩa (Physical)',
      rowEstimation: 'Ước lượng số dòng',
      estimated: 'Ước tính (Est.)',
      actual: 'Thực tế (Actual)',
      rowsRemoved: 'Số dòng bị lọc bỏ',
      findingsHeading: 'Phát hiện từ Rule Engine',
      noFindings: 'Node này không có điểm nghẽn nào.',
    },
  },
  ai: {
    heading: 'Chẩn đoán nguyên nhân gốc bằng AI',
    subtitle:
      'Chỉ gửi bản tóm tắt lỗi đã lọc sạch (~180 tokens) — tuyệt đối không gửi file gốc hay bí mật.',
    cachedBadge: 'Kết quả AI đã lưu sẵn • 0 lượt gọi API',
    tokenBadge: (tokens) => `~${tokens} tokens • chỉ bản tóm tắt sạch`,
    runButton: 'Chẩn đoán bằng AI',
    rerunButton: 'Chạy lại chẩn đoán AI',
    running: 'Đang gửi tóm tắt gọn cho AI phân tích...',
    noFindingsHint:
      'Rule Engine chưa bắt lỗi nào, nhưng bạn vẫn có thể gọi AI nếu cần kiểm tra tổng quan.',
    rootCause: 'Nguyên nhân gốc',
    impact: 'Tác động',
    suggestedFix: 'Cách sửa đề xuất',
    codeSnippet: 'Đoạn code / SQL gợi ý',
    copyCode: 'Sao chép code',
    errors: {
      notConfigured:
        'Server chưa cấu hình AI (cần điền AI_API_KEY trong file .env.local).',
      rateLimited:
        'Đã vượt giới hạn gọi AI (10 lần/phút). Vui lòng đợi lát rồi thử lại.',
      providerFailed:
        'Nhà cung cấp AI phản hồi lỗi hoặc quá thời gian chờ. Vui lòng thử lại.',
      generic: 'Không thể chẩn đoán bằng AI lúc này. Vui lòng thử lại.',
    },
  },
  share: {
    button: 'Chia sẻ',
    modalTitle: 'Chia sẻ bản chụp sạch (Snapshot)',
    modalSubtitle:
      'Tạo link chỉ đọc (/s/[id]). Server sẽ quét Redactor lần 2 trước khi lưu PostgreSQL.',
    titleLabel: 'Tiêu đề bản chụp',
    ttlLabel: 'Tự động hết hạn sau',
    ttlOption: (days) => `${days} ngày`,
    includesAi: 'Kèm kết quả chẩn đoán AI (lưu sẵn cho người xem)',
    noAiYet: 'Chưa kèm kết quả AI',
    privacyNote:
      'Chỉ lưu metadata, timing và dữ liệu đã che bí mật. File .har gốc & mật khẩu không bao giờ bị tải lên.',
    createButton: 'Tạo link chia sẻ',
    creating: 'Đang lưu bản chụp sạch...',
    close: 'Đóng',
    successHeading: 'Đã tạo link chia sẻ thành công',
    shareUrlLabel: 'Đường dẫn chia sẻ (chỉ đọc)',
    copyLink: 'Sao chép link',
    openSnapshot: 'Mở xem ngay',
    deleteTokenLabel: 'Chìa khóa xóa (đã tự lưu trên trình duyệt này)',
    deleteTokenSavedHint:
      'Đã lưu sẵn trong localStorage để bạn tự xóa sau này. Hãy sao chép nếu muốn xóa từ máy khác.',
    copyToken: 'Sao chép mã xóa',
    serverRescanNote: (count) =>
      count > 0
        ? `Server quét lại và che thêm ${count} trường nhạy cảm.`
        : 'Server quét lại xác nhận sạch 0 bí mật.',
    errors: {
      notConfigured:
        'Server chưa cấu hình kho lưu trữ (thiếu DATABASE_URL).',
      tooLarge: 'Dữ liệu bản chụp vượt quá giới hạn chia sẻ 512 KB.',
      rateLimited:
        'Bạn chia sẻ quá nhanh (20 lần/phút). Vui lòng đợi lát rồi thử lại.',
      generic: 'Không thể tạo link chia sẻ. Vui lòng thử lại.',
    },
  },
  snapshot: {
    loading: 'Đang tải bản chụp được chia sẻ...',
    readOnlyBadge: 'Bản chụp chia sẻ • Chỉ đọc',
    openAnalyzer: 'Phân tích file mới',
    backHome: 'Phân tích file của bạn',
    createdAt: 'Tạo lúc',
    expiresAt: 'Hết hạn',
    redactedBadge: (count) => `Đã che ${count} trường nhạy cảm`,
    notFoundTitle: 'Không tìm thấy hoặc bản chụp đã hết hạn',
    notFoundBody:
      'Đường dẫn này không tồn tại, đã quá hạn tự xóa, hoặc đã bị người tạo xóa vĩnh viễn.',
    loadErrorTitle: 'Không tải được bản chụp',
    deleteHeading: 'Quyền quản lý bản chụp',
    ownerKeyFound: 'Máy này đang giữ chìa khóa xóa',
    guestDeleteHint: 'Bạn là người tạo trên máy khác?',
    deleteButton: 'Xóa bản chụp',
    confirmDelete: 'Xác nhận xóa vĩnh viễn',
    cancel: 'Hủy',
    deleting: 'Đang xóa...',
    manualTokenToggle: 'Nhập mã xóa',
    manualTokenPlaceholder: 'Dán deleteToken vào đây...',
    deletedTitle: 'Đã xóa vĩnh viễn bản chụp',
    deletedBody:
      'Bản chụp đã bị xóa khỏi PostgreSQL và đường dẫn này không còn truy cập được nữa.',
    deleteForbidden: 'Sai mã xóa (HTTP 403 Forbidden).',
    deleteError: 'Không thể xóa bản chụp. Vui lòng thử lại.',
  },
  live: {
    heading: 'Local Live Stream',
    subtitle:
      'Theo dõi trực tiếp request HTTP và lỗi SQL N+1 từ server dev trên máy cá nhân (bộ đệm RAM 200 sự kiện).',
    endpointLabel: 'Cổng nhận Log',
    status: {
      connected: 'Đã kết nối • Polling 1.5s',
      disconnected: 'Chưa bật Collector • Đang kiểm tra localhost (1.5s)',
      paused: 'Đã tạm dừng',
      hostedDemo: 'Chế độ Demo (HTTPS) • Tắt gọi localhost',
    },
    actions: {
      pause: 'Tạm dừng',
      resume: 'Tiếp tục',
      clear: 'Xóa luồng',
      simulate: 'Giả lập Request',
      simulating: 'Đang gửi...',
    },
    hostedBannerTitle: 'Đang chạy trên bản HTTPS (Chế độ Demo)',
    hostedBannerBody:
      'Trình duyệt chặn trang HTTPS gọi về http://127.0.0.1:3001 (Mixed Content / CORS). Bấm "Giả lập Request" để thử ngay Rule Engine tại đây, hoặc chạy NetLens ở máy local để bắt log thật:',
    offlineBannerTitle: 'Local Collector chưa được khởi chạy',
    offlineBannerBody:
      'Bật máy chủ Collector trong terminal để nhận request thật từ backend dev, hoặc bấm "Giả lập Request" để xem thử luồng phân tích ngay:',
    localStepsTitle: 'Chạy cục bộ với 2 lệnh',
    copyCmd: 'Sao chép',
    tableTitle: 'Luồng Request trực tiếp',
    eventsCount: (count, max) => `${count} / ${max} sự kiện`,
    searchPlaceholder: 'Tìm method hoặc route...',
    filters: {
      all: 'Tất cả',
      issues: 'Có lỗi',
      nPlusOne: 'N+1 SQL',
    },
    columns: {
      time: 'Thời gian',
      method: 'Method',
      route: 'Route',
      duration: 'Độ trễ',
      sql: 'SQL',
      issue: 'Cảnh báo',
      status: 'HTTP',
    },
    emptyTitle: 'Chưa có sự kiện live nào',
    emptyBody:
      'Bấm "Giả lập Request" hoặc gửi POST tới http://127.0.0.1:3001/api/ingest.',
    emptyPausedBody: 'Bấm Tiếp tục để nhận lại sự kiện mới.',
    noMatches: 'Không có sự kiện nào khớp bộ lọc hoặc từ khóa.',
    issueLabels: {
      nPlusOne: (sqlCount) => `N+1 (${sqlCount} SQL)`,
      duplicate: 'Gọi trùng',
      heavy: 'Payload nặng',
      slow: 'TTFB chậm',
      serverError: 'Lỗi 5xx',
      clientError: 'Lỗi 4xx',
      ok: 'Ổn',
    },
    redactedHint: (count) => `Đã che ${count} bí mật`,
    quickConnect: {
      title: 'Kết nối nhanh Middleware (6 nền tảng)',
      subtitle: 'Copy middleware chạy ở môi trường dev để đẩy API & câu SQL thật vào Collector',
      securityNote:
        'Chỉ chạy ở DEV • Tuyệt đối không gửi Authorization/Cookie • Gửi nền timeout <= 500ms',
      fileLabel: 'File gắn code',
      envLabel: 'Biến bật',
      sqlLabel: 'Hỗ trợ SQL',
      copySnippet: 'Sao chép code',
    },
  },
  errors: {
    EMPTY_INPUT: 'File trống hoặc không có request nào trong log.entries.',
    INVALID_JSON: 'File không đúng định dạng JSON hợp lệ.',
    INVALID_SCHEMA: 'Cấu trúc HAR không hợp lệ (thiếu log.entries hoặc request.url).',
    TOO_LARGE: 'File vượt quá giới hạn 30 MB trên trình duyệt.',
  },
};

export const DICTIONARIES: Record<Locale, Dictionary> = { en, vi };
