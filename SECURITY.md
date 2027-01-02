# Security Policy

NetLens is designed around a **Local-First, Privacy-First** architecture because Chrome DevTools `.har` captures and SQL execution plans frequently contain live session tokens, cookies, API keys, and PII.

## Supported Versions

| Version / Branch | Supported |
| :--- | :---: |
| `main` (Production release) | ✅ |
| `develop` (Active integration) | ✅ |

## Security Architecture Highlights

- **Layer 1 — Client-Side Web Worker Processing:** `.har` parsing, deterministic secret redaction (JWT/Bearer, Cookies, API/CSRF/Session headers, Emails/Phones, sensitive URL query & `#fragment` params), and rule analysis execute locally in the browser (`0 bytes` uploaded during local analysis).
- **Layer 2 — Server-Side Defense-in-Depth:** Both `POST /api/analyze` (`<= 8 KB`) and `POST /api/snapshots` (`<= 512 KB`) enforce streaming byte caps, iterative Zod depth (`<= 64`) & node (`<= 2,000`) bounds, rate limiting, and mandatory Layer-2 server-side redaction before calling AI providers or writing to PostgreSQL.
- **Zero-Auth Capability Snapshots:** Shared snapshots use unguessable `nanoid(10)` capability URLs (`/s/[id]`), auto-expire (`1–30` days), and store only the SHA-256 hash (`delete_token_hash`) of the 192-bit deletion token compared in constant time (`crypto.timingSafeEqual`).
- **Local Collector Isolation (`collector/server.ts`):** Strictly binds to loopback (`127.0.0.1` / `localhost` / `::1`), enforces `Host` header DNS-rebinding guards, strict CORS `Origin` allowlists, `64 KB` payload limits, and an in-memory 200-event ring buffer. Never deployed to public hosting.

## Reporting a Vulnerability

Please **do not** open a public GitHub Issue for security vulnerabilities (such as redaction bypasses, XSS, DoS, or collector CORS/DNS-rebinding flaws).

Instead, report privately via **GitHub Security Advisories**:
1. Go to `https://github.com/LeHai1004/netlens/security/advisories/new`.
2. Include a clear description, affected file(s) or endpoint(s), and a minimal reproduction payload (using dummy/fake secrets only).

We aim to acknowledge reports within **48 hours** and publish a verified fix with regression tests as quickly as possible.
