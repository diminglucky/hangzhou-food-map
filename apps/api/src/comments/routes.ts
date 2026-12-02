import type { FastifyInstance } from 'fastify'
import { commentInputSchema } from '@foodmap/shared'
import { requireActiveUser } from '../auth/guards.js'
import { createComment, deleteOwnComment } from './service.js'

export default async function commentRoutes(app: FastifyInstance) {
  app.post<{ Params: { placeId: string } }>(
    '/api/places/:placeId/comments',
    { config: { rateLimit: { max: 20, timeWindow: '10 minutes' } } },
    async (request, reply) => {
      const user = requireActiveUser(request)
      const input = commentInputSchema.parse(request.body)
      const result = await createComment(request.params.placeId, user.id, user.warningCount, input)
      return reply.status(result.comment.status === 'published' ? 201 : 202).send(result)
    },
  )

  app.delete<{ Params: { id: string } }>('/api/comments/:id', async (request, reply) => {
    const user = requireActiveUser(request)
    await deleteOwnComment(request.params.id, user.id)
    return reply.status(204).send()
  })
}
