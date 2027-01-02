import { index, jsonb, pgTable, text, timestamp } from 'drizzle-orm/pg-core';
import type {
  AIDiagnosis,
  SnapshotPayload,
  SnapshotSummaryStats,
} from '../validation';

export type { SnapshotPayload, SnapshotSummaryStats };

export type SnapshotKind = 'har' | 'explain';

export const snapshots = pgTable(
  'snapshots',
  {
    id: text('id').primaryKey(),
    kind: text('kind').$type<SnapshotKind>().notNull(),
    title: text('title').notNull(),
    summaryStats: jsonb('summary_stats')
      .$type<SnapshotSummaryStats>()
      .notNull(),
    payloadJson: jsonb('payload_json').$type<SnapshotPayload>().notNull(),
    aiResult: jsonb('ai_result').$type<AIDiagnosis | null>(),
    deleteTokenHash: text('delete_token_hash'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  },
  (table) => [index('idx_snapshots_expires_at').on(table.expiresAt)]
);

export type SnapshotRow = typeof snapshots.$inferSelect;
export type NewSnapshotRow = typeof snapshots.$inferInsert;
