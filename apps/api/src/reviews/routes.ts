import type { FastifyInstance } from 'fastify'
import { reviewInputSchema } from '@foodmap/shared'
import { requireActiveUser } from '../auth/guards.js'
import { deleteOwnReview, upsertReview } from './service.js'

export default async function reviewRoutes(app: FastifyInstance) {
  app.post<{ Params: { placeId: string } }>(
    '/api/places/:placeId/reviews',
    { config: { rateLimit: { max: 10, timeWindow: '10 minutes' } } },
    async (request, reply) => {
      const user = requireActiveUser(request)
      const input = reviewInputSchema.parse(request.body)
      const result = await upsertReview(request.params.placeId, user.id, user.warningCount, input)
      return reply.status(202).send(result)
    },
  )

  app.delete<{ Params: { id: string } }>('/api/reviews/:id', async (request, reply) => {
    const user = requireActiveUser(request)
    await deleteOwnReview(request.params.id, user.id)
    return reply.status(204).send()
  })
}
