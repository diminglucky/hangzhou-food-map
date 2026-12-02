import { and, count, eq } from 'drizzle-orm'
import type { ReviewInput } from '@foodmap/shared'
import { reviewInputSchema } from '@foodmap/shared'
import { db } from '../db/client.js'
import { moderationEvents, places, reviews } from '../db/schema.js'
import { forbidden, notFound } from '../http/errors.js'
import { createAiModerator } from '../moderation/ai.js'
import { createTencentModerator } from '../moderation/tencent.js'
import { env } from '../config.js'
import {
  moderateUserText,
  recordModerationOutcome,
  resolveModerationStatus,
} from '../moderation/service.js'

const aiModerator = createAiModerator({
  baseUrl: env.aiModerationBaseUrl,
  apiKey: env.aiModerationApiKey,
  model: env.aiModerationModel,
})

const cloudModerator = createTencentModerator(env.tencentModeration)

export async function upsertReview(placeId: string, userId: string, userWarningCount: number, input: ReviewInput) {
  const parsed = reviewInputSchema.parse(input)
  const [place] = await db
    .select({ id: places.id })
    .from(places)
    .where(and(eq(places.id, placeId), eq(places.status, 'published')))
    .limit(1)
  if (!place) notFound('地点不存在或尚未公开')

  const [existing] = await db
    .select()
    .from(reviews)
    .where(and(eq(reviews.placeId, placeId), eq(reviews.userId, userId)))
    .limit(1)

  const [publishedCount] = await db
    .select({ value: count(reviews.id) })
    .from(reviews)
    .where(and(eq(reviews.userId, userId), eq(reviews.status, 'published')))

  const moderation = await moderateUserText(
    `${parsed.content} ${parsed.recommendedDishes.join(' ')}`,
    aiModerator ?? undefined,
    cloudModerator ?? undefined,
  )
  const status = resolveModerationStatus({
    result: moderation.result,
    isNewContributor: Number(publishedCount?.value ?? 0) === 0,
    hasWarnings: userWarningCount > 0,
    requireFirstContributionReview: true,
  })

  let review
  if (existing) {
    ;[review] = await db
      .update(reviews)
      .set({
        rating: parsed.rating,
        content: parsed.content,
        avgPrice: parsed.avgPrice ?? null,
        recommendedDishes: parsed.recommendedDishes,
        status,
        moderationReason: moderation.result.reason,
        updatedAt: new Date(),
      })
      .where(eq(reviews.id, existing.id))
      .returning()
  } else {
    ;[review] = await db
      .insert(reviews)
      .values({
        placeId,
        userId,
        rating: parsed.rating,
        content: parsed.content,
        avgPrice: parsed.avgPrice ?? null,
        recommendedDishes: parsed.recommendedDishes,
        status,
        moderationReason: moderation.result.reason,
      })
      .returning()
  }

  if (!review) throw new Error('Review write failed')
  const warningCount = await recordModerationOutcome({
    targetType: 'review',
    targetId: review.id,
    result: moderation.result,
    engine: moderation.engine,
    action: status === 'rejected' ? 'hide' : status === 'pending' ? 'review' : 'allow',
    userId,
  })
  return { review, moderation: moderation.result, warningCount }
}

export async function deleteOwnReview(reviewId: string, userId: string) {
  const [existing] = await db.select().from(reviews).where(eq(reviews.id, reviewId)).limit(1)
  if (!existing) notFound('评价不存在')
  if (existing.userId !== userId) forbidden('只能修改自己的评价')
  const [deleted] = await db
    .update(reviews)
    .set({ status: 'deleted', updatedAt: new Date() })
    .where(eq(reviews.id, reviewId))
    .returning()
  await db.insert(moderationEvents).values({
    targetType: 'review',
    targetId: reviewId,
    source: 'manual',
    riskLevel: 'none',
    category: 'safe',
    confidence: 1,
    reason: '用户删除自己的评价',
    action: 'delete',
  })
  return deleted
}

export async function assertReviewOwner(reviewId: string, userId: string) {
  const [existing] = await db.select().from(reviews).where(eq(reviews.id, reviewId)).limit(1)
  if (!existing) notFound('评价不存在')
  if (existing.userId !== userId) forbidden('只能修改自己的评价')
  return existing
}

