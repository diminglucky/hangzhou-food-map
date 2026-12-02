import { createHash, randomBytes } from 'node:crypto'
import type { FastifyReply, FastifyRequest } from 'fastify'
import { and, eq, gt } from 'drizzle-orm'
import type { UserRole } from '@foodmap/shared'
import { env } from '../config.js'
import { db } from '../db/client.js'
import { sessions, users } from '../db/schema.js'

export type AuthUser = {
  id: string
  email: string
  displayName: string
  role: UserRole
  status: 'active' | 'restricted' | 'banned'
  warningCount: number
  restrictedUntil: Date | null
}

export function hashSessionToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

export function publicUser(user: typeof users.$inferSelect): AuthUser {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    role: user.role,
    status: user.status,
    warningCount: user.warningCount,
    restrictedUntil: user.restrictedUntil,
  }
}

export async function createSession(
  userId: string,
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<string> {
  const token = randomBytes(32).toString('base64url')
  const expiresAt = new Date(Date.now() + env.sessionTtlDays * 24 * 60 * 60 * 1000)
  await db.insert(sessions).values({
    tokenHash: hashSessionToken(token),
    userId,
    expiresAt,
    userAgent: request.headers['user-agent']?.slice(0, 300) ?? null,
    ipHash: request.ip ? createHash('sha256').update(request.ip).digest('hex') : null,
  })

  reply.setCookie(env.sessionCookieName, token, {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure: env.nodeEnv === 'production',
    expires: expiresAt,
  })
  return token
}

export async function readSession(request: FastifyRequest): Promise<AuthUser | null> {
  const token = request.cookies[env.sessionCookieName]
  if (!token) return null
  const tokenHash = hashSessionToken(token)
  const [row] = await db
    .select({ user: users })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, new Date())))
    .limit(1)
  return row ? publicUser(row.user) : null
}

export async function destroySession(request: FastifyRequest, reply: FastifyReply) {
  const token = request.cookies[env.sessionCookieName]
  if (token) {
    await db.delete(sessions).where(eq(sessions.tokenHash, hashSessionToken(token)))
  }
  reply.clearCookie(env.sessionCookieName, { path: '/' })
}
