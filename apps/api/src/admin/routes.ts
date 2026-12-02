import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { adminModerationActionSchema } from '@foodmap/shared'
import { requireStaff } from '../auth/guards.js'
import { getAdminQueue, handleAppeal, moderateTarget, resolveReport } from './service.js'

const targetTypeSchema = z.enum(['place', 'review', 'comment', 'image', 'taste_mark', 'taste_mark_photo'])
const reportResolutionSchema = z.object({ status: z.enum(['resolved', 'dismissed']) })
const appealResolutionSchema = z.object({ status: z.enum(['approved', 'rejected']) })

export default async function adminRoutes(app: FastifyInstance) {
  app.get('/api/admin/queue', async (request) => {
    requireStaff(request)
    return getAdminQueue()
  })

  app.post<{ Params: { targetType: string; id: string } }>(
    '/api/admin/:targetType/:id/action',
    async (request) => {
      const actor = requireStaff(request)
      const targetType = targetTypeSchema.parse(request.params.targetType)
      const input = adminModerationActionSchema.parse(request.body)
      return moderateTarget(targetType, request.params.id, input, actor.id)
    },
  )

  app.post<{ Params: { id: string } }>('/api/admin/appeals/:id', async (request) => {
    const actor = requireStaff(request)
    const input = appealResolutionSchema.parse(request.body)
    return { appeal: await handleAppeal(request.params.id, input.status, actor.id) }
  })

  app.post<{ Params: { id: string } }>('/api/admin/reports/:id', async (request) => {
    const actor = requireStaff(request)
    const input = reportResolutionSchema.parse(request.body)
    return { report: await resolveReport(request.params.id, input.status, actor.id) }
  })
}

