import { randomUUID } from 'node:crypto'
import { createWriteStream } from 'node:fs'
import { mkdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { pipeline } from 'node:stream/promises'
import { and, desc, eq } from 'drizzle-orm'
import type { TasteMarkInput, TasteMarkPhotoPresignInput } from '@foodmap/shared'
import { tasteMarkInputSchema, tasteMarkPhotoPresignSchema } from '@foodmap/shared'
import { env } from '../config.js'
import { db } from '../db/client.js'
import { places, tasteMarks, users } from '../db/schema.js'
import { AppError, forbidden, notFound } from '../http/errors.js'
import { createAiModerator } from '../moderation/ai.js'
import { createTencentModerator } from '../moderation/tencent.js'
import { createTencentImageModerator } from '../moderation/tencent-image.js'
import { moderateUserText, recordModerationOutcome, resolveModerationStatus } from '../moderation/service.js'
import { extensionByMime, localUploadRoot, presignS3Object } from '../uploads/service.js'

const aiModerator = createAiModerator({
  baseUrl: env.aiModerationBaseUrl,
  apiKey: env.aiModerationApiKey,
  model: env.aiModerationModel,
})
const cloudModerator = createTencentModerator(env.tencentModeration)
const imageModerator = createTencentImageModerator(env.tencentImageModeration)

function publicPhotoUrl(url: string | null, status: string | null) {
  return url && status === 'published' ? url : null
}

export async function upsertTasteMark(placeId: string, userId: string, userWarningCount: number, input: TasteMarkInput) {
  const parsed = tasteMarkInputSchema.parse(input)
  const [place] = await db.select({ id: places.id }).from(places)
    .where(and(eq(places.id, placeId), eq(places.status, 'published'))).limit(1)
  if (!place) notFound('地点不存在或尚未公开')

  const [existing] = await db.select().from(tasteMarks)
    .where(and(eq(tasteMarks.placeId, placeId), eq(tasteMarks.userId, userId))).limit(1)
  const moderation = await moderateUserText(
    `${parsed.memory} ${parsed.tasteTags.join(' ')}`,
    aiModerator ?? undefined,
    cloudModerator ?? undefined,
  )
  const status = resolveModerationStatus({
    result: moderation.result,
    isNewContributor: false,
    hasWarnings: userWarningCount > 0,
    requireFirstContributionReview: false,
  })

  let mark
  if (existing) {
    ;[mark] = await db.update(tasteMarks).set({
      feeling: parsed.feeling,
      tasteTags: parsed.tasteTags,
      memory: parsed.memory,
      visibility: parsed.visibility,
      status,
      moderationReason: moderation.result.reason,
      updatedAt: new Date(),
    }).where(eq(tasteMarks.id, existing.id)).returning()
  } else {
    ;[mark] = await db.insert(tasteMarks).values({
      userId,
      placeId,
      feeling: parsed.feeling,
      tasteTags: parsed.tasteTags,
      memory: parsed.memory,
      visibility: parsed.visibility,
      status,
      moderationReason: moderation.result.reason,
    }).returning()
  }
  if (!mark) throw new Error('Taste mark write failed')

  const warningCount = await recordModerationOutcome({
    targetType: 'taste_mark',
    targetId: mark.id,
    result: moderation.result,
    engine: moderation.engine,
    action: status === 'rejected' ? 'hide' : status === 'pending' ? 'review' : 'allow',
    userId,
  })
  return {
    mark: { ...mark, photoUrl: publicPhotoUrl(mark.photoUrl, mark.photoStatus) },
    created: !existing,
    moderation: moderation.result,
    warningCount,
  }
}

export async function deleteTasteMark(markId: string, userId: string) {
  const [mark] = await db.select().from(tasteMarks).where(eq(tasteMarks.id, markId)).limit(1)
  if (!mark) notFound('味觉印记不存在')
  if (mark.userId !== userId) forbidden('只能修改自己的味觉印记')
  await db.delete(tasteMarks).where(eq(tasteMarks.id, markId))
}

async function assertTasteMarkOwner(markId: string, userId: string) {
  const [mark] = await db.select().from(tasteMarks).where(eq(tasteMarks.id, markId)).limit(1)
  if (!mark) notFound('味觉印记不存在')
  if (mark.userId !== userId) forbidden('只能修改自己的味觉印记')
  return mark
}

async function applyPhotoModeration(markId: string, userId: string, content: Buffer) {
  const result = imageModerator ? await imageModerator(content) : null
  const photoStatus = result
    ? resolveModerationStatus({
        result,
        isNewContributor: false,
        hasWarnings: false,
        requireFirstContributionReview: false,
      })
    : 'pending'
  const photoModerationReason = result?.reason ?? '图片等待人工审核'
  const [updated] = await db.update(tasteMarks).set({
    photoStatus,
    photoModerationReason,
    updatedAt: new Date(),
  }).where(eq(tasteMarks.id, markId)).returning()
  if (result) {
    await recordModerationOutcome({
      targetType: 'taste_mark',
      targetId: markId,
      result,
      engine: 'cloud',
      action: photoStatus === 'rejected' ? 'hide' : photoStatus === 'pending' ? 'review' : 'allow',
      userId,
    })
  }
  return updated
}

export async function uploadTasteMarkPhoto(input: {
  markId: string
  userId: string
  contentType: string
  stream: NodeJS.ReadableStream
}) {
  await assertTasteMarkOwner(input.markId, input.userId)
  const extension = extensionByMime[input.contentType as keyof typeof extensionByMime]
  if (!extension) throw new AppError(400, 'INVALID_IMAGE_TYPE', '只支持 JPG、PNG 或 WebP 图片')
  const directory = path.join(localUploadRoot, 'taste-marks', input.userId, input.markId)
  await mkdir(directory, { recursive: true })
  const fileName = `${randomUUID()}.${extension}`
  const absolutePath = path.join(directory, fileName)
  await pipeline(input.stream, createWriteStream(absolutePath))
  const storageKey = `taste-marks/${input.userId}/${input.markId}/${fileName}`
  await db.update(tasteMarks).set({
    photoUrl: `/uploads/${storageKey}`,
    photoStorageKey: storageKey,
    photoStatus: 'pending',
    photoModerationReason: '图片等待审核',
    updatedAt: new Date(),
  }).where(eq(tasteMarks.id, input.markId))
  const updated = await applyPhotoModeration(input.markId, input.userId, await readFile(absolutePath))
  return { mark: updated, photoUrl: updated?.photoUrl ?? null }
}

export async function presignTasteMarkPhoto(markId: string, userId: string, input: TasteMarkPhotoPresignInput) {
  const parsed = tasteMarkPhotoPresignSchema.parse(input)
  await assertTasteMarkOwner(markId, userId)
  const extension = extensionByMime[parsed.contentType]
  const key = `taste-marks/${userId}/${markId}/${randomUUID()}.${extension}`
  return presignS3Object(key, parsed.contentType)
}

export async function completeTasteMarkPhoto(input: {
  markId: string
  userId: string
  storageKey: string
  contentType: string
}) {
  await assertTasteMarkOwner(input.markId, input.userId)
  const expectedPrefix = `taste-marks/${input.userId}/${input.markId}/`
  if (!input.storageKey.startsWith(expectedPrefix)) throw new AppError(400, 'INVALID_IMAGE_KEY', '图片路径不合法')
  const publicUrl = `${env.s3.publicBaseUrl.replace(/\/$/, '')}/${input.storageKey}`
  const response = await fetch(publicUrl, { signal: AbortSignal.timeout(10_000) })
  if (!response.ok) throw new AppError(502, 'IMAGE_FETCH_FAILED', '无法读取已上传图片')
  const content = Buffer.from(await response.arrayBuffer())
  if (content.length > 8 * 1024 * 1024) throw new AppError(400, 'IMAGE_TOO_LARGE', '图片不能超过 8MB')
  await db.update(tasteMarks).set({
    photoUrl: publicUrl,
    photoStorageKey: input.storageKey,
    photoStatus: 'pending',
    photoModerationReason: '图片等待审核',
    updatedAt: new Date(),
  }).where(eq(tasteMarks.id, input.markId))
  const updated = await applyPhotoModeration(input.markId, input.userId, content)
  return { mark: updated, photoUrl: updated?.photoUrl ?? null }
}

export async function getPlaceTasteData(placeId: string, viewerId?: string) {
  const publicRows = await db.select({
    id: tasteMarks.id,
    feeling: tasteMarks.feeling,
    tasteTags: tasteMarks.tasteTags,
    memory: tasteMarks.memory,
    photoUrl: tasteMarks.photoUrl,
    photoStatus: tasteMarks.photoStatus,
    createdAt: tasteMarks.createdAt,
    updatedAt: tasteMarks.updatedAt,
    userId: users.id,
    displayName: users.displayName,
  }).from(tasteMarks).innerJoin(users, eq(tasteMarks.userId, users.id))
    .where(and(eq(tasteMarks.placeId, placeId), eq(tasteMarks.visibility, 'public'), eq(tasteMarks.status, 'published')))
    .orderBy(desc(tasteMarks.updatedAt)).limit(20)

  const myTasteMark = viewerId
    ? await db.select().from(tasteMarks)
        .where(and(eq(tasteMarks.placeId, placeId), eq(tasteMarks.userId, viewerId))).limit(1)
        .then((rows) => rows[0] ?? null)
    : null
  return {
    publicTasteMarks: publicRows.map((row) => ({
      ...row,
      photoUrl: publicPhotoUrl(row.photoUrl, row.photoStatus),
      user: { id: row.userId, displayName: row.displayName },
    })),
    myTasteMark: myTasteMark ? { ...myTasteMark, photoUrl: publicPhotoUrl(myTasteMark.photoUrl, myTasteMark.photoStatus) } : null,
  }
}

function topTags(marks: Array<{ tasteTags: string[] }>) {
  const counts = new Map<string, number>()
  for (const mark of marks) for (const tag of mark.tasteTags) counts.set(tag, (counts.get(tag) ?? 0) + 1)
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([tag, count]) => ({ tag, count }))
}

export async function listFoodies() {
  const rows = await db.select({
    userId: users.id,
    displayName: users.displayName,
    markId: tasteMarks.id,
    feeling: tasteMarks.feeling,
    tasteTags: tasteMarks.tasteTags,
    memory: tasteMarks.memory,
    photoUrl: tasteMarks.photoUrl,
    photoStatus: tasteMarks.photoStatus,
    updatedAt: tasteMarks.updatedAt,
    placeId: places.id,
    placeName: places.name,
    category: places.category,
    address: places.address,
  }).from(tasteMarks).innerJoin(users, eq(tasteMarks.userId, users.id))
    .innerJoin(places, eq(tasteMarks.placeId, places.id))
    .where(and(eq(tasteMarks.visibility, 'public'), eq(tasteMarks.status, 'published'), eq(places.status, 'published')))
    .orderBy(desc(tasteMarks.updatedAt)).limit(500)

  const grouped = new Map<string, {
    id: string
    displayName: string
    topTags: ReturnType<typeof topTags>
    latestMark: { feeling: string; memory: string; placeName: string; photoUrl: string | null }
    marks: typeof rows
  }>()
  for (const row of rows) {
    const current = grouped.get(row.userId)
    if (current) current.marks.push(row)
    else grouped.set(row.userId, {
      id: row.userId,
      displayName: row.displayName,
      topTags: [],
      latestMark: { feeling: row.feeling, memory: row.memory, placeName: row.placeName, photoUrl: publicPhotoUrl(row.photoUrl, row.photoStatus) },
      marks: [row],
    })
  }
  return [...grouped.values()].map((foodie) => ({
    id: foodie.id,
    displayName: foodie.displayName,
    markCount: foodie.marks.length,
    placeCount: foodie.marks.length,
    topTags: topTags(foodie.marks),
    latestMark: foodie.latestMark,
  })).sort((a, b) => b.markCount - a.markCount).slice(0, 24)
}

export async function getFoodieProfile(userId: string) {
  const [user] = await db.select({ id: users.id, displayName: users.displayName, createdAt: users.createdAt })
    .from(users).where(eq(users.id, userId)).limit(1)
  if (!user) notFound('食客不存在')
  const rows = await db.select({
    id: tasteMarks.id,
    feeling: tasteMarks.feeling,
    tasteTags: tasteMarks.tasteTags,
    memory: tasteMarks.memory,
    photoUrl: tasteMarks.photoUrl,
    photoStatus: tasteMarks.photoStatus,
    updatedAt: tasteMarks.updatedAt,
    placeId: places.id,
    placeName: places.name,
    category: places.category,
    address: places.address,
    longitude: places.longitude,
    latitude: places.latitude,
  }).from(tasteMarks).innerJoin(places, eq(tasteMarks.placeId, places.id))
    .where(and(eq(tasteMarks.userId, userId), eq(tasteMarks.visibility, 'public'), eq(tasteMarks.status, 'published'), eq(places.status, 'published')))
    .orderBy(desc(tasteMarks.updatedAt))
  return {
    ...user,
    markCount: rows.length,
    placeCount: rows.length,
    topTags: topTags(rows),
    publicMarks: rows.map((row) => ({ ...row, photoUrl: publicPhotoUrl(row.photoUrl, row.photoStatus) })),
  }
}

export async function getMyTasteMap(userId: string) {
  const rows = await db.select({
    id: tasteMarks.id,
    feeling: tasteMarks.feeling,
    tasteTags: tasteMarks.tasteTags,
    memory: tasteMarks.memory,
    visibility: tasteMarks.visibility,
    status: tasteMarks.status,
    photoUrl: tasteMarks.photoUrl,
    photoStatus: tasteMarks.photoStatus,
    updatedAt: tasteMarks.updatedAt,
    placeId: places.id,
    placeName: places.name,
    category: places.category,
    address: places.address,
    longitude: places.longitude,
    latitude: places.latitude,
  }).from(tasteMarks).innerJoin(places, eq(tasteMarks.placeId, places.id))
    .where(eq(tasteMarks.userId, userId)).orderBy(desc(tasteMarks.updatedAt))
  return {
    markCount: rows.length,
    topTags: topTags(rows),
    marks: rows.map((row) => ({ ...row, photoUrl: publicPhotoUrl(row.photoUrl, row.photoStatus) })),
  }
}
