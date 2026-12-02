import type { FastifyReply, FastifyRequest } from 'fastify'
import { ZodError } from 'zod'

export class AppError extends Error {
  constructor(
    public statusCode: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message)
  }
}

export function notFound(message = '请求的资源不存在'): never {
  throw new AppError(404, 'NOT_FOUND', message)
}

export function forbidden(message = '没有权限执行此操作'): never {
  throw new AppError(403, 'FORBIDDEN', message)
}

export function conflict(message: string, details?: unknown): never {
  throw new AppError(409, 'CONFLICT', message, details)
}

export function badRequest(message: string, details?: unknown): never {
  throw new AppError(400, 'BAD_REQUEST', message, details)
}

export function handleError(
  error: unknown,
  request: FastifyRequest,
  reply: FastifyReply,
) {
  if (error instanceof ZodError) {
    return reply.status(400).send({
      error: {
        code: 'VALIDATION_ERROR',
        message: '提交内容格式不正确',
        details: error.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
      },
    })
  }

  if (error instanceof AppError) {
    return reply.status(error.statusCode).send({
      error: { code: error.code, message: error.message, details: error.details },
    })
  }

  const postgresCode =
    typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : undefined
  if (postgresCode === '23505') {
    return reply.status(409).send({
      error: { code: 'CONFLICT', message: '该内容已经存在' },
    })
  }

  request.log.error({ err: error }, 'Unhandled API error')
  return reply.status(500).send({
    error: { code: 'INTERNAL_ERROR', message: '服务器暂时无法处理请求' },
  })
}




