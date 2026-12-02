import type { FastifyInstance } from 'fastify'
import { createPlaceInputSchema, placeQuerySchema } from '@foodmap/shared'
import { requireActiveUser } from '../auth/guards.js'
import { createPlace, getPlaceDetail, listPlaces } from './service.js'

export default async function placeRoutes(app: FastifyInstance) {
  app.get('/api/places', async (request) => {
    const query = placeQuerySchema.parse(request.query)
    return { places: await listPlaces(query) }
  })

  app.get<{ Params: { id: string } }>('/api/places/:id', async (request) => {
    return { place: await getPlaceDetail(request.params.id, request.user?.id) }
  })

  app.post(
    '/api/places',
    { config: { rateLimit: { max: 10, timeWindow: '10 minutes' } } },
    async (request, reply) => {
      const user = requireActiveUser(request)
      const input = createPlaceInputSchema.parse(request.body)
      const place = await createPlace(input, user.id)
      return reply.status(202).send({ place })
    },
  )
}
