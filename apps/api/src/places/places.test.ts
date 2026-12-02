import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { eq } from 'drizzle-orm'
import { buildApp } from '../app.js'
import { db, pool } from '../db/client.js'
import { places, users } from '../db/schema.js'

const email = `place-test-${Date.now()}@example.com`
let app: Awaited<ReturnType<typeof buildApp>>
let cookie = ''

beforeAll(async () => {
  await db.delete(places).where(eq(places.name, '测试小馆'))
  app = await buildApp({ logger: false })
})

afterAll(async () => {
  await db.delete(places).where(eq(places.name, '测试小馆'))
  await db.delete(users).where(eq(users.email, email))
  await app.close()
  await pool.end()
})

describe('places API', () => {
  it('lists published Hangzhou places with rating summaries', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/places' })
    expect(response.statusCode).toBe(200)
    const body = response.json()
    expect(body.places.length).toBeGreaterThanOrEqual(14)
    expect(body.places[0]).toMatchObject({
      category: expect.any(String),
      longitude: expect.any(Number),
      latitude: expect.any(Number),
      rating: expect.any(Number),
    })
  })

  it('filters by category, query and map bounds', async () => {
    const category = await app.inject({ method: 'GET', url: '/api/places?category=snack' })
    expect(category.json().places.every((place: { category: string }) => place.category === 'snack')).toBe(true)

    const search = await app.inject({ method: 'GET', url: '/api/places?q=%E6%A5%BC%E5%A4%96%E6%A5%BC' })
    expect(search.json().places[0].name).toContain('楼外楼')

    const bounds = await app.inject({
      method: 'GET',
      url: '/api/places?minLng=120.13&minLat=30.23&maxLng=120.19&maxLat=30.27',
    })
    expect(bounds.json().places.length).toBeGreaterThan(0)
  })

  it('registers a contributor, creates a pending place and rejects duplicates', async () => {
    const register = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: { email, password: 'delicious123', displayName: '地点测试员' },
    })
    expect(register.statusCode).toBe(201)
    const setCookie = register.headers['set-cookie']!
    cookie = (Array.isArray(setCookie) ? setCookie[0]! : setCookie).split(';')[0]!

    const payload = {
      name: '测试小馆',
      category: 'snack',
      address: '上城区测试路1号',
      description: '用于接口测试的小店',
      longitude: 120.171,
      latitude: 30.241,
      source: 'manual',
    }

    const created = await app.inject({
      method: 'POST',
      url: '/api/places',
      headers: { cookie },
      payload,
    })
    expect(created.statusCode).toBe(202)
    expect(created.json().place.status).toBe('pending')

    const duplicate = await app.inject({
      method: 'POST',
      url: '/api/places',
      headers: { cookie },
      payload,
    })
    expect(duplicate.statusCode).toBe(409)
    expect(duplicate.json().error.code).toBe('CONFLICT')
  })

  it('includes published reviews and comments in place details', async () => {
    const list = await app.inject({ method: 'GET', url: '/api/places?q=%E6%A5%BC%E5%A4%96%E6%A5%BC' })
    const id = list.json().places[0].id
    const detail = await app.inject({ method: 'GET', url: `/api/places/${id}` })
    expect(detail.statusCode).toBe(200)
    expect(detail.json().place.reviews.length).toBeGreaterThan(0)
    expect(detail.json().place.reviews[0].user.displayName).toBeTruthy()
  })
})





