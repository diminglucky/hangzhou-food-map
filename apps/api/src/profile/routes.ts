import type { FastifyInstance } from 'fastify'
import { requireUser } from '../auth/guards.js'
import { getContributions } from './service.js'

export default async function profileRoutes(app: FastifyInstance) {
  app.get('/api/me/contributions', async (request) => {
    const user = requireUser(request)
    return getContributions(user.id)
  })
}
