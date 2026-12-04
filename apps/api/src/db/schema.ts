import { sql } from 'drizzle-orm'
import {
  doublePrecision,
  geometry,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core'
import {
  contentStatuses,
  moderationCategories,
  moderationRiskLevels,
  placeCategories,
  placeSources,
  tasteFeelings,
  tasteMarkVisibilities,
  userRoles,
  userStatuses,
} from '@foodmap/shared'

export const userRoleEnum = pgEnum('user_role', userRoles)
export const userStatusEnum = pgEnum('user_status', userStatuses)
export const placeCategoryEnum = pgEnum('place_category', placeCategories)
export const placeSourceEnum = pgEnum('place_source', placeSources)
export const contentStatusEnum = pgEnum('content_status', contentStatuses)
export const moderationRiskEnum = pgEnum('moderation_risk', moderationRiskLevels)
export const moderationCategoryEnum = pgEnum('moderation_category', moderationCategories)
export const moderationSourceEnum = pgEnum('moderation_source', [
  'rule',
  'ai',
  'cloud',
  'manual',
  'system',
])
export const reportTargetEnum = pgEnum('report_target', ['place', 'review', 'comment', 'taste_mark'])
export const reportReasonEnum = pgEnum('report_reason', [
  'spam',
  'harassment',
  'false-info',
  'illegal',
  'other',
])
export const reportStatusEnum = pgEnum('report_status', ['open', 'resolved', 'dismissed'])
export const penaltyTypeEnum = pgEnum('penalty_type', ['warning', 'restrict', 'ban'])
export const tasteFeelingEnum = pgEnum('taste_feeling', tasteFeelings)
export const tasteVisibilityEnum = pgEnum('taste_visibility', tasteMarkVisibilities)
export const appealStatusEnum = pgEnum('appeal_status', ['pending', 'approved', 'rejected'])

export const users = pgTable(
  'users',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    email: varchar('email', { length: 254 }).notNull(),
    passwordHash: text('password_hash').notNull(),
    displayName: varchar('display_name', { length: 24 }).notNull(),
    role: userRoleEnum('role').default('user').notNull(),
    status: userStatusEnum('status').default('active').notNull(),
    warningCount: integer('warning_count').default(0).notNull(),
    restrictedUntil: timestamp('restricted_until', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex('users_email_unique').on(table.email)],
)

export const sessions = pgTable(
  'sessions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tokenHash: text('token_hash').notNull(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    userAgent: varchar('user_agent', { length: 300 }),
    ipHash: varchar('ip_hash', { length: 128 }),
  },
  (table) => [
    uniqueIndex('sessions_token_hash_unique').on(table.tokenHash),
    index('sessions_user_id_idx').on(table.userId),
    index('sessions_expires_at_idx').on(table.expiresAt),
  ],
)

export const places = pgTable(
  'places',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: varchar('name', { length: 80 }).notNull(),
    category: placeCategoryEnum('category').notNull(),
    address: varchar('address', { length: 160 }).notNull(),
    description: varchar('description', { length: 500 }).default('').notNull(),
    longitude: doublePrecision('longitude').notNull(),
    latitude: doublePrecision('latitude').notNull(),
    location: geometry('location', { type: 'point', mode: 'xy', srid: 4326 }).notNull(),
    source: placeSourceEnum('source').default('manual').notNull(),
    amapPoiId: varchar('amap_poi_id', { length: 80 }),
    status: contentStatusEnum('status').default('pending').notNull(),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('places_status_idx').on(table.status),
    index('places_category_idx').on(table.category),
    index('places_created_by_idx').on(table.createdBy),
    uniqueIndex('places_amap_poi_unique')
      .on(table.amapPoiId)
      .where(sql`${table.amapPoiId} is not null`),
  ],
)

export const reviews = pgTable(
  'reviews',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    placeId: uuid('place_id')
      .notNull()
      .references(() => places.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    rating: integer('rating').notNull(),
    content: varchar('content', { length: 1000 }).notNull(),
    avgPrice: integer('avg_price'),
    recommendedDishes: jsonb('recommended_dishes')
      .$type<string[]>()
      .default(sql`'[]'::jsonb`)
      .notNull(),
    status: contentStatusEnum('status').default('pending').notNull(),
    moderationReason: varchar('moderation_reason', { length: 500 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('reviews_place_user_unique').on(table.placeId, table.userId),
    index('reviews_place_status_idx').on(table.placeId, table.status),
    index('reviews_user_idx').on(table.userId),
  ],
)

export const reviewImages = pgTable(
  'review_images',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    reviewId: uuid('review_id')
      .notNull()
      .references(() => reviews.id, { onDelete: 'cascade' }),
    storageKey: varchar('storage_key', { length: 500 }).notNull(),
    publicUrl: varchar('public_url', { length: 800 }).notNull(),
    sortOrder: integer('sort_order').default(0).notNull(),
    status: contentStatusEnum('status').default('pending').notNull(),
    moderationReason: varchar('moderation_reason', { length: 500 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('review_images_review_idx').on(table.reviewId, table.sortOrder)],
)

export const comments = pgTable(
  'comments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    placeId: uuid('place_id')
      .notNull()
      .references(() => places.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    parentId: uuid('parent_id'),
    content: varchar('content', { length: 500 }).notNull(),
    status: contentStatusEnum('status').default('published').notNull(),
    moderationReason: varchar('moderation_reason', { length: 500 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('comments_place_status_idx').on(table.placeId, table.status),
    index('comments_user_idx').on(table.userId),
    index('comments_parent_idx').on(table.parentId),
  ],
)

export const favorites = pgTable(
  'favorites',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    placeId: uuid('place_id')
      .notNull()
      .references(() => places.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.placeId] })],
)

export const reports = pgTable(
  'reports',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    reporterId: uuid('reporter_id').references(() => users.id, { onDelete: 'set null' }),
    targetType: reportTargetEnum('target_type').notNull(),
    targetId: uuid('target_id').notNull(),
    reason: reportReasonEnum('reason').notNull(),
    details: varchar('details', { length: 500 }).default('').notNull(),
    status: reportStatusEnum('status').default('open').notNull(),
    handledBy: uuid('handled_by').references(() => users.id, { onDelete: 'set null' }),
    handledAt: timestamp('handled_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('reports_status_idx').on(table.status, table.createdAt)],
)

export const moderationEvents = pgTable(
  'moderation_events',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    targetType: reportTargetEnum('target_type').notNull(),
    targetId: uuid('target_id').notNull(),
    source: moderationSourceEnum('source').notNull(),
    riskLevel: moderationRiskEnum('risk_level').notNull(),
    category: moderationCategoryEnum('category').notNull(),
    confidence: doublePrecision('confidence').notNull(),
    reason: varchar('reason', { length: 500 }).notNull(),
    action: varchar('action', { length: 40 }).notNull(),
    actorId: uuid('actor_id').references(() => users.id, { onDelete: 'set null' }),
    reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('moderation_events_target_idx').on(table.targetType, table.targetId),
    index('moderation_events_created_idx').on(table.createdAt),
  ],
)

export const penalties = pgTable(
  'penalties',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    type: penaltyTypeEnum('type').notNull(),
    reason: varchar('reason', { length: 500 }).notNull(),
    startsAt: timestamp('starts_at', { withTimezone: true }).defaultNow().notNull(),
    endsAt: timestamp('ends_at', { withTimezone: true }),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('penalties_user_idx').on(table.userId, table.createdAt)],
)

export const appeals = pgTable(
  'appeals',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    targetType: reportTargetEnum('target_type').notNull(),
    targetId: uuid('target_id').notNull(),
    reason: varchar('reason', { length: 1000 }).notNull(),
    status: appealStatusEnum('status').default('pending').notNull(),
    reviewedBy: uuid('reviewed_by').references(() => users.id, { onDelete: 'set null' }),
    reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('appeals_status_idx').on(table.status, table.createdAt)],
)

export const tasteMarks = pgTable(
  'taste_marks',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    placeId: uuid('place_id')
      .notNull()
      .references(() => places.id, { onDelete: 'cascade' }),
    feeling: tasteFeelingEnum('feeling').notNull(),
    tasteTags: jsonb('taste_tags').$type<string[]>().notNull(),
    memory: varchar('memory', { length: 280 }).default('').notNull(),
    visibility: tasteVisibilityEnum('visibility').default('public').notNull(),
    status: contentStatusEnum('status').default('pending').notNull(),
    moderationReason: varchar('moderation_reason', { length: 500 }),
    photoUrl: varchar('photo_url', { length: 800 }),
    photoStorageKey: varchar('photo_storage_key', { length: 500 }),
    photoStatus: contentStatusEnum('photo_status').default('pending').notNull(),
    photoModerationReason: varchar('photo_moderation_reason', { length: 500 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('taste_marks_user_place_unique').on(table.userId, table.placeId),
    index('taste_marks_user_visibility_idx').on(table.userId, table.visibility, table.status),
    index('taste_marks_place_visibility_idx').on(table.placeId, table.visibility, table.status),
  ],
)

export const appSettings = pgTable('app_settings', {
  key: varchar('key', { length: 80 }).primaryKey(),
  value: jsonb('value').$type<Record<string, unknown>>().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
})

export const schema = {
  users,
  sessions,
  places,
  reviews,
  reviewImages,
  comments,
  favorites,
  reports,
  moderationEvents,
  penalties,
  appeals,
  tasteMarks,
  appSettings,
}

export type User = typeof users.$inferSelect
export type NewUser = typeof users.$inferInsert
export type Place = typeof places.$inferSelect
export type Review = typeof reviews.$inferSelect
export type Comment = typeof comments.$inferSelect
export type ModerationEvent = typeof moderationEvents.$inferSelect
export type TasteMark = typeof tasteMarks.$inferSelect
export type NewTasteMark = typeof tasteMarks.$inferInsert
