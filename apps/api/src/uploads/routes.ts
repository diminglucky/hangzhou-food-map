import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { presignUploadInputSchema } from '@foodmap/shared'
import { requireActiveUser, requireUser } from '../auth/guards.js'
import { badRequest } from '../http/errors.js'
import { createLocalUpload, presignUpload, registerImage, uploadMode } from './service.js'

const localUploadQuerySchema = z.object({
  reviewId: z.string().uuid(),
})

const completeUploadSchema = z.object({
  reviewId: z.string().uuid(),
  storageKey: z.string().min(1).max(500),
  publicUrl: z.string().min(1).max(800),
})

export default async function uploadRoutes(app: FastifyInstance) {
  app.get('/api/uploads/config', async () => ({ mode: uploadMode }))

  app.post('/api/uploads/local', async (request, reply) => {
    const user = requireActiveUser(request)
    const query = localUploadQuerySchema.parse(request.query)
    const part = await request.file()
    if (!part) badRequest('请选择图片')
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'] as const
    if (!allowedTypes.includes(part.mimetype as (typeof allowedTypes)[number])) {
      badRequest('只支持 JPG、PNG 或 WebP 图片')
    }
    const result = await createLocalUpload({
      reviewId: query.reviewId,
      userId: user.id,
      contentType: part.mimetype as (typeof allowedTypes)[number],
      stream: part.file,
    })
    return reply.status(201).send(result)
  })

  app.post('/api/uploads/presign', async (request) => {
    const user = requireActiveUser(request)
    const input = presignUploadInputSchema.parse(request.body)
    return presignUpload(input, user.id)
  })

  app.post('/api/uploads/complete', async (request, reply) => {
    const user = requireUser(request)
    const input = completeUploadSchema.parse(request.body)
    const expectedPrefix = `reviews/${user.id}/${input.reviewId}/`
    if (!input.storageKey.startsWith(expectedPrefix)) badRequest('图片路径不合法')
    const image = await registerImage(input)
    return reply.status(201).send({ image })
  })
}
