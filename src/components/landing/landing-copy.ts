import type { Locale } from '@/lib/i18n';

export type ChapterId = 'hero' | 'privacy' | 'waterfall' | 'sql' | 'start';

export interface ChapterCopy {
  id: ChapterId;
  pillStatus: string;
  headline: string;
  body: string;
}

export interface LandingCopy {
  skipToContent: string;
  topBar: {
    workerPill: string;
    privacyPill: string;
    enginesPill: string;
    openSourcePill: string;
  };
  dock: {
    ariaLabel: string;
    features: string;
    privacy: string;
    sql: string;
    start: string;
    github: string;
    githubAria: string;
    toggleLocaleLabel: string;
    toggleLocaleAria: string;
    launchApp: string;
  };
  heroActions: {
    primaryCta: string;
    secondaryCta: string;
    scrollHint: string;
  };
  chapters: Record<ChapterId, ChapterCopy>;
  stage: {
    hero: {
      panelTitle: string;
      badge: string;
      metrics: ReadonlyArray<{ label: string; value: string; tone: 'emerald' | 'blue' | 'amber' | 'red' }>;
      previewLabel: string;
      openSampleCta: string;
    };
    privacy: {
      panelTitle: string;
      toggleRaw: string;
      toggleRedacted: string;
      devtoolsProof: string;
      colField: string;
      colValue: string;
      rules: { jwt: string; cookie: string; query: string; apiKey: string };
      auditLink: string;
    };
    waterfall: {
      panelTitle: string;
      stat: string;
      compressionLabel: string;
      reductionBadge: string;
      rawTokens: string;
      compactTokens: string;
      flags: {
        nPlusOne: string;
        heavyPayload: string;
        duplicate: string;
        healthy: string;
      };
    };
    sql: {
      panelTitle: string;
      bottleneckTag: string;
      indexedTag: string;
      mismatchNote: string;
      copyCmdLabel: string;
      copiedLabel: string;
      copyUnavailable: string;
      openSqlCta: string;
    };
    start: {
      panelTitle: string;
      webTitle: string;
      webDesc: string;
      webCta: string;
      localTitle: string;
      localDesc: string;
      stacksLabel: string;
      liveCta: string;
      copyLabel: string;
      copiedLabel: string;
      copyUnavailable: string;
    };
  };
  footer: {
    tagline: string;
    license: string;
    security: string;
    contributing: string;
  };
}

const EN: LandingCopy = {
  skipToContent: 'Skip to main content',
  topBar: {
    workerPill: 'Web Worker · 1 ms',
    privacyPill: '0 bytes uploaded',
    enginesPill: 'PG · MSSQL · MySQL · SQLite',
    openSourcePill: 'MIT Open Source',
  },
  dock: {
    ariaLabel: 'NetLens navigation dock',
    features: 'Overview',
    privacy: 'Privacy',
    sql: 'SQL Tree',
    start: 'Get Started',
    github: 'GitHub',
    githubAria: 'NetLens source code on GitHub',
    toggleLocaleLabel: 'Tiếng Việt',
    toggleLocaleAria: 'Switch language to Vietnamese',
    launchApp: 'Launch App',
  },
  heroActions: {
    primaryCta: 'Launch Web App',
    secondaryCta: 'Try SQL EXPLAIN',
    scrollHint:
      'The bar up top works. Scroll down to watch each layer—or click any pill.',
  },
  chapters: {
    hero: {
      id: 'hero',
      pillStatus: 'Ready · Local HAR & SQL Observability',
      headline: 'The trace lens that keeps secrets local.',
      body: 'NetLens inspects Chrome DevTools .har captures and Multi-DB SQL plans right inside your browser Web Worker. Free, zero-auth, and open source.',
    },
    privacy: {
      id: 'privacy',
      pillStatus: 'Privacy Shield · 11 Secrets Scrubbed',
      headline: 'Zero bytes leave your machine.',
      body: 'Every JWT, session cookie, API key, email, and OAuth token is scrubbed in your browser before you ever inspect or share. Open F12 -> Network to verify 0 outbound requests.',
    },
    waterfall: {
      id: 'waterfall',
      pillStatus: 'Rule Engine · N+1 SQL (12x) · 1.24s',
      headline: 'Spot N+1 queries and slow TTFB instantly.',
      body: 'A deterministic 2-tier rule engine flags N+1 SQL loops, duplicate calls, and heavy payloads locally—compressing 45,000 raw tokens to ~180 tokens if you opt into AI diagnosis.',
    },
    sql: {
      id: 'sql',
      pillStatus: '4 SQL Engines · Seq Scan 92%',
      headline: 'One execution tree for four databases.',
      body: 'Drop a SQL Server .sqlplan XML file, paste PostgreSQL or MySQL EXPLAIN JSON, or feed SQLite EXPLAIN QUERY PLAN. Full table scans and 400x row mismatches light up immediately.',
    },
    start: {
      id: 'start',
      pillStatus: 'Collector 127.0.0.1:3001 · 6 Stacks',
      headline: 'Open in browser. Or stream live local traffic.',
      body: 'Use the hosted web app right now with built-in sample captures, or run the zero-dependency loopback collector locally to catch live N+1 bugs across 6 backend stacks.',
    },
  },
  stage: {
    hero: {
      panelTitle: 'Sample Capture · slow-ecommerce.har',
      badge: 'Web Worker Active',
      metrics: [
        { label: 'Uploaded', value: '0 B', tone: 'emerald' },
        { label: 'Scrubbed', value: '11 fields', tone: 'blue' },
        { label: 'Total Load', value: '1.24 s', tone: 'amber' },
        { label: 'Bottlenecks', value: '3 found', tone: 'red' },
      ],
      previewLabel: 'Live deterministic pipeline (70% local · 30% opt-in AI)',
      openSampleCta: 'Open interactive workspace',
    },
    privacy: {
      panelTitle: 'Privacy Redaction Proof',
      toggleRaw: 'Raw HAR',
      toggleRedacted: 'Sanitized',
      devtoolsProof: 'F12 -> Network -> 0 outbound requests',
      colField: 'Field',
      colValue: 'Value',
      rules: {
        jwt: 'JWT / Bearer',
        cookie: 'Cookie',
        query: 'URL Token',
        apiKey: 'API Key',
      },
      auditLink: 'Inspect redactor.ts on GitHub',
    },
    waterfall: {
      panelTitle: 'HTTP Waterfall & Context Compression',
      stat: 'Top 4 of 7 sample requests · 1.24s total',
      compressionLabel: 'Opt-in AI context compression',
      reductionBadge: '99.6% smaller',
      rawTokens: '~45,000 raw HAR tokens',
      compactTokens: '~180 double-redacted tokens',
      flags: {
        nPlusOne: 'N+1 (12 SQL)',
        heavyPayload: '452 KB Payload',
        duplicate: 'Duplicate x3',
        healthy: 'Healthy',
      },
    },
    sql: {
      panelTitle: 'Multi-DB SQL EXPLAIN Tree',
      bottleneckTag: 'Bottleneck · 92%',
      indexedTag: 'Indexed',
      mismatchNote: 'Est 120 vs Actual 48,200 (401x mismatch)',
      copyCmdLabel: 'Copy',
      copiedLabel: 'Copied',
      copyUnavailable: 'Clipboard unavailable',
      openSqlCta: 'Open full SQL tree in /app',
    },
    start: {
      panelTitle: 'Run NetLens Your Way',
      webTitle: 'Instant Web App (Zero Install)',
      webDesc:
        'Open /app directly in Chrome or Edge. Includes sample .har & 4-DB SQL plans with zero signup.',
      webCta: 'Launch Web App',
      localTitle: 'Local Live Stream Collector (Node 24+)',
      localDesc:
        'Binds strictly to 127.0.0.1:3001 (RAM 200 ring buffer) with dev-only middleware snippets.',
      stacksLabel: 'Included dev middleware snippets',
      liveCta: 'Open Live Stream & Snippets',
      copyLabel: 'Copy',
      copiedLabel: 'Copied',
      copyUnavailable: 'Clipboard unavailable',
    },
  },
  footer: {
    tagline: 'Local-First HAR & Multi-DB SQL Observability',
    license: 'MIT License',
    security: 'Security',
    contributing: 'Contributing',
  },
};

const VI: LandingCopy = {
  skipToContent: 'Bỏ qua đến nội dung chính',
  topBar: {
    workerPill: 'Web Worker · 1 ms',
    privacyPill: '0 byte rời máy',
    enginesPill: 'PG · MSSQL · MySQL · SQLite',
    openSourcePill: 'Mã nguồn mở MIT',
  },
  dock: {
    ariaLabel: 'Thanh điều hướng NetLens',
    features: 'Tổng quan',
    privacy: 'Bảo mật',
    sql: 'Cây SQL',
    start: 'Bắt đầu',
    github: 'GitHub',
    githubAria: 'Mã nguồn NetLens trên GitHub',
    toggleLocaleLabel: 'English',
    toggleLocaleAria: 'Chuyển ngôn ngữ sang Tiếng Anh',
    launchApp: 'Mở Web App',
  },
  heroActions: {
    primaryCta: 'Mở Web App ngay',
    secondaryCta: 'Thử SQL EXPLAIN',
    scrollHint:
      'Thanh trên cùng bấm được. Cuộn xuống để xem từng lớp hoạt động—hoặc bấm chọn trực tiếp.',
  },
  chapters: {
    hero: {
      id: 'hero',
      pillStatus: 'Sẵn sàng · Phân tích HAR & SQL Cục bộ',
      headline: 'Thấu kính soi lỗi giữ trọn bí mật tại máy.',
      body: 'NetLens phân tích file .har của Chrome DevTools và cây thực thi SQL đa hệ ngay trong Web Worker trình duyệt. Miễn phí, không cần đăng nhập, mã nguồn mở.',
    },
    privacy: {
      id: 'privacy',
      pillStatus: 'Lá chắn Bảo mật · Đã che 11 bí mật',
      headline: '0 byte rời khỏi trình duyệt của bạn.',
      body: 'Mọi JWT, Cookie phiên, API Key, Email và token URL đều được che sạch ngay tại máy trước khi xem hay chia sẻ. Mở F12 -> Network để tự kiểm chứng 0 request ra ngoài.',
    },
    waterfall: {
      id: 'waterfall',
      pillStatus: 'Rule Engine · N+1 SQL (12x) · 1.24s',
      headline: 'Bắt sống lỗi N+1 và TTFB chậm trong 1 ms.',
      body: 'Rule Engine 2 tầng xác định tự động chỉ mặt vòng lặp N+1 SQL, gọi API trùng lặp và payload nặng—nén 45,000 token thô xuống còn ~180 token khi bạn chủ động hỏi AI.',
    },
    sql: {
      id: 'sql',
      pillStatus: '4 Hệ SQL · Quét toàn bảng 92%',
      headline: 'Một cây thực thi cho bốn hệ cơ sở dữ liệu.',
      body: 'Kéo thả file .sqlplan XML của SQL Server, dán JSON của PostgreSQL hoặc MySQL, hay kết quả EXPLAIN QUERY PLAN của SQLite. Quét toàn bảng và lệch ước lượng hiện đỏ ngay lập tức.',
    },
    start: {
      id: 'start',
      pillStatus: 'Collector 127.0.0.1:3001 · 6 Nền tảng',
      headline: 'Dùng ngay trên web. Hoặc bắt log dev trực tiếp.',
      body: 'Mở thẳng Web App với sẵn bộ file mẫu 1-click, hoặc chạy Local Collector độc lập trên máy để theo dõi API & câu SQL N+1 theo thời gian thực cho 6 nền tảng backend.',
    },
  },
  stage: {
    hero: {
      panelTitle: 'Dữ liệu mẫu · slow-ecommerce.har',
      badge: 'Web Worker đang chạy',
      metrics: [
        { label: 'Gửi lên mạng', value: '0 B', tone: 'emerald' },
        { label: 'Đã che sạch', value: '11 trường', tone: 'blue' },
        { label: 'Tổng thời gian', value: '1.24 s', tone: 'amber' },
        { label: 'Điểm nghẽn', value: '3 lỗi', tone: 'red' },
      ],
      previewLabel: 'Kiến trúc 70% Engine xác định cục bộ · 30% AI tùy chọn',
      openSampleCta: 'Mở không gian phân tích đầy đủ',
    },
    privacy: {
      panelTitle: 'Đối chiếu Che Bí Mật (Trước / Sau)',
      toggleRaw: 'HAR gốc',
      toggleRedacted: 'Đã che sạch',
      devtoolsProof: 'F12 -> Network -> 0 request rời máy',
      colField: 'Trường',
      colValue: 'Giá trị',
      rules: {
        jwt: 'JWT / Bearer',
        cookie: 'Cookie',
        query: 'Token URL',
        apiKey: 'API Key',
      },
      auditLink: 'Soi mã nguồn redactor.ts trên GitHub',
    },
    waterfall: {
      panelTitle: 'Biểu đồ Waterfall & Nén Ngữ Cảnh AI',
      stat: 'Top 4 / 7 request mẫu · tổng 1.24s',
      compressionLabel: 'Nén ngữ cảnh khi bấm Chẩn đoán AI',
      reductionBadge: 'Nhẹ hơn 99.6%',
      rawTokens: '~45,000 token HAR thô',
      compactTokens: '~180 token đã lọc sạch 2 tầng',
      flags: {
        nPlusOne: 'N+1 (12 SQL)',
        heavyPayload: 'Payload 452 KB',
        duplicate: 'Trùng lặp x3',
        healthy: 'Ổn định',
      },
    },
    sql: {
      panelTitle: 'Cây Thực Thi SQL Đa Hệ (Multi-DB)',
      bottleneckTag: 'Điểm nghẽn · 92%',
      indexedTag: 'Có Index',
      mismatchNote: 'Ước lượng 120 vs Thực tế 48,200 (lệch 401x)',
      copyCmdLabel: 'Sao chép',
      copiedLabel: 'Đã chép',
      copyUnavailable: 'Không hỗ trợ clipboard',
      openSqlCta: 'Mở cây SQL đầy đủ trong /app',
    },
    start: {
      panelTitle: 'Chọn Cách Chạy NetLens',
      webTitle: 'Web App Trực Tuyến (Không Cần Cài)',
      webDesc:
        'Mở thẳng /app trên Chrome hoặc Edge. Có sẵn file mẫu .har & 4 hệ SQL, không cần đăng nhập.',
      webCta: 'Mở Web App ngay',
      localTitle: 'Local Live Stream Collector (Node 24+)',
      localDesc:
        'Chỉ lắng nghe 127.0.0.1:3001 (bộ đệm RAM 200) kèm sẵn snippet middleware chạy ở môi trường dev.',
      stacksLabel: 'Có sẵn snippet dev cho 6 nền tảng',
      liveCta: 'Mở Live Stream & 6 Snippet',
      copyLabel: 'Sao chép',
      copiedLabel: 'Đã chép',
      copyUnavailable: 'Không hỗ trợ clipboard',
    },
  },
  footer: {
    tagline: 'Phân tích HAR & Đa hệ SQL Ưu tiên Cục bộ',
    license: 'Giấy phép MIT',
    security: 'Bảo mật',
    contributing: 'Đóng góp',
  },
};

export const LANDING_COPY: Record<Locale, LandingCopy> = {
  en: EN,
  vi: VI,
};
