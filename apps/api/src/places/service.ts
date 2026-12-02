import { and, asc, desc, eq, ilike, inArray, ne, or, sql } from 'drizzle-orm'
import type { CreatePlaceInput, PlaceQuery } from '@foodmap/shared'
import { createPlaceInputSchema } from '@foodmap/shared'
import { db } from '../db/client.js'
import {
  comments,
  favorites,
  moderationEvents,
  places,
  reviewImages,
  reviews,
  users,
} from '../db/schema.js'
import { conflict, notFound } from '../http/errors.js'
import { evaluateRules } from '../moderation/service.js'
import { getPlaceTasteData } from '../taste/service.js'

export type PlaceSummary = {
  id: string
  name: string
  category: string
  address: string
  description: string
  longitude: number
  latitude: number
  rating: number
  reviewCount: number
  source: string
  coverUrl: string | null
}

function reviewAggregates() {
  return {
    rating: sql<number>`coalesce(avg(${reviews.rating}), 0)`,
    reviewCount: sql<number>`count(${reviews.id})`,
  }
}

export async function listPlaces(query: PlaceQuery): Promise<PlaceSummary[]> {
  const conditions = [eq(places.status, 'published')]
  if (query.category) conditions.push(eq(places.category, query.category))
  if (query.q) {
    const term = `%${query.q}%`
    conditions.push(
      or(
        ilike(places.name, term),
        ilike(places.address, term),
        ilike(places.description, term),
      )!,
    )
  }
  if (query.minLng !== undefined && query.minLat !== undefined && query.maxLng !== undefined && query.maxLat !== undefined) {
    conditions.push(
      sql<boolean>`${places.location} && ST_MakeEnvelope(${query.minLng}, ${query.minLat}, ${query.maxLng}, ${query.maxLat}, 4326)`,
    )
  }

  const aggregate = reviewAggregates()
  const rows = await db
    .select({
      id: places.id,
      name: places.name,
      category: places.category,
      address: places.address,
      description: places.description,
      longitude: places.longitude,
      latitude: places.latitude,
      source: places.source,
      coverUrl: sql<string | null>`(SELECT ri.public_url FROM review_images ri JOIN reviews rv ON rv.id = ri.review_id WHERE rv.place_id = ${places.id} AND rv.status = 'published' AND ri.status = 'published' ORDER BY ri.created_at ASC LIMIT 1)`,
      ...aggregate,
    })
    .from(places)
    .leftJoin(
      reviews,
      and(eq(reviews.placeId, places.id), eq(reviews.status, 'published')),
    )
    .where(and(...conditions))
    .groupBy(places.id)
    .orderBy(desc(aggregate.rating), desc(aggregate.reviewCount), asc(places.name))
    .limit(query.limit)

  return rows.map((row) => ({
    ...row,
    rating: Number(Number(row.rating).toFixed(1)),
    reviewCount: Number(row.reviewCount),
  }))
}

export async function getPlaceDetail(placeId: string, viewerId?: string) {
  const aggregate = reviewAggregates()
  const [placeRow] = await db
    .select({
      id: places.id,
      name: places.name,
      category: places.category,
      address: places.address,
      description: places.description,
      longitude: places.longitude,
      latitude: places.latitude,
      source: places.source,
      amapPoiId: places.amapPoiId,
      coverUrl: sql<string | null>`(SELECT ri.public_url FROM review_images ri JOIN reviews rv ON rv.id = ri.review_id WHERE rv.place_id = ${places.id} AND rv.status = 'published' AND ri.status = 'published' ORDER BY ri.created_at ASC LIMIT 1)`,
      status: places.status,
      createdAt: places.createdAt,
      ...aggregate,
    })
    .from(places)
    .leftJoin(reviews, and(eq(reviews.placeId, places.id), eq(reviews.status, 'published')))
    .where(and(eq(places.id, placeId), eq(places.status, 'published')))
    .groupBy(places.id)
    .limit(1)

  if (!placeRow) notFound('地点不存在或尚未公开')

  const [reviewRows, commentRows, favoriteRow, tasteData] = await Promise.all([
    db
      .select({
        id: reviews.id,
        rating: reviews.rating,
        content: reviews.content,
        avgPrice: reviews.avgPrice,
        recommendedDishes: reviews.recommendedDishes,
        createdAt: reviews.createdAt,
        updatedAt: reviews.updatedAt,
        userId: users.id,
        displayName: users.displayName,
      })
      .from(reviews)
      .innerJoin(users, eq(reviews.userId, users.id))
      .where(and(eq(reviews.placeId, placeId), eq(reviews.status, 'published')))
      .orderBy(desc(reviews.createdAt)),
    db
      .select({
        id: comments.id,
        content: comments.content,
        parentId: comments.parentId,
        createdAt: comments.createdAt,
        userId: users.id,
        displayName: users.displayName,
      })
      .from(comments)
      .innerJoin(users, eq(comments.userId, users.id))
      .where(and(eq(comments.placeId, placeId), eq(comments.status, 'published')))
      .orderBy(asc(comments.createdAt))
      .limit(100),
    viewerId
      ? db
          .select({ placeId: favorites.placeId })
          .from(favorites)
          .where(and(eq(favorites.placeId, placeId), eq(favorites.userId, viewerId)))
          .limit(1)
      : Promise.resolve([]),
    getPlaceTasteData(placeId, viewerId),
  ])

  const reviewIds = reviewRows.map((review) => review.id)
  const imageRows = reviewIds.length
    ? await db
        .select({
          id: reviewImages.id,
          reviewId: reviewImages.reviewId,
          publicUrl: reviewImages.publicUrl,
          sortOrder: reviewImages.sortOrder,
        })
        .from(reviewImages)
        .where(and(inArray(reviewImages.reviewId, reviewIds), eq(reviewImages.status, 'published')))
        .orderBy(asc(reviewImages.sortOrder))
    : []

  const imagesByReview = new Map<string, typeof imageRows>()
  for (const image of imageRows) {
    const list = imagesByReview.get(image.reviewId) ?? []
    list.push(image)
    imagesByReview.set(image.reviewId, list)
  }

  return {
    id: placeRow.id,
    name: placeRow.name,
    category: placeRow.category,
    address: placeRow.address,
    description: placeRow.description,
    longitude: placeRow.longitude,
    latitude: placeRow.latitude,
    source: placeRow.source,
    amapPoiId: placeRow.amapPoiId,
    coverUrl: placeRow.coverUrl,
    createdAt: placeRow.createdAt,
    rating: Number(Number(placeRow.rating).toFixed(1)),
    reviewCount: Number(placeRow.reviewCount),
    isFavorite: favoriteRow.length > 0,
    reviews: reviewRows.map((review) => ({
      ...review,
      recommendedDishes: review.recommendedDishes ?? [],
      images: imagesByReview.get(review.id) ?? [],
      user: { id: review.userId, displayName: review.displayName },
    })),
    publicTasteMarks: tasteData.publicTasteMarks,
    myTasteMark: tasteData.myTasteMark,
    comments: commentRows.map((comment) => ({
      ...comment,
      user: { id: comment.userId, displayName: comment.displayName },
    })),
  }
}

export async function createPlace(input: CreatePlaceInput, userId: string) {
  const parsed = createPlaceInputSchema.parse(input)
  const point = sql`ST_SetSRID(ST_MakePoint(${parsed.longitude}, ${parsed.latitude}), 4326)`
  const duplicateName = ilike(places.name, parsed.name)
  const duplicateConditions = [
    ne(places.status, 'deleted'),
    or(
      parsed.amapPoiId ? eq(places.amapPoiId, parsed.amapPoiId) : undefined,
      and(
        duplicateName,
        sql<boolean>`ST_DWithin(${places.location}::geography, ${point}::geography, 150)`,
      ),
    ),
  ].filter((condition) => condition !== undefined)

  const [duplicate] = await db
    .select({ id: places.id, name: places.name, status: places.status })
    .from(places)
    .where(and(...duplicateConditions))
    .limit(1)

  if (duplicate) {
    conflict('附近已经有同名地点，请直接在地点详情中评价', {
      existingPlaceId: duplicate.id,
      existingPlaceName: duplicate.name,
    })
  }

  const ruleResult = evaluateRules(`${parsed.name} ${parsed.description}`)
  const status = ruleResult.riskLevel === 'high' ? 'rejected' : 'pending'
  const [created] = await db
    .insert(places)
    .values({
      name: parsed.name,
      category: parsed.category,
      address: parsed.address,
      description: parsed.description,
      longitude: parsed.longitude,
      latitude: parsed.latitude,
      location: { x: parsed.longitude, y: parsed.latitude },
      source: parsed.source,
      amapPoiId: parsed.amapPoiId ?? null,
      createdBy: userId,
      status,
    })
    .returning()

  if (!created) throw new Error('Place insert failed')
  await db.insert(moderationEvents).values({
    targetType: 'place',
    targetId: created.id,
    source: 'rule',
    riskLevel: ruleResult.riskLevel,
    category: ruleResult.category,
    confidence: ruleResult.confidence,
    reason: ruleResult.reason,
    action: status === 'rejected' ? 'hide' : 'review',
  })

  return created
}
