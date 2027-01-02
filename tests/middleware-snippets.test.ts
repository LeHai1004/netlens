import { describe, expect, it } from 'vitest';

import { MIDDLEWARE_SNIPPETS } from '@/lib/middleware-snippets';

describe('middleware-snippets (Step 18 security & coverage)', () => {
  it('provides 6 backend stacks including ASP.NET Core + EF Core, Next.js, Express, FastAPI, Flask, Spring Boot', () => {
    const ids = MIDDLEWARE_SNIPPETS.map((s) => s.id);
    expect(ids).toEqual([
      'aspnet',
      'nextjs',
      'express',
      'fastapi',
      'flask',
      'springboot',
    ]);
  });

  it('targets local collector ingest endpoint and never forwards Authorization or Cookie headers', () => {
    for (const snippet of MIDDLEWARE_SNIPPETS) {
      expect(snippet.code).toContain('http://127.0.0.1:3001/api/ingest');
      expect(snippet.code).toContain('sqlLogs');
      expect(snippet.code.toLowerCase()).not.toContain('authorization');
      expect(snippet.code.toLowerCase()).not.toContain('cookie');
      expect(snippet.noteEn.trim().length).toBeGreaterThan(20);
      expect(snippet.noteVi.trim().length).toBeGreaterThan(20);
    }
  });

  it('gates every snippet behind a development/env guard and uses safe cleanup patterns', () => {
    for (const snippet of MIDDLEWARE_SNIPPETS) {
      const hasDevGuard =
        snippet.code.includes('IsDevelopment') ||
        snippet.code.includes("NODE_ENV !== 'development'") ||
        snippet.code.includes('NETLENS_ENABLED') ||
        snippet.code.includes('@Profile("dev")');
      expect(hasDevGuard).toBe(true);
    }

    const aspnet = MIDDLEWARE_SNIPPETS.find((s) => s.id === 'aspnet')!;
    expect(aspnet.code).toContain('ConcurrentQueue');
    expect(aspnet.code).toContain('finally');
    expect(aspnet.code).toContain('NetLensContext.SqlLogs.Value = null');

    const nextjs = MIDDLEWARE_SNIPPETS.find((s) => s.id === 'nextjs')!;
    expect(nextjs.envHint).toContain('NETLENS_ENABLED=true');
    expect(nextjs.code).toContain('resolveIngestUrl');
    expect(nextjs.code).toContain('finally');

    const fastapi = MIDDLEWARE_SNIPPETS.find((s) => s.id === 'fastapi')!;
    expect(fastapi.code).toContain('ThreadPoolExecutor(max_workers=2');
    expect(fastapi.code).toContain('_is_dev');

    const flask = MIDDLEWARE_SNIPPETS.find((s) => s.id === 'flask')!;
    expect(flask.code).toContain('ThreadPoolExecutor(max_workers=2');
    expect(flask.code).toContain('_is_dev');
  });
});
