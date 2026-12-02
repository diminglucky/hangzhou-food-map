import type { FastifyRequest } from 'fastify'
import { AppError } from '../http/errors.js'
import type { AuthUser } from './session.js'

export function requireUser(request: FastifyRequest): AuthUser {
  if (!request.user) throw new AppError(401, 'UNAUTHORIZED', '请先登录')
  if (request.user.status === 'banned') throw new AppError(403, 'ACCOUNT_BANNED', '账号已被封禁')
  return request.user
}

export function requireActiveUser(request: FastifyRequest): AuthUser {
  const user = requireUser(request)
  if (
    user.status === 'restricted' &&
    (!user.restrictedUntil || user.restrictedUntil.getTime() > Date.now())
  ) {
    throw new AppError(403, 'ACCOUNT_RESTRICTED', '账号暂时无法发布内容')
  }
  return user
}

export function requireStaff(request: FastifyRequest): AuthUser {
  const user = requireUser(request)
  if (user.role !== 'admin' && user.role !== 'moderator') {
    throw new AppError(403, 'ADMIN_REQUIRED', '需要管理员权限')
  }
  return user
}
