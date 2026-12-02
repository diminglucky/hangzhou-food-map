import type { FastifyInstance } from 'fastify'
import { eq } from 'drizzle-orm'
import { reportInputSchema } from '@foodmap/shared'
import { requireUser } from '../auth/guards.js'
import { db } from '../db/client.js'
import { comments, places, reports, reviews, tasteMarks } from '../db/schema.js'
import { badRequest } from '../http/errors.js'

async function targetExists(targetType: 'place' | 'review' | 'comment' | 'taste_mark', targetId: string) {
  if (targetType === 'place') {
    const [row] = await db.select({ id: places.id }).from(places).where(eq(places.id, targetId)).limit(1)
    return Boolean(row)
  }
  if (targetType === 'review') {
    const [row] = await db.select({ id: reviews.id }).from(reviews).where(eq(reviews.id, targetId)).limit(1)
    return Boolean(row)
  }
  if (targetType === 'comment') {
    const [row] = await db.select({ id: comments.id }).from(comments).where(eq(comments.id, targetId)).limit(1)
    return Boolean(row)
  }
  const [row] = await db.select({ id: tasteMarks.id }).from(tasteMarks).where(eq(tasteMarks.id, targetId)).limit(1)
  return Boolean(row)
}

export default async function reportRoutes(app: FastifyInstance) {
  app.post('/api/reports', async (request, reply) => {
    const user = requireUser(request)
    const input = reportInputSchema.parse(request.body)
    if (!(await targetExists(input.targetType, input.targetId))) badRequest('举报目标不存在')
    const [report] = await db
      .insert(reports)
      .values({
        reporterId: user.id,
        targetType: input.targetType,
        targetId: input.targetId,
        reason: input.reason,
        details: input.details,
      })
      .returning()
    return reply.status(201).send({ report })
  })
}
