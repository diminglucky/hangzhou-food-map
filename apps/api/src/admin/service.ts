import { and, desc, eq, inArray, isNotNull, sql } from 'drizzle-orm'
import type { AdminModerationAction } from '@foodmap/shared'
import { adminModerationActionSchema } from '@foodmap/shared'
import { db } from '../db/client.js'
import {
  comments,
  moderationEvents,
  penalties,
  places,
  reports,
  reviewImages,
  reviews,
  tasteMarks,
  users,
} from '../db/schema.js'
import { badRequest, notFound } from '../http/errors.js'
import { getPendingAppeals, resolveAppeal } from '../appeals/service.js'

export async function getAdminQueue() {
  const needsReview = ['pending', 'hidden', 'rejected'] as const
  const [pendingPlaces, pendingReviews, pendingComments, pendingImages, pendingTasteMarks, pendingTasteMarkPhotos, openReports, pendingAppeals] = await Promise.all([
    db
      .select({
        id: places.id,
        name: places.name,
        category: places.category,
        address: places.address,
        description: places.description,
        status: places.status,
        createdAt: places.createdAt,
        userName: users.displayName,
      })
      .from(places)
      .leftJoin(users, eq(places.createdBy, users.id))
      .where(inArray(places.status, [...needsReview]))
      .orderBy(desc(places.createdAt))
      .limit(100),
    db
      .select({
        id: reviews.id,
        placeId: reviews.placeId,
        placeName: places.name,
        rating: reviews.rating,
        content: reviews.content,
        status: reviews.status,
        moderationReason: reviews.moderationReason,
        createdAt: reviews.createdAt,
        userName: users.displayName,
      })
      .from(reviews)
      .innerJoin(places, eq(reviews.placeId, places.id))
      .innerJoin(users, eq(reviews.userId, users.id))
      .where(inArray(reviews.status, [...needsReview]))
      .orderBy(desc(reviews.createdAt))
      .limit(100),
    db
      .select({
        id: comments.id,
        placeId: comments.placeId,
        placeName: places.name,
        content: comments.content,
        status: comments.status,
        moderationReason: comments.moderationReason,
        createdAt: comments.createdAt,
        userName: users.displayName,
      })
      .from(comments)
      .innerJoin(places, eq(comments.placeId, places.id))
      .innerJoin(users, eq(comments.userId, users.id))
      .where(inArray(comments.status, [...needsReview]))
      .orderBy(desc(comments.createdAt))
      .limit(100),
    db
      .select({
        id: reviewImages.id,
        reviewId: reviewImages.reviewId,
        publicUrl: reviewImages.publicUrl,
        status: reviewImages.status,
        moderationReason: reviewImages.moderationReason,
        createdAt: reviewImages.createdAt,
        placeName: places.name,
        userName: users.displayName,
      })
      .from(reviewImages)
      .innerJoin(reviews, eq(reviewImages.reviewId, reviews.id))
      .innerJoin(places, eq(reviews.placeId, places.id))
      .innerJoin(users, eq(reviews.userId, users.id))
      .where(inArray(reviewImages.status, [...needsReview]))
      .orderBy(desc(reviewImages.createdAt))
      .limit(100),
    db
      .select({
        id: tasteMarks.id,
        placeId: tasteMarks.placeId,
        placeName: places.name,
        feeling: tasteMarks.feeling,
        tasteTags: tasteMarks.tasteTags,
        memory: tasteMarks.memory,
        visibility: tasteMarks.visibility,
        status: tasteMarks.status,
        moderationReason: tasteMarks.moderationReason,
        createdAt: tasteMarks.createdAt,
        userName: users.displayName,
      })
      .from(tasteMarks)
      .innerJoin(places, eq(tasteMarks.placeId, places.id))
      .innerJoin(users, eq(tasteMarks.userId, users.id))
      .where(inArray(tasteMarks.status, [...needsReview]))
      .orderBy(desc(tasteMarks.createdAt))
      .limit(100),
    db
      .select({
        id: tasteMarks.id,
        placeName: places.name,
        photoUrl: tasteMarks.photoUrl,
        photoStatus: tasteMarks.photoStatus,
        photoModerationReason: tasteMarks.photoModerationReason,
        createdAt: tasteMarks.updatedAt,
        userName: users.displayName,
      })
      .from(tasteMarks)
      .innerJoin(places, eq(tasteMarks.placeId, places.id))
      .innerJoin(users, eq(tasteMarks.userId, users.id))
      .where(and(isNotNull(tasteMarks.photoUrl), inArray(tasteMarks.photoStatus, [...needsReview])))
      .orderBy(desc(tasteMarks.updatedAt))
      .limit(100),
    db
      .select({
        id: reports.id,
        targetType: reports.targetType,
        targetId: reports.targetId,
        reason: reports.reason,
        details: reports.details,
        status: reports.status,
        createdAt: reports.createdAt,
        reporterName: users.displayName,
      })
      .from(reports)
      .leftJoin(users, eq(reports.reporterId, users.id))
      .where(eq(reports.status, 'open'))
      .orderBy(desc(reports.createdAt))
      .limit(100),
    getPendingAppeals(),
  ])

  return {
    places: pendingPlaces,
    reviews: pendingReviews,
    comments: pendingComments,
    images: pendingImages,
    tasteMarks: pendingTasteMarks,
    tasteMarkPhotos: pendingTasteMarkPhotos,
    reports: openReports,
    appeals: pendingAppeals,
  }
}

async function findTarget(targetType: 'place' | 'review' | 'comment' | 'image' | 'taste_mark' | 'taste_mark_photo', targetId: string) {
  if (targetType === 'place') {
    const [row] = await db.select().from(places).where(eq(places.id, targetId)).limit(1)
    if (!row) notFound('地点不存在')
    return { ownerId: row.createdBy, eventTargetType: 'place' as const, eventTargetId: row.id }
  }
  if (targetType === 'review') {
    const [row] = await db.select().from(reviews).where(eq(reviews.id, targetId)).limit(1)
    if (!row) notFound('评价不存在')
    return { ownerId: row.userId, eventTargetType: 'review' as const, eventTargetId: row.id }
  }
  if (targetType === 'comment') {
    const [row] = await db.select().from(comments).where(eq(comments.id, targetId)).limit(1)
    if (!row) notFound('评论不存在')
    return { ownerId: row.userId, eventTargetType: 'comment' as const, eventTargetId: row.id }
  }
  if (targetType === 'taste_mark' || targetType === 'taste_mark_photo') {
    const [row] = await db.select().from(tasteMarks).where(eq(tasteMarks.id, targetId)).limit(1)
    if (!row) notFound('味觉印记不存在')
    return { ownerId: row.userId, eventTargetType: 'taste_mark' as const, eventTargetId: row.id }
  }
  const [row] = await db
    .select({ id: reviewImages.id, reviewId: reviewImages.reviewId, userId: reviews.userId })
    .from(reviewImages)
    .innerJoin(reviews, eq(reviewImages.reviewId, reviews.id))
    .where(eq(reviewImages.id, targetId))
    .limit(1)
  if (!row) notFound('图片不存在')
  return { ownerId: row.userId, eventTargetType: 'review' as const, eventTargetId: row.reviewId }
}

export async function moderateTarget(
  targetType: 'place' | 'review' | 'comment' | 'image' | 'taste_mark' | 'taste_mark_photo',
  targetId: string,
  input: AdminModerationAction,
  actorId: string,
) {
  const parsed = adminModerationActionSchema.parse(input)
  const target = await findTarget(targetType, targetId)
  const status = parsed.action === 'approve' ? 'published' : parsed.action === 'hide' ? 'hidden' : 'rejected'

  if (targetType === 'place') {
    await db.update(places).set({ status, updatedAt: new Date() }).where(eq(places.id, targetId))
  } else if (targetType === 'review') {
    await db
      .update(reviews)
      .set({ status, moderationReason: parsed.reason, updatedAt: new Date() })
      .where(eq(reviews.id, targetId))
  } else if (targetType === 'comment') {
    await db
      .update(comments)
      .set({ status, moderationReason: parsed.reason, updatedAt: new Date() })
      .where(eq(comments.id, targetId))
  } else if (targetType === 'taste_mark') {
    await db
      .update(tasteMarks)
      .set({ status, moderationReason: parsed.reason, updatedAt: new Date() })
      .where(eq(tasteMarks.id, targetId))
  } else if (targetType === 'taste_mark_photo') {
    await db
      .update(tasteMarks)
      .set({ photoStatus: status, photoModerationReason: parsed.reason, updatedAt: new Date() })
      .where(eq(tasteMarks.id, targetId))
  } else {
    await db
      .update(reviewImages)
      .set({ status, moderationReason: parsed.reason })
      .where(eq(reviewImages.id, targetId))
  }

  await db.insert(moderationEvents).values({
    targetType: target.eventTargetType,
    targetId: target.eventTargetId,
    source: 'manual',
    riskLevel: parsed.action === 'approve' ? 'none' : parsed.action === 'hide' ? 'high' : 'medium',
    category: parsed.action === 'approve' ? 'safe' : 'other',
    confidence: 1,
    reason: parsed.reason,
    action: parsed.action,
    actorId,
    reviewedAt: new Date(),
  })

  if (parsed.action !== 'approve' && parsed.warnUser && target.ownerId) {
    await db
      .update(users)
      .set({ warningCount: sql`${users.warningCount} + 1`, updatedAt: new Date() })
      .where(eq(users.id, target.ownerId))
    await db.insert(penalties).values({
      userId: target.ownerId,
      reason: parsed.reason,
      type: 'warning',
      createdBy: actorId,
    })
  }

  return { status }
}

export async function resolveReport(reportId: string, resolution: 'resolved' | 'dismissed', actorId: string) {
  if (!['resolved', 'dismissed'].includes(resolution)) badRequest('举报处理结果不正确')
  const [updated] = await db
    .update(reports)
    .set({ status: resolution, handledBy: actorId, handledAt: new Date() })
    .where(and(eq(reports.id, reportId), eq(reports.status, 'open')))
    .returning()
  if (!updated) notFound('待处理举报不存在')
  return updated
}


export async function handleAppeal(appealId: string, status: 'approved' | 'rejected', actorId: string) {
  return resolveAppeal(appealId, status, actorId)
}
