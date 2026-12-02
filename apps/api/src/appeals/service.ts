import { and, desc, eq } from 'drizzle-orm'
import type { AppealInput } from '@foodmap/shared'
import { appealInputSchema } from '@foodmap/shared'
import { db } from '../db/client.js'
import { appeals, comments, places, reviews, users } from '../db/schema.js'
import { badRequest, forbidden, notFound } from '../http/errors.js'

async function assertTargetOwnership(input: AppealInput, userId: string) {
  if (input.targetType === 'place') {
    const [row] = await db.select({ ownerId: places.createdBy }).from(places).where(eq(places.id, input.targetId)).limit(1)
    if (!row) notFound('申诉目标不存在')
    if (row.ownerId !== userId) forbidden('只能申诉自己发布的内容')
    return
  }
  if (input.targetType === 'review') {
    const [row] = await db.select({ ownerId: reviews.userId }).from(reviews).where(eq(reviews.id, input.targetId)).limit(1)
    if (!row) notFound('申诉目标不存在')
    if (row.ownerId !== userId) forbidden('只能申诉自己发布的内容')
    return
  }
  const [row] = await db.select({ ownerId: comments.userId }).from(comments).where(eq(comments.id, input.targetId)).limit(1)
  if (!row) notFound('申诉目标不存在')
  if (row.ownerId !== userId) forbidden('只能申诉自己发布的内容')
}

export async function createAppeal(input: AppealInput, userId: string) {
  const parsed = appealInputSchema.parse(input)
  await assertTargetOwnership(parsed, userId)
  const [existing] = await db
    .select({ id: appeals.id })
    .from(appeals)
    .where(and(eq(appeals.userId, userId), eq(appeals.targetType, parsed.targetType), eq(appeals.targetId, parsed.targetId), eq(appeals.status, 'pending')))
    .limit(1)
  if (existing) badRequest('该内容已有待处理申诉')
  const [appeal] = await db
    .insert(appeals)
    .values({ userId, targetType: parsed.targetType, targetId: parsed.targetId, reason: parsed.reason })
    .returning()
  return appeal
}

export async function listUserAppeals(userId: string) {
  return db
    .select({
      id: appeals.id,
      targetType: appeals.targetType,
      targetId: appeals.targetId,
      reason: appeals.reason,
      status: appeals.status,
      createdAt: appeals.createdAt,
      reviewedAt: appeals.reviewedAt,
    })
    .from(appeals)
    .where(eq(appeals.userId, userId))
    .orderBy(desc(appeals.createdAt))
    .limit(50)
}

export async function getPendingAppeals() {
  return db
    .select({
      id: appeals.id,
      targetType: appeals.targetType,
      targetId: appeals.targetId,
      reason: appeals.reason,
      status: appeals.status,
      createdAt: appeals.createdAt,
      userName: users.displayName,
    })
    .from(appeals)
    .innerJoin(users, eq(appeals.userId, users.id))
    .where(eq(appeals.status, 'pending'))
    .orderBy(desc(appeals.createdAt))
    .limit(100)
}

export async function resolveAppeal(appealId: string, status: 'approved' | 'rejected', actorId: string) {
  const [appeal] = await db.select().from(appeals).where(eq(appeals.id, appealId)).limit(1)
  if (!appeal) notFound('申诉不存在')
  if (appeal.status !== 'pending') badRequest('该申诉已经处理')
  if (status === 'approved') {
    if (appeal.targetType === 'place') {
      await db.update(places).set({ status: 'published', updatedAt: new Date() }).where(eq(places.id, appeal.targetId))
    } else if (appeal.targetType === 'review') {
      await db.update(reviews).set({ status: 'published', updatedAt: new Date() }).where(eq(reviews.id, appeal.targetId))
    } else {
      await db.update(comments).set({ status: 'published', updatedAt: new Date() }).where(eq(comments.id, appeal.targetId))
    }
  }
  const [updated] = await db
    .update(appeals)
    .set({ status, reviewedBy: actorId, reviewedAt: new Date() })
    .where(eq(appeals.id, appealId))
    .returning()
  return updated
}
