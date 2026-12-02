import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { eq } from 'drizzle-orm'
import { buildApp } from '../app.js'
import { db, pool } from '../db/client.js'
import { users } from '../db/schema.js'

const email = `auth-test-${Date.now()}@example.com`
let app: Awaited<ReturnType<typeof buildApp>>

beforeAll(async () => {
  app = await buildApp({ logger: false })
})

afterAll(async () => {
  await db.delete(users).where(eq(users.email, email))
  await app.close()
  await pool.end()
})

describe('email authentication', () => {
  it('registers a user and returns a session cookie', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: {
        email,
        password: 'delicious123',
        displayName: '测试食客',
      },
    })

    expect(response.statusCode).toBe(201)
    expect(response.json().user.email).toBe(email)
    expect(response.headers['set-cookie']).toContain('foodmap_session=')
  })

  it('rejects duplicate registration', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: {
        email,
        password: 'delicious123',
        displayName: '重复用户',
      },
    })

    expect(response.statusCode).toBe(409)
  })

  it('rejects a bad password', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { email, password: 'wrong-password' },
    })

    expect(response.statusCode).toBe(401)
  })

  it('logs in, returns the current user, then logs out', async () => {
    const login = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { email, password: 'delicious123' },
    })
    expect(login.statusCode).toBe(200)
    const setCookie = login.headers['set-cookie']!
    const cookie = (Array.isArray(setCookie) ? setCookie[0]! : setCookie).split(';')[0]!

    const me = await app.inject({
      method: 'GET',
      url: '/api/auth/me',
      headers: { cookie },
    })
    expect(me.statusCode).toBe(200)
    expect(me.json().user.displayName).toBe('测试食客')

    const logout = await app.inject({
      method: 'POST',
      url: '/api/auth/logout',
      headers: { cookie },
    })
    expect(logout.statusCode).toBe(204)

    const afterLogout = await app.inject({
      method: 'GET',
      url: '/api/auth/me',
      headers: { cookie },
    })
    expect(afterLogout.json().user).toBeNull()
  })

  it('requires login for writes', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/places',
      payload: {
        name: '未登录地点',
        category: 'snack',
        address: '上城区',
        description: '',
        longitude: 120.17,
        latitude: 30.24,
        source: 'manual',
      },
    })
    expect(response.statusCode).toBe(401)
  })
})

