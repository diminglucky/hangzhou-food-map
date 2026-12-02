import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { searchPois } from './service.js'

const querySchema = z.object({ q: z.string().trim().min(1).max(80) })

export default async function poiRoutes(app: FastifyInstance) {
  app.get('/api/poi/search', { config: { rateLimit: { max: 30, timeWindow: '1 minute' } } }, async (request) => {
    const { q } = querySchema.parse(request.query)
    return searchPois(q)
  })
}
