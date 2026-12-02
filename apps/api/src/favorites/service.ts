import { and, eq, sql } from 'drizzle-orm'
import { db } from '../db/client.js'
import { favorites, places, reviews } from '../db/schema.js'
import { notFound } from '../http/errors.js'

export async function addFavorite(placeId: string, userId: string) {
  const [place] = await db
    .select({ id: places.id })
    .from(places)
    .where(and(eq(places.id, placeId), eq(places.status, 'published')))
    .limit(1)
  if (!place) notFound('地点不存在或尚未公开')
  await db.insert(favorites).values({ userId, placeId }).onConflictDoNothing()
}

export async function removeFavorite(placeId: string, userId: string) {
  await db.delete(favorites).where(and(eq(favorites.userId, userId), eq(favorites.placeId, placeId)))
}

export async function listFavorites(userId: string) {
  const rating = sql<number>`coalesce(avg(${reviews.rating}), 0)`
  const reviewCount = sql<number>`count(${reviews.id})`
  const rows = await db
    .select({
      id: places.id,
      name: places.name,
      category: places.category,
      address: places.address,
      description: places.description,
      longitude: places.longitude,
      latitude: places.latitude,
      coverUrl: sql<string | null>`(SELECT ri.public_url FROM review_images ri JOIN reviews rv ON rv.id = ri.review_id WHERE rv.place_id = ${places.id} AND rv.status = 'published' AND ri.status = 'published' ORDER BY ri.created_at ASC LIMIT 1)`,
      rating,
      reviewCount,
    })
    .from(favorites)
    .innerJoin(places, eq(favorites.placeId, places.id))
    .leftJoin(reviews, and(eq(reviews.placeId, places.id), eq(reviews.status, 'published')))
    .where(and(eq(favorites.userId, userId), eq(places.status, 'published')))
    .groupBy(places.id, favorites.createdAt)
    .orderBy(sql`${favorites.createdAt} desc`)

  return rows.map((row) => ({
    ...row,
    rating: Number(Number(row.rating).toFixed(1)),
    reviewCount: Number(row.reviewCount),
  }))
}


