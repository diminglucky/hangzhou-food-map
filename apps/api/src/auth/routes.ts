import type { FastifyInstance } from 'fastify'
import argon2 from 'argon2'
import { eq } from 'drizzle-orm'
import { loginInputSchema, registerInputSchema } from '@foodmap/shared'
import { db } from '../db/client.js'
import { users } from '../db/schema.js'
import { AppError, conflict } from '../http/errors.js'
import { createSession, destroySession, publicUser } from './session.js'

export default async function authRoutes(app: FastifyInstance) {
  app.get('/api/auth/me', async (request) => ({ user: request.user }))

  app.post(
    '/api/auth/register',
    { config: { rateLimit: { max: 8, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const input = registerInputSchema.parse(request.body)
      const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, input.email)).limit(1)
      if (existing) conflict('该邮箱已经注册')

      const passwordHash = await argon2.hash(input.password, { type: argon2.argon2id })
      const [created] = await db
        .insert(users)
        .values({
          email: input.email,
          passwordHash,
          displayName: input.displayName,
        })
        .returning()

      if (!created) throw new AppError(500, 'CREATE_FAILED', '注册失败')
      await createSession(created.id, request, reply)
      return reply.status(201).send({ user: publicUser(created) })
    },
  )

  app.post(
    '/api/auth/login',
    { config: { rateLimit: { max: 12, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const input = loginInputSchema.parse(request.body)
      const [user] = await db.select().from(users).where(eq(users.email, input.email)).limit(1)
      if (!user) throw new AppError(401, 'INVALID_CREDENTIALS', '邮箱或密码不正确')
      if (user.status === 'banned') throw new AppError(403, 'ACCOUNT_BANNED', '账号已被封禁')

      const valid = await argon2.verify(user.passwordHash, input.password)
      if (!valid) throw new AppError(401, 'INVALID_CREDENTIALS', '邮箱或密码不正确')

      await createSession(user.id, request, reply)
      return { user: publicUser(user) }
    },
  )

  app.post('/api/auth/logout', async (request, reply) => {
    await destroySession(request, reply)
    return reply.status(204).send()
  })
}
