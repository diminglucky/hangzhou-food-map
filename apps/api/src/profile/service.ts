import { and, desc, eq } from 'drizzle-orm'
import { db } from '../db/client.js'
import { comments, penalties, places, reviews } from '../db/schema.js'
import { listUserAppeals } from '../appeals/service.js'

export async function getContributions(userId: string) {
  const [myPlaces, myReviews, myComments, myWarnings, myAppeals] = await Promise.all([
    db
      .select({
        id: places.id,
        name: places.name,
        category: places.category,
        address: places.address,
        status: places.status,
        createdAt: places.createdAt,
      })
      .from(places)
      .where(and(eq(places.createdBy, userId)))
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
      })
      .from(reviews)
      .innerJoin(places, eq(reviews.placeId, places.id))
      .where(eq(reviews.userId, userId))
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
      })
      .from(comments)
      .innerJoin(places, eq(comments.placeId, places.id))
      .where(eq(comments.userId, userId))
      .orderBy(desc(comments.createdAt))
      .limit(100),
    db
      .select({
        id: penalties.id,
        type: penalties.type,
        reason: penalties.reason,
        startsAt: penalties.startsAt,
        endsAt: penalties.endsAt,
        createdAt: penalties.createdAt,
      })
      .from(penalties)
      .where(eq(penalties.userId, userId))
      .orderBy(desc(penalties.createdAt))
      .limit(50),
    listUserAppeals(userId),
  ])

  return { places: myPlaces, reviews: myReviews, comments: myComments, warnings: myWarnings, appeals: myAppeals }
}

