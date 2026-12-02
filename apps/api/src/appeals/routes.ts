import type { FastifyInstance } from 'fastify'
import { appealInputSchema } from '@foodmap/shared'
import { requireUser } from '../auth/guards.js'
import { createAppeal, listUserAppeals } from './service.js'

export default async function appealRoutes(app: FastifyInstance) {
  app.post('/api/appeals', async (request, reply) => {
    const user = requireUser(request)
    const input = appealInputSchema.parse(request.body)
    const appeal = await createAppeal(input, user.id)
    return reply.status(201).send({ appeal })
  })

  app.get('/api/me/appeals', async (request) => {
    const user = requireUser(request)
    return { appeals: await listUserAppeals(user.id) }
  })
}
