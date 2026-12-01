import { sql } from 'drizzle-orm'
import {
  type AnyPgColumn, bigint, bigserial, boolean, check, date, foreignKey, index,
  integer, jsonb, pgEnum, pgTable, primaryKey, text, timestamp, unique, uniqueIndex,
  uuid, varchar,
} from 'drizzle-orm/pg-core'

const id = () => uuid('id').defaultRandom().primaryKey()
const instant = (name: string) => timestamp(name, { withTimezone: true })
const createdAt = () => instant('created_at').defaultNow().notNull()
const updatedAt = () => instant('updated_at').defaultNow().notNull()
const emptyObject = sql`'{}'::jsonb`
const emptyArray = sql`'[]'::jsonb`

export const userRole = pgEnum('user_role', ['SUPER_ADMIN', 'ADMIN', 'MODERATOR', 'EDITOR', 'USER'])
export const userStatus = pgEnum('user_status', ['ACTIVE', 'SUSPENDED'])
export const publishStatus = pgEnum('publish_status', ['DRAFT', 'PUBLISHED', 'ARCHIVED'])
export const votingStatus = pgEnum('voting_status', ['OPEN', 'PAUSED', 'CLOSED', 'SCHEDULED'])
export const votingPolicy = pgEnum('voting_policy', [
  'ONE_PER_SESSION', 'ONE_PER_ACCOUNT', 'ONE_PER_INTERVAL', 'RATE_LIMITED', 'CAPTCHA_GUEST',
])
export const batchStatus = pgEnum('batch_status', ['PENDING', 'ACTIVE', 'PAUSED', 'COMPLETED', 'CANCELLED'])
export const scheduleType = pgEnum('schedule_type', ['UNIFORM', 'RANDOMIZED', 'CUSTOM'])
export const releaseEventStatus = pgEnum('release_event_status', ['PENDING', 'PROCESSED', 'CANCELLED', 'FAILED'])
export const outboxStatus = pgEnum('outbox_status', ['PENDING', 'PUBLISHED', 'FAILED'])
export const commentStatus = pgEnum('comment_status', ['VISIBLE', 'PENDING_REVIEW', 'HIDDEN', 'DELETED'])
export const prizePayoutStatus = pgEnum('prize_payout_status', ['UNCLAIMED', 'CONTACTED', 'PAID', 'FORFEITED'])

export const indianStates = pgTable('indian_states', {
  code: varchar('code', { length: 8 }).primaryKey(),
  name: text('name').notNull(),
  type: varchar('type', { length: 16 }).$type<'STATE' | 'UT' | 'OTHER'>().notNull(),
  isSelectableByVoter: boolean('is_selectable_by_voter').default(true).notNull(),
}, (table) => [
  check('indian_states_type_check', sql`${table.type} IN ('STATE', 'UT', 'OTHER')`),
  check('indian_states_unspec_check', sql`${table.code} <> 'UNSPEC' OR NOT ${table.isSelectableByVoter}`),
])

export const users = pgTable('users', {
  id: id(),
  email: text('email').notNull().unique(),
  emailVerifiedAt: instant('email_verified_at'),
  name: text('name').notNull(),
  passwordHash: text('password_hash'),
  externalAuthProvider: text('external_auth_provider'),
  externalAuthId: text('external_auth_id'),
  defaultStateCode: varchar('default_state_code', { length: 8 }).references(() => indianStates.code),
  emailOptIn: boolean('email_opt_in').default(true).notNull(),
  dailyReminderOptIn: boolean('daily_reminder_opt_in').default(false).notNull(),
  role: userRole('role').default('USER').notNull(),
  status: userStatus('status').default('ACTIVE').notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (table) => [
  check('users_canonical_email_check', sql`${table.email} = lower(btrim(${table.email}))`),
])

export const emailVerificationTokens = pgTable('email_verification_tokens', {
  digest: varchar('digest', { length: 64 }).primaryKey(),
  email: text('email').notNull(),
  expiresAt: instant('expires_at').notNull(),
}, (table) => [
  index('email_verification_tokens_email_idx').on(table.email),
  index('email_verification_tokens_expiry_idx').on(table.expiresAt),
])

export const languages = pgTable('languages', {
  id: id(),
  code: varchar('code', { length: 16 }).notNull().unique(),
  name: text('name').notNull(),
  nativeName: text('native_name').notNull(),
  direction: varchar('direction', { length: 3 }).$type<'ltr' | 'rtl'>().default('ltr').notNull(),
  isDefault: boolean('is_default').default(false).notNull(),
  isFallback: boolean('is_fallback').default(false).notNull(),
  isEnabled: boolean('is_enabled').default(true).notNull(),
  sortOrder: integer('sort_order').default(0).notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (table) => [
  uniqueIndex('languages_one_default').on(table.isDefault).where(sql`${table.isDefault} = true`),
  uniqueIndex('languages_one_fallback').on(table.isFallback).where(sql`${table.isFallback} = true`),
  check('languages_direction_check', sql`${table.direction} IN ('ltr', 'rtl')`),
])

export const categories = pgTable('categories', {
  id: id(),
  parentId: uuid('parent_id').references((): AnyPgColumn => categories.id),
  imageKey: text('image_key'),
  imageUrl: text('image_url'),
  status: publishStatus('status').default('DRAFT').notNull(),
  sortOrder: integer('sort_order').default(0).notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
})

export const categoryTranslations = pgTable('category_translations', {
  id: id(),
  categoryId: uuid('category_id').notNull().references(() => categories.id),
  languageId: uuid('language_id').notNull().references(() => languages.id),
  name: text('name').notNull(),
  slug: text('slug').notNull(),
  description: text('description'),
  seoTitle: text('seo_title'),
  seoDescription: text('seo_description'),
}, (table) => [
  unique().on(table.categoryId, table.languageId),
  unique().on(table.languageId, table.slug),
])

export const contestants = pgTable('contestants', {
  id: id(),
  imageUrl: text('image_url'),
  imageKey: text('image_key'),
  accentColor: varchar('accent_color', { length: 16 }),
  stats: jsonb('stats').$type<{ key: string; label: string; value: number; max: number }[]>()
    .default(emptyArray).notNull(),
  status: publishStatus('status').default('PUBLISHED').notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
})

export const contestantTranslations = pgTable('contestant_translations', {
  id: id(),
  contestantId: uuid('contestant_id').notNull().references(() => contestants.id),
  languageId: uuid('language_id').notNull().references(() => languages.id),
  name: text('name').notNull(),
  introduction: text('introduction').notNull(),
  description: text('description').notNull(),
  sections: jsonb('sections').$type<{ key: string; title: string; content: string }[]>()
    .default(emptyArray).notNull(),
  specifications: jsonb('specifications').default(emptyObject).notNull(),
  seoTitle: text('seo_title'),
  seoDescription: text('seo_description'),
  isManuallyEdited: boolean('is_manually_edited').default(true).notNull(),
}, (table) => [unique().on(table.contestantId, table.languageId)])

export const comparisons = pgTable('comparisons', {
  id: id(),
  categoryId: uuid('category_id').notNull().references(() => categories.id),
  status: publishStatus('status').default('DRAFT').notNull(),
  votingStatus: votingStatus('voting_status').default('OPEN').notNull(),
  votingPolicy: votingPolicy('voting_policy').default('ONE_PER_SESSION').notNull(),
  votingPolicyConfig: jsonb('voting_policy_config').default(emptyObject).notNull(),
  isFeatured: boolean('is_featured').default(false).notNull(),
  votingStartsAt: instant('voting_starts_at').defaultNow().notNull(),
  votingEndsAt: instant('voting_ends_at').notNull(),
  prizePoolEnabled: boolean('prize_pool_enabled').default(true).notNull(),
  winnerContestantId: uuid('winner_contestant_id').references(() => contestants.id),
  closedProcessedAt: instant('closed_processed_at'),
  publishedAt: instant('published_at'),
  createdBy: uuid('created_by').references(() => users.id),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
})

export const comparisonTranslations = pgTable('comparison_translations', {
  id: id(),
  comparisonId: uuid('comparison_id').notNull().references(() => comparisons.id),
  languageId: uuid('language_id').notNull().references(() => languages.id),
  title: text('title').notNull(),
  slug: text('slug').notNull(),
  description: text('description').notNull(),
  seoTitle: text('seo_title'),
  seoDescription: text('seo_description'),
  isManuallyEdited: boolean('is_manually_edited').default(true).notNull(),
}, (table) => [
  unique().on(table.comparisonId, table.languageId),
  unique().on(table.languageId, table.slug),
])

export const comparisonContestants = pgTable('comparison_contestants', {
  id: id(),
  comparisonId: uuid('comparison_id').notNull().references(() => comparisons.id, { onDelete: 'cascade' }),
  contestantId: uuid('contestant_id').notNull().references(() => contestants.id),
  displayOrder: integer('display_order').default(0).notNull(),
}, (table) => [unique().on(table.comparisonId, table.contestantId)])

export const votes = pgTable('votes', {
  id: id(),
  comparisonId: uuid('comparison_id').notNull().references(() => comparisons.id, { onDelete: 'cascade' }),
  contestantId: uuid('contestant_id').notNull().references(() => contestants.id, { onDelete: 'restrict' }),
  stateCode: varchar('state_code', { length: 8 }).notNull().references(() => indianStates.code),
  userId: uuid('user_id').references(() => users.id),
  voterTokenHash: varchar('voter_token_hash', { length: 128 }),
  idempotencyKey: varchar('idempotency_key', { length: 128 }).notNull().unique(),
  createdAt: createdAt(),
}, (table) => [
  check('votes_selectable_state_check', sql`${table.stateCode} <> 'UNSPEC'`),
  foreignKey({
    name: 'votes_comparison_contestant_fk',
    columns: [table.comparisonId, table.contestantId],
    foreignColumns: [comparisonContestants.comparisonId, comparisonContestants.contestantId],
  }),
  index('votes_contestant_idx').on(table.comparisonId, table.contestantId),
  index('votes_state_idx').on(table.comparisonId, table.stateCode, table.contestantId),
  index('votes_user_idx').on(table.comparisonId, table.userId, table.createdAt),
  index('votes_visitor_idx').on(table.comparisonId, table.voterTokenHash, table.createdAt),
])

export const voteBatches = pgTable('vote_batches', {
  id: id(),
  comparisonId: uuid('comparison_id').notNull().references(() => comparisons.id),
  contestantId: uuid('contestant_id').notNull().references(() => contestants.id),
  stateCode: varchar('state_code', { length: 8 }).default('UNSPEC').notNull().references(() => indianStates.code),
  totalVotes: integer('total_votes').notNull(),
  publishedVotes: integer('published_votes').default(0).notNull(),
  status: batchStatus('status').default('PENDING').notNull(),
  scheduleType: scheduleType('schedule_type').notNull(),
  scheduleConfig: jsonb('schedule_config').default(emptyObject).notNull(),
  startAt: instant('start_at').notNull(),
  endAt: instant('end_at').notNull(),
  notes: text('notes'),
  createdBy: uuid('created_by').notNull().references(() => users.id),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (table) => [
  check('vote_batches_total_check', sql`${table.totalVotes} > 0`),
  check('vote_batches_published_check', sql`${table.publishedVotes} BETWEEN 0 AND ${table.totalVotes}`),
])

export const voteReleaseEvents = pgTable('vote_release_events', {
  id: id(),
  batchId: uuid('batch_id').notNull().references(() => voteBatches.id, { onDelete: 'cascade' }),
  sequenceNumber: integer('sequence_number').notNull(),
  scheduledAt: instant('scheduled_at').notNull(),
  voteIncrement: integer('vote_increment').notNull(),
  status: releaseEventStatus('status').default('PENDING').notNull(),
  uniqueJobKey: varchar('unique_job_key', { length: 160 }).notNull().unique(),
  processedAt: instant('processed_at'),
  errorMessage: text('error_message'),
}, (table) => [
  check('vote_release_events_increment_check', sql`${table.voteIncrement} > 0`),
  unique().on(table.batchId, table.sequenceNumber),
  index('vote_release_events_pending_idx').on(table.scheduledAt).where(sql`${table.status} = 'PENDING'`),
])

export const voteAggregates = pgTable('vote_aggregates', {
  comparisonId: uuid('comparison_id').notNull().references(() => comparisons.id),
  contestantId: uuid('contestant_id').notNull().references(() => contestants.id),
  onlineVotes: bigint('online_votes', { mode: 'bigint' }).default(sql`0`).notNull(),
  publishedOfflineVotes: bigint('published_offline_votes', { mode: 'bigint' }).default(sql`0`).notNull(),
  totalVotes: bigint('total_votes', { mode: 'bigint' }).default(sql`0`).notNull(),
  updatedAt: updatedAt(),
}, (table) => [
  primaryKey({ columns: [table.comparisonId, table.contestantId] }),
  check('vote_aggregates_total_check', sql`${table.totalVotes} = ${table.onlineVotes} + ${table.publishedOfflineVotes}`),
])

export const stateVoteAggregates = pgTable('state_vote_aggregates', {
  comparisonId: uuid('comparison_id').notNull().references(() => comparisons.id),
  contestantId: uuid('contestant_id').notNull().references(() => contestants.id),
  stateCode: varchar('state_code', { length: 8 }).notNull().references(() => indianStates.code),
  totalVotes: bigint('total_votes', { mode: 'bigint' }).default(sql`0`).notNull(),
}, (table) => [primaryKey({ columns: [table.comparisonId, table.contestantId, table.stateCode] })])

export const comments = pgTable('comments', {
  id: id(),
  comparisonId: uuid('comparison_id').notNull().references(() => comparisons.id),
  userId: uuid('user_id').notNull().references(() => users.id),
  contestantId: uuid('contestant_id').references(() => contestants.id),
  body: text('body').notNull(),
  parentId: uuid('parent_id').references((): AnyPgColumn => comments.id),
  status: commentStatus('status').default('VISIBLE').notNull(),
  moderatedBy: uuid('moderated_by').references(() => users.id),
  moderationReason: text('moderation_reason'),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
})

export const commentReports = pgTable('comment_reports', {
  id: id(),
  commentId: uuid('comment_id').notNull().references(() => comments.id, { onDelete: 'cascade' }),
  reportedBy: uuid('reported_by').references(() => users.id),
  reason: text('reason').notNull(),
  reporterKey: text('reporter_key'),
  resolved: boolean('resolved').default(false).notNull(),
  createdAt: createdAt(),
}, (table) => [unique().on(table.commentId, table.reporterKey)])

export const matchupPrizeWinners = pgTable('matchup_prize_winners', {
  id: id(),
  comparisonId: uuid('comparison_id').notNull().references(() => comparisons.id),
  userId: uuid('user_id').notNull().references(() => users.id),
  rank: integer('rank').notNull(),
  prizeAmountInr: integer('prize_amount_inr').notNull(),
  claimCode: varchar('claim_code', { length: 32 }).notNull().unique(),
  payoutStatus: prizePayoutStatus('payout_status').default('UNCLAIMED').notNull(),
  adminNotes: text('admin_notes'),
  paidAt: instant('paid_at'),
  createdAt: createdAt(),
}, (table) => [
  unique().on(table.comparisonId, table.userId),
  unique().on(table.comparisonId, table.rank),
])

export const outboxEvents = pgTable('outbox_events', {
  id: bigserial('id', { mode: 'bigint' }).primaryKey(),
  eventType: text('event_type').notNull(),
  comparisonId: uuid('comparison_id').notNull().references(() => comparisons.id),
  payload: jsonb('payload').notNull(),
  status: outboxStatus('status').default('PENDING').notNull(),
  createdAt: createdAt(),
  publishedAt: instant('published_at'),
}, (table) => [
  index('outbox_events_comparison_revision_idx').on(table.comparisonId, table.id),
  index('outbox_events_pending_idx').on(table.id).where(sql`${table.status} = 'PENDING'`),
])

export const adminAuditLogs = pgTable('admin_audit_logs', {
  id: id(),
  adminId: uuid('admin_id').notNull().references(() => users.id),
  action: text('action').notNull(),
  entityType: text('entity_type').notNull(),
  entityId: uuid('entity_id').notNull(),
  oldValue: jsonb('old_value'),
  newValue: jsonb('new_value'),
  createdAt: createdAt(),
})

export const reconciliationAlerts = pgTable('reconciliation_alerts', {
  id: id(),
  comparisonId: uuid('comparison_id').notNull().references(() => comparisons.id),
  contestantId: uuid('contestant_id').notNull().references(() => contestants.id),
  expectedOnline: bigint('expected_online', { mode: 'bigint' }).notNull(),
  actualOnline: bigint('actual_online', { mode: 'bigint' }).notNull(),
  expectedOffline: bigint('expected_offline', { mode: 'bigint' }).notNull(),
  actualOffline: bigint('actual_offline', { mode: 'bigint' }).notNull(),
  resolved: boolean('resolved').default(false).notNull(),
  createdAt: createdAt(),
})

export const comparisonPageViews = pgTable('comparison_page_views', {
  id: bigserial('id', { mode: 'bigint' }).primaryKey(),
  comparisonId: uuid('comparison_id').notNull().references(() => comparisons.id),
  languageId: uuid('language_id').notNull().references(() => languages.id),
  viewDate: date('view_date').notNull(),
  viewCount: bigint('view_count', { mode: 'bigint' }).default(sql`0`).notNull(),
}, (table) => [unique().on(table.comparisonId, table.languageId, table.viewDate)])

export const notificationEmails = pgTable('notification_emails', {
  id: id(),
  deliveryKey: text('delivery_key').notNull().unique(),
  comparisonId: uuid('comparison_id').references(() => comparisons.id, { onDelete: 'cascade' }),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  kind: varchar('kind', { length: 24 }).$type<'RESULT' | 'PRIZE' | 'DAILY_REMINDER'>().notNull(),
  subject: text('subject').notNull(),
  body: text('body').notNull(),
  path: text('path').notNull(),
  sentAt: instant('sent_at'),
  leaseAt: instant('lease_at'),
  createdAt: createdAt(),
}, (table) => [
  index('notification_emails_unsent_idx').on(table.createdAt).where(sql`${table.sentAt} IS NULL`),
])

export const suggestionStatus = pgEnum('suggestion_status', ['PENDING', 'APPROVED', 'REJECTED'])
export const matchupSuggestions = pgTable('matchup_suggestions', {
  id: id(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
  submittedBy: text('submitted_by').notNull(),
  categoryId: uuid('category_id').notNull().references(() => categories.id),
  firstId: uuid('first_id').notNull().references(() => contestants.id),
  secondId: uuid('second_id').notNull().references(() => contestants.id),
  description: text('description').notNull(),
  status: suggestionStatus('status').default('PENDING').notNull(),
  reviewedBy: uuid('reviewed_by').references(() => users.id, { onDelete: 'set null' }),
  reviewedAt: instant('reviewed_at'),
  comparisonId: uuid('comparison_id').references(() => comparisons.id, { onDelete: 'set null' }),
  publishedFromSuggestion: boolean('published_from_suggestion').default(false).notNull(),
  createdAt: createdAt(),
}, (table) => [
  check('matchup_suggestions_ordered_pair', sql`${table.firstId} < ${table.secondId}`),
  index('matchup_suggestions_status_idx').on(table.status, table.createdAt),
  index('matchup_suggestions_user_idx').on(table.userId, table.createdAt),
  uniqueIndex('matchup_suggestions_pending_pair_idx').on(table.userId, table.firstId, table.secondId)
    .where(sql`${table.status} = 'PENDING'`),
  uniqueIndex('matchup_suggestions_attribution_idx').on(table.comparisonId)
    .where(sql`${table.publishedFromSuggestion} = true`),
])

export const pushSubscriptions = pgTable('push_subscriptions', {
  id: id(),
  visitorHash: varchar('visitor_hash', { length: 64 }).notNull(),
  endpoint: text('endpoint').notNull().unique(),
  p256dh: varchar('p256dh', { length: 87 }).notNull(),
  auth: varchar('auth', { length: 22 }).notNull(),
  locale: varchar('locale', { length: 16 }).notNull(),
  nextOn: date('next_on').notNull(),
  leaseAt: instant('lease_at'),
}, (table) => [
  index('push_subscriptions_visitor_idx').on(table.visitorHash),
  index('push_subscriptions_due_idx').on(table.nextOn, table.leaseAt),
])
