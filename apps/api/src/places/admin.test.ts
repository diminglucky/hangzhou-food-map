import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { eq } from 'drizzle-orm'
import { buildApp } from '../app.js'
import { db, pool } from '../db/client.js'
import { places, users } from '../db/schema.js'

const email = `admin-test-${Date.now()}@example.com`
let app: Awaited<ReturnType<typeof buildApp>>
let userCookie = ''
let adminCookie = ''
let placeId = ''

beforeAll(async () => {
  await db.delete(places).where(eq(places.name, '待审核测试小馆'))
  await db.delete(users).where(eq(users.email, email))
  app = await buildApp({ logger: false })

  const register = await app.inject({
    method: 'POST',
    url: '/api/auth/register',
    payload: { email, password: 'delicious123', displayName: '审核测试员' },
  })
  const setCookie = register.headers['set-cookie']!
  userCookie = (Array.isArray(setCookie) ? setCookie[0]! : setCookie).split(';')[0]!

  const admin = await app.inject({
    method: 'POST',
    url: '/api/auth/login',
    payload: { email: 'admin@hangzhou.local', password: 'ChangeMe123!' },
  })
  const adminSetCookie = admin.headers['set-cookie']!
  adminCookie = (Array.isArray(adminSetCookie) ? adminSetCookie[0]! : adminSetCookie).split(';')[0]!
})

afterAll(async () => {
  await db.delete(places).where(eq(places.name, '待审核测试小馆'))
  await db.delete(users).where(eq(users.email, email))
  await app.close()
  await pool.end()
})

describe('admin moderation API', () => {
  it('blocks normal users from the admin queue', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/admin/queue',
      headers: { cookie: userCookie },
    })
    expect(response.statusCode).toBe(403)
  })

  it('creates a pending place and lets an admin approve it', async () => {
    const created = await app.inject({
      method: 'POST',
      url: '/api/places',
      headers: { cookie: userCookie },
      payload: {
        name: '待审核测试小馆',
        category: 'snack',
        address: '上城区审核路2号',
        description: '用于测试管理后台审核流程。',
        longitude: 120.175,
        latitude: 30.242,
        source: 'manual',
      },
    })
    expect(created.statusCode).toBe(202)
    placeId = created.json().place.id

    const queue = await app.inject({
      method: 'GET',
      url: '/api/admin/queue',
      headers: { cookie: adminCookie },
    })
    expect(queue.statusCode).toBe(200)
    expect(queue.json().places.some((place: { id: string }) => place.id === placeId)).toBe(true)

    const approved = await app.inject({
      method: 'POST',
      url: `/api/admin/place/${placeId}/action`,
      headers: { cookie: adminCookie },
      payload: { action: 'approve', reason: '信息完整，审核通过', warnUser: false },
    })
    expect(approved.statusCode).toBe(200)
    expect(approved.json().status).toBe('published')

    const detail = await app.inject({ method: 'GET', url: `/api/places/${placeId}` })
    expect(detail.statusCode).toBe(200)
    expect(detail.json().place.name).toBe('待审核测试小馆')
  })

  it('allows a signed-in user to report content', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/reports',
      headers: { cookie: userCookie },
      payload: {
        targetType: 'place',
        targetId: placeId,
        reason: 'false-info',
        details: '地址似乎不准确',
      },
    })
    expect(response.statusCode).toBe(201)
  })
})
