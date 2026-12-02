import { mkdirSync } from 'node:fs'
import Fastify, { type FastifyServerOptions } from 'fastify'
import cookie from '@fastify/cookie'
import cors from '@fastify/cors'
import helmet from '@fastify/helmet'
import rateLimit from '@fastify/rate-limit'
import multipart from '@fastify/multipart'
import fastifyStatic from '@fastify/static'
import { env } from './config.js'
import authPlugin from './auth/plugin.js'
import authRoutes from './auth/routes.js'
import placeRoutes from './places/routes.js'
import reviewRoutes from './reviews/routes.js'
import commentRoutes from './comments/routes.js'
import favoriteRoutes from './favorites/routes.js'
import uploadRoutes from './uploads/routes.js'
import adminRoutes from './admin/routes.js'
import reportRoutes from './reports/routes.js'
import poiRoutes from './poi/routes.js'
import profileRoutes from './profile/routes.js'
import appealRoutes from './appeals/routes.js'
import tasteRoutes from './taste/routes.js'
import { localUploadRoot } from './uploads/service.js'
import { AppError, handleError } from './http/errors.js'

export async function buildApp(options: FastifyServerOptions = {}) {
  const app = Fastify({
    ...options,
    logger: options.logger ?? (env.nodeEnv === 'test' ? false : { level: 'info' }),
    trustProxy: true,
    bodyLimit: 1024 * 1024,
  })

  app.setErrorHandler((error, request, reply) => handleError(error, request, reply))
  await app.register(helmet, { contentSecurityPolicy: false })
  await app.register(cors, {
    origin: env.webOrigin,
    credentials: true,
    methods: ['GET', 'HEAD', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
  })
  await app.register(cookie)
  await app.register(rateLimit, { global: false, max: 120, timeWindow: '1 minute' })
  await app.register(multipart, {
    limits: { fileSize: 8 * 1024 * 1024, files: 1 },
  })
  mkdirSync(localUploadRoot, { recursive: true })
  await app.register(fastifyStatic, {
    root: localUploadRoot,
    prefix: '/uploads/',
    decorateReply: false,
  })

  app.addHook('onRequest', async (request) => {
    if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method)) {
      const origin = request.headers.origin
      if (origin && origin !== env.webOrigin) {
        throw new AppError(403, 'INVALID_ORIGIN', '请求来源不受信任')
      }
    }
  })

  await app.register(authPlugin)
  await app.register(authRoutes)
  await app.register(placeRoutes)
  await app.register(reviewRoutes)
  await app.register(commentRoutes)
  await app.register(favoriteRoutes)
  await app.register(uploadRoutes)
  await app.register(adminRoutes)
  await app.register(reportRoutes)
  await app.register(poiRoutes)
  await app.register(profileRoutes)
  await app.register(appealRoutes)
  await app.register(tasteRoutes)

  app.get('/api/health', async () => ({ ok: true, city: 'hangzhou' }))
  return app
}
