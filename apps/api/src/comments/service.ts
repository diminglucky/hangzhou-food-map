import { and, eq } from 'drizzle-orm'
import type { CommentInput } from '@foodmap/shared'
import { commentInputSchema } from '@foodmap/shared'
import { db } from '../db/client.js'
import { comments, moderationEvents, places } from '../db/schema.js'
import { badRequest, forbidden, notFound } from '../http/errors.js'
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

export async function createComment(
  placeId: string,
  userId: string,
  warningCount: number,
  input: CommentInput,
) {
  const parsed = commentInputSchema.parse(input)
  const [place] = await db
    .select({ id: places.id })
    .from(places)
    .where(and(eq(places.id, placeId), eq(places.status, 'published')))
    .limit(1)
  if (!place) notFound('地点不存在或尚未公开')

  if (parsed.parentId) {
    const [parent] = await db
      .select({ id: comments.id, placeId: comments.placeId })
      .from(comments)
      .where(and(eq(comments.id, parsed.parentId), eq(comments.status, 'published')))
      .limit(1)
    if (!parent || parent.placeId !== placeId) badRequest('回复的评论不存在')
  }

  const moderation = await moderateUserText(parsed.content, aiModerator ?? undefined, cloudModerator ?? undefined)
  const status = resolveModerationStatus({
    result: moderation.result,
    isNewContributor: warningCount === 0,
    hasWarnings: warningCount > 0,
    requireFirstContributionReview: false,
  })

  const [comment] = await db
    .insert(comments)
    .values({
      placeId,
      userId,
      parentId: parsed.parentId ?? null,
      content: parsed.content,
      status,
      moderationReason: moderation.result.reason,
    })
    .returning()
  if (!comment) throw new Error('Comment insert failed')

  const newWarningCount = await recordModerationOutcome({
    targetType: 'comment',
    targetId: comment.id,
    result: moderation.result,
    engine: moderation.engine,
    action: status === 'rejected' ? 'hide' : status === 'pending' ? 'review' : 'allow',
    userId,
  })
  return { comment, moderation: moderation.result, warningCount: newWarningCount }
}

export async function deleteOwnComment(commentId: string, userId: string) {
  const [existing] = await db.select().from(comments).where(eq(comments.id, commentId)).limit(1)
  if (!existing) notFound('评论不存在')
  if (existing.userId !== userId) forbidden('只能删除自己的评论')
  await db.update(comments).set({ status: 'deleted', updatedAt: new Date() }).where(eq(comments.id, commentId))
  await db.insert(moderationEvents).values({
    targetType: 'comment',
    targetId: commentId,
    source: 'manual',
    riskLevel: 'none',
    category: 'safe',
    confidence: 1,
    reason: '用户删除自己的评论',
    action: 'delete',
  })
}

