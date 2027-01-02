import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

const APP_URL =
  process.env.NEXT_PUBLIC_APP_URL ?? 'https://netlens-three.vercel.app';

export const metadata: Metadata = {
  metadataBase: new URL(APP_URL),
  title: {
    default: 'NetLens — Local-First HAR & Multi-DB SQL Observability',
    template: '%s · NetLens',
  },
  description:
    'Analyze Chrome DevTools .har captures and Multi-DB SQL execution plans (PostgreSQL, SQL Server, MySQL/MariaDB, SQLite) locally in your browser Web Worker with deterministic secret redaction and bottleneck detection.',
  keywords: [
    'NetLens',
    'HAR analyzer',
    'Chrome DevTools',
    'SQL EXPLAIN',
    'PostgreSQL',
    'SQL Server sqlplan',
    'MySQL EXPLAIN JSON',
    'SQLite EXPLAIN QUERY PLAN',
    'N+1 SQL detector',
    'local-first observability',
  ],
  openGraph: {
    type: 'website',
    siteName: 'NetLens',
    title: 'NetLens — Local-First HAR & Multi-DB SQL Observability',
    description:
      'Analyze .har traces and SQL execution plans (PostgreSQL, SQL Server, MySQL, SQLite) locally in your browser with 0-byte secret redaction and AI diagnosis.',
    url: APP_URL,
  },
  twitter: {
    card: 'summary_large_image',
    title: 'NetLens — Local-First HAR & Multi-DB SQL Observability',
    description:
      'Local-first HAR waterfall, Multi-DB SQL EXPLAIN tree, privacy redaction proof, and live dev stream collector.',
  },
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-canvas text-zinc-100">{children}</body>
    </html>
  );
}
