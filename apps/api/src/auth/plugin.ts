import fp from 'fastify-plugin'
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { env } from '../config.js'
import { readSession } from './session.js'

export default fp(async function authPlugin(app: FastifyInstance) {
  app.decorateRequest('user', null)

  app.addHook('onRequest', async (request: FastifyRequest, reply: FastifyReply) => {
    request.user = await readSession(request)
    if (!request.user && request.cookies[env.sessionCookieName]) {
      reply.clearCookie(env.sessionCookieName, { path: '/' })
    }
  })
}, { name: 'auth' })
