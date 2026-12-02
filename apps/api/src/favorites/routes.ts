import type { FastifyInstance } from 'fastify'
import { favoriteInputSchema } from '@foodmap/shared'
import { requireUser } from '../auth/guards.js'
import { addFavorite, listFavorites, removeFavorite } from './service.js'

export default async function favoriteRoutes(app: FastifyInstance) {
  app.get('/api/favorites', async (request) => {
    const user = requireUser(request)
    return { places: await listFavorites(user.id) }
  })

  app.post('/api/favorites', async (request, reply) => {
    const user = requireUser(request)
    const input = favoriteInputSchema.parse(request.body)
    await addFavorite(input.placeId, user.id)
    return reply.status(201).send({ ok: true })
  })

  app.delete<{ Params: { placeId: string } }>('/api/favorites/:placeId', async (request, reply) => {
    const user = requireUser(request)
    await removeFavorite(request.params.placeId, user.id)
    return reply.status(204).send()
  })
}
