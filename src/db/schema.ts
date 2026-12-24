import {
  type AnyPgColumn,
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  real,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  vector,
} from 'drizzle-orm/pg-core';

import { geographyPoint4326 } from './custom-types';

export const userRoleEnum = pgEnum('user_role', ['residents', 'moderators', 'analysts']);

export const issueCategoryEnum = pgEnum('issue_category', [
  'pothole',
  'garbage',
  'water_leakage',
  'streetlight',
  'drainage',
]);

export const open311StatusEnum = pgEnum('open311_status', ['open', 'closed']);

export const workflowStatusEnum = pgEnum('workflow_status', [
  'reported',
  'in_progress',
  'needs_review',
  'reopened',
  'resolved',
  'merged',
  'rejected',
]);

export const jurisdictionEnum = pgEnum('jurisdiction', [
  'MCD',
  'PWD',
  'DJB',
  'NDMC',
  'DDA',
  'Noida Authority',
  'GMDA',
]);

export const languageCodeEnum = pgEnum('language_code', ['en', 'hi', 'hinglish']);

export const mediaTypeEnum = pgEnum('media_type', ['photo', 'audio', 'text']);

export const timelineVisibilityEnum = pgEnum('timeline_visibility', ['public', 'internal']);

export const confidenceTierEnum = pgEnum('confidence_tier', [
  'auto_link',
  'confirm_prompt',
  'new_issue',
]);

export const aiModeEnum = pgEnum('ai_mode', ['live_aws', 'demo_fallback']);

export const userProfiles = pgTable('user_profiles', {
  id: uuid('id').defaultRandom().primaryKey(),
  cognitoSub: text('cognito_sub').notNull().unique(),
  displayName: text('display_name').notNull(),
  email: text('email').notNull(),
  role: userRoleEnum('role').notNull().default('residents'),
  hideNamePublicly: boolean('hide_name_publicly').notNull().default(false),
  isSeedPersona: boolean('is_seed_persona').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const canonicalIssues = pgTable(
  'canonical_issues',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    publicKey: text('public_key').notNull().unique(),
    title: text('title').notNull(),
    summaryEn: text('summary_en').notNull(),
    language: languageCodeEnum('language').notNull(),
    category: issueCategoryEnum('category').notNull(),
    open311Status: open311StatusEnum('open311_status').notNull().default('open'),
    workflowStatus: workflowStatusEnum('workflow_status').notNull().default('reported'),
    severity: integer('severity').notNull(),
    wardZone: text('ward_zone').notNull(),
    areaLabel: text('area_label').notNull(),
    jurisdiction: jurisdictionEnum('jurisdiction').notNull(),
    location: geographyPoint4326('location').notNull(),
    lat: doublePrecision('lat').notNull(),
    lng: doublePrecision('lng').notNull(),
    embedding: vector('embedding', { dimensions: 1024 }),
    embeddingModel: text('embedding_model').notNull().default('local-seeded-v1'),
    evidenceCount: integer('evidence_count').notNull().default(0),
    confirmCount: integer('confirm_count').notNull().default(0),
    uniqueReporters: integer('unique_reporters').notNull().default(0),
    corroborationScore: real('corroboration_score').notNull().default(0),
    priorityIndex: real('priority_index').notNull().default(0),
    isCanonicalHighlight: boolean('is_canonical_highlight').notNull().default(false),
    mergedIntoIssueId: uuid('merged_into_issue_id').references(
      (): AnyPgColumn => canonicalIssues.id,
    ),
    resolutionNote: text('resolution_note'),
    version: integer('version').notNull().default(1),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('canonical_issues_location_gist').using('gist', table.location),
    index('canonical_issues_embedding_hnsw').using(
      'hnsw',
      table.embedding.op('vector_cosine_ops'),
    ),
    index('canonical_issues_status_idx').on(table.open311Status, table.workflowStatus),
    index('canonical_issues_category_jurisdiction_idx').on(
      table.category,
      table.jurisdiction,
    ),
    index('canonical_issues_merged_into_idx').on(table.mergedIntoIssueId),
  ],
);

export const reports = pgTable(
  'reports',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    reporterId: uuid('reporter_id')
      .notNull()
      .references(() => userProfiles.id),
    canonicalIssueId: uuid('canonical_issue_id').references(() => canonicalIssues.id),
    rawText: text('raw_text').notNull(),
    normalizedTitleEn: text('normalized_title_en').notNull(),
    normalizedSummaryEn: text('normalized_summary_en').notNull(),
    language: languageCodeEnum('language').notNull(),
    category: issueCategoryEnum('category').notNull(),
    severity: integer('severity').notNull(),
    location: geographyPoint4326('location').notNull(),
    lat: doublePrecision('lat').notNull(),
    lng: doublePrecision('lng').notNull(),
    hideNamePublicly: boolean('hide_name_publicly').notNull().default(false),
    status: workflowStatusEnum('status').notNull().default('reported'),
    internalNote: text('internal_note'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('reports_location_gist').using('gist', table.location),
    index('reports_reporter_idx').on(table.reporterId),
    index('reports_canonical_issue_idx').on(table.canonicalIssueId),
  ],
);

export const evidenceItems = pgTable(
  'evidence_items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    publicKey: text('public_key').notNull().unique(),
    reportId: uuid('report_id').references(() => reports.id),
    canonicalIssueId: uuid('canonical_issue_id')
      .notNull()
      .references(() => canonicalIssues.id),
    reporterId: uuid('reporter_id').references(() => userProfiles.id),
    mediaType: mediaTypeEnum('media_type').notNull(),
    language: languageCodeEnum('language').notNull(),
    originalText: text('original_text').notNull(),
    normalizedTextEn: text('normalized_text_en').notNull(),
    s3Key: text('s3_key'),
    publicAssetPath: text('public_asset_path'),
    transcriptText: text('transcript_text'),
    embedding: vector('embedding', { dimensions: 1024 }),
    embeddingModel: text('embedding_model').notNull().default('local-seeded-v1'),
    hideNamePublicly: boolean('hide_name_publicly').notNull().default(false),
    isOriginalEvidence: boolean('is_original_evidence').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('evidence_items_canonical_issue_idx').on(table.canonicalIssueId),
    index('evidence_items_reporter_idx').on(table.reporterId),
  ],
);

export const duplicateCandidates = pgTable(
  'duplicate_candidates',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    sourceReportId: uuid('source_report_id').references(() => reports.id),
    sourceIssueId: uuid('source_issue_id').references(() => canonicalIssues.id),
    candidateIssueId: uuid('candidate_issue_id')
      .notNull()
      .references(() => canonicalIssues.id),
    geoDistanceMeters: real('geo_distance_meters').notNull(),
    vectorSimilarity: real('vector_similarity').notNull(),
    categoryMatch: boolean('category_match').notNull(),
    combinedScore: real('combined_score').notNull(),
    confidenceTier: confidenceTierEnum('confidence_tier').notNull(),
    embeddingModel: text('embedding_model').notNull().default('local-seeded-v1'),
    residentDecision: text('resident_decision').notNull().default('pending'),
    moderatorDecision: text('moderator_decision').notNull().default('pending'),
    rationaleJson: jsonb('rationale_json').$type<Record<string, unknown>>().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    resolvedAt: timestamp('resolved_at', { withTimezone: true }),
  },
  (table) => [
    index('duplicate_candidates_tier_decision_idx').on(
      table.confidenceTier,
      table.moderatorDecision,
    ),
  ],
);

export const issueTimelineEvents = pgTable(
  'issue_timeline_events',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    canonicalIssueId: uuid('canonical_issue_id')
      .notNull()
      .references(() => canonicalIssues.id),
    eventType: text('event_type').notNull(),
    visibility: timelineVisibilityEnum('visibility').notNull().default('public'),
    actorUserId: uuid('actor_user_id').references(() => userProfiles.id),
    actorLabel: text('actor_label').notNull(),
    hideActorName: boolean('hide_actor_name').notNull().default(false),
    summary: text('summary').notNull(),
    originalText: text('original_text'),
    normalizedTextEn: text('normalized_text_en'),
    language: languageCodeEnum('language'),
    payloadJson: jsonb('payload_json').$type<Record<string, unknown>>().notNull(),
    statusFrom: text('status_from'),
    statusTo: text('status_to'),
    statusNotes: text('status_notes'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('issue_timeline_events_issue_visibility_created_idx').on(
      table.canonicalIssueId,
      table.visibility,
      table.createdAt,
    ),
  ],
);

export const issueMerges = pgTable(
  'issue_merges',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    sourceIssueId: uuid('source_issue_id')
      .notNull()
      .references(() => canonicalIssues.id),
    targetIssueId: uuid('target_issue_id')
      .notNull()
      .references(() => canonicalIssues.id),
    mergedByUserId: uuid('merged_by_user_id').references(() => userProfiles.id),
    reason: text('reason').notNull(),
    snapshotJson: jsonb('snapshot_json').$type<Record<string, unknown>>().notNull(),
    isReversed: boolean('is_reversed').notNull().default(false),
    reversedAt: timestamp('reversed_at', { withTimezone: true }),
    reversedByUserId: uuid('reversed_by_user_id').references(() => userProfiles.id),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('issue_merges_source_reversed_idx').on(table.sourceIssueId, table.isReversed),
  ],
);

export const aiInferences = pgTable(
  'ai_inferences',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    reportId: uuid('report_id').references(() => reports.id),
    canonicalIssueId: uuid('canonical_issue_id').references(() => canonicalIssues.id),
    taskType: text('task_type').notNull(),
    modelId: text('model_id').notNull(),
    promptVersion: text('prompt_version').notNull(),
    mode: aiModeEnum('mode').notNull().default('demo_fallback'),
    confidence: real('confidence').notNull(),
    factorsJson: jsonb('factors_json').$type<Record<string, unknown>>().notNull(),
    outputJson: jsonb('output_json').$type<Record<string, unknown>>().notNull(),
    overrideByUserId: uuid('override_by_user_id').references(() => userProfiles.id),
    overrideNote: text('override_note'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('ai_inferences_canonical_issue_idx').on(table.canonicalIssueId)],
);

export const issueConfirmations = pgTable(
  'issue_confirmations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => userProfiles.id),
    canonicalIssueId: uuid('canonical_issue_id')
      .notNull()
      .references(() => canonicalIssues.id),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('issue_confirmations_user_issue_uidx').on(
      table.userId,
      table.canonicalIssueId,
    ),
  ],
);
