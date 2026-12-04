import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { tasteMarkInputSchema, tasteMarkPhotoPresignSchema } from '@foodmap/shared'
import { requireActiveUser, requireUser } from '../auth/guards.js'
import { AppError } from '../http/errors.js'
import {
  deleteTasteMark,
  getFoodieProfile,
  getMyTasteMap,
  completeTasteMarkPhoto,
  listFoodies,
  presignTasteMarkPhoto,
  uploadTasteMarkPhoto,
  upsertTasteMark,
} from './service.js'

const completePhotoSchema = z.object({
  storageKey: z.string().min(1).max(500),
  contentType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
})


export default async function tasteRoutes(app: FastifyInstance) {
  app.post<{ Params: { placeId: string } }>(
    '/api/taste-marks/place/:placeId',
    { config: { rateLimit: { max: 30, timeWindow: '10 minutes' } } },
    async (request, reply) => {
      const user = requireActiveUser(request)
      const input = tasteMarkInputSchema.parse(request.body)
      const result = await upsertTasteMark(request.params.placeId, user.id, user.warningCount, input)
      return reply.status(result.created ? 201 : 200).send(result)
    },
  )

  app.delete<{ Params: { id: string } }>('/api/taste-marks/:id', async (request, reply) => {
    const user = requireActiveUser(request)
    await deleteTasteMark(request.params.id, user.id)
    return reply.status(204).send()
  })

  app.post<{ Params: { id: string } }>('/api/taste-marks/:id/photo', async (request, reply) => {
    const user = requireActiveUser(request)
    const part = await request.file()
    if (!part) throw new AppError(400, 'IMAGE_REQUIRED', '请选择图片')
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'] as const
    if (!allowedTypes.includes(part.mimetype as (typeof allowedTypes)[number])) {
      throw new AppError(400, 'INVALID_IMAGE_TYPE', '只支持 JPG、PNG 或 WebP 图片')
    }
    const result = await uploadTasteMarkPhoto({
      markId: request.params.id,
      userId: user.id,
      contentType: part.mimetype,
      stream: part.file,
    })
    return reply.status(201).send(result)
  })

  app.post<{ Params: { id: string } }>('/api/taste-marks/:id/photo/presign', async (request) => {
    const user = requireActiveUser(request)
    const input = tasteMarkPhotoPresignSchema.parse(request.body)
    return presignTasteMarkPhoto(request.params.id, user.id, input)
  })

  app.post<{ Params: { id: string } }>('/api/taste-marks/:id/photo/complete', async (request) => {
    const user = requireActiveUser(request)
    const input = completePhotoSchema.parse(request.body)
    return completeTasteMarkPhoto({
      markId: request.params.id,
      userId: user.id,
      storageKey: input.storageKey,
      contentType: input.contentType,
    })
  })

  app.get('/api/foodies', async () => ({ foodies: await listFoodies() }))
  app.get<{ Params: { userId: string } }>('/api/foodies/:userId', async (request) => ({
    foodie: await getFoodieProfile(request.params.userId),
  }))

  app.get('/api/me/taste-map', async (request) => {
    const user = requireUser(request)
    return getMyTasteMap(user.id)
  })
}
