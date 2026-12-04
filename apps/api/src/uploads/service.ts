import { randomUUID } from 'node:crypto'
import { createWriteStream } from 'node:fs'
import { mkdir } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { pipeline } from 'node:stream/promises'
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import type { PresignUploadInput } from '@foodmap/shared'
import { presignUploadInputSchema } from '@foodmap/shared'
import { env } from '../config.js'
import { db } from '../db/client.js'
import { reviewImages } from '../db/schema.js'
import { assertReviewOwner } from '../reviews/service.js'

const currentDir = path.dirname(fileURLToPath(import.meta.url))
export const localUploadRoot = path.resolve(currentDir, '../../.data/uploads')
export const uploadMode = env.s3.endpoint === 'local' ? 'local' : 's3'

const s3 = uploadMode === 's3'
  ? new S3Client({
      region: env.s3.region,
      endpoint: env.s3.endpoint,
      forcePathStyle: env.s3.forcePathStyle,
      credentials: {
        accessKeyId: env.s3.accessKey,
        secretAccessKey: env.s3.secretKey,
      },
    })
  : null

export const extensionByMime: Record<PresignUploadInput['contentType'], string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

export async function registerImage(input: {
  reviewId: string
  storageKey: string
  publicUrl: string
}) {
  const [image] = await db
    .insert(reviewImages)
    .values({
      reviewId: input.reviewId,
      storageKey: input.storageKey,
      publicUrl: input.publicUrl,
      status: 'pending',
      moderationReason: '图片等待审核',
    })
    .returning()
  return image
}

export async function createLocalUpload(input: {
  reviewId: string
  userId: string
  contentType: PresignUploadInput['contentType']
  stream: NodeJS.ReadableStream
}) {
  await assertReviewOwner(input.reviewId, input.userId)
  const directory = path.join(localUploadRoot, input.userId, input.reviewId)
  await mkdir(directory, { recursive: true })
  const fileName = `${randomUUID()}.${extensionByMime[input.contentType]}`
  const absolutePath = path.join(directory, fileName)
  await pipeline(input.stream, createWriteStream(absolutePath))
  const storageKey = `${input.userId}/${input.reviewId}/${fileName}`
  const publicUrl = `/uploads/${storageKey}`
  const image = await registerImage({ reviewId: input.reviewId, storageKey, publicUrl })
  return { image, publicUrl }
}

export async function presignS3Object(key: string, contentType: PresignUploadInput['contentType']) {
  if (!s3) throw new Error('S3 is not configured')
  const command = new PutObjectCommand({
    Bucket: env.s3.bucket,
    Key: key,
    ContentType: contentType,
  })
  const uploadUrl = await getSignedUrl(s3, command, { expiresIn: 300 })
  const publicUrl = `${env.s3.publicBaseUrl.replace(/\/$/, '')}/${key}`
  return { uploadUrl, publicUrl, storageKey: key, expiresIn: 300 }
}

export async function presignUpload(input: PresignUploadInput, userId: string) {
  const parsed = presignUploadInputSchema.parse(input)
  if (!s3) throw new Error('S3 is not configured')
  await assertReviewOwner(parsed.reviewId, userId)
  const extension = extensionByMime[parsed.contentType]
  const key = `reviews/${userId}/${parsed.reviewId}/${randomUUID()}.${extension}`
  return presignS3Object(key, parsed.contentType)
}
