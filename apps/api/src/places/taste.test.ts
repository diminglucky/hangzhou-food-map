import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { eq } from 'drizzle-orm'
import { buildApp } from '../app.js'
import { db, pool } from '../db/client.js'
import { users } from '../db/schema.js'

const email = `taste-test-${Date.now()}@example.com`
const placeId = '20000000-0000-4000-8000-000000000001'
let app: Awaited<ReturnType<typeof buildApp>>
let cookie = ''
let userId = ''
let markId = ''

beforeAll(async () => {
  await db.delete(users).where(eq(users.email, email))
  app = await buildApp({ logger: false })
})

afterAll(async () => {
  await db.delete(users).where(eq(users.email, email))
  await app.close()
  await pool.end()
})

describe('taste atlas API', () => {
  it('registers a taste explorer', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: { email, password: 'delicious123', displayName: '味觉测试员' },
    })
    expect(response.statusCode).toBe(201)
    const setCookie = response.headers['set-cookie']!
    cookie = (Array.isArray(setCookie) ? setCookie[0]! : setCookie).split(';')[0]!
    userId = response.json().user.id
  })

  it('creates a public taste mark by default', async () => {
    const response = await app.inject({
      method: 'POST',
      url: `/api/taste-marks/place/${placeId}`,
      headers: { cookie },
      payload: {
        feeling: 'worth_trip',
        tasteTags: ['锅气', '鲜'],
        memory: '为了这一口拌川，值得从城西过来。',
      },
    })

    expect(response.statusCode).toBe(201)
    expect(response.json().mark.visibility).toBe('public')
    expect(response.json().mark.tasteTags).toEqual(['锅气', '鲜'])
    markId = response.json().mark.id
  })

  it('uploads a taste mark photo into the moderation queue', async () => {
    const boundary = '----taste-photo-test'
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Z5ZkAAAAASUVORK5CYII=', 'base64')
    const body = Buffer.concat([
      Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="taste.png"\r\nContent-Type: image/png\r\n\r\n`),
      png,
      Buffer.from(`\r\n--${boundary}--\r\n`),
    ])
    const response = await app.inject({
      method: 'POST',
      url: `/api/taste-marks/${markId}/photo`,
      headers: {
        cookie,
        'content-type': `multipart/form-data; boundary=${boundary}`,
        'content-length': String(body.length),
      },
      payload: body,
    })
    expect(response.statusCode).toBe(201)
    expect(response.json().mark.photoStatus).toBe('pending')
  })

  it('shows the public mark on place details and foodie discovery', async () => {
    const detail = await app.inject({ method: 'GET', url: `/api/places/${placeId}` })
    expect(detail.statusCode).toBe(200)
    expect(detail.json().place.publicTasteMarks.some((mark: { id: string }) => mark.id === markId)).toBe(true)

    const foodies = await app.inject({ method: 'GET', url: '/api/foodies' })
    expect(foodies.statusCode).toBe(200)
    const mine = foodies.json().foodies.find((foodie: { id: string }) => foodie.id === userId)
    expect(mine).toBeTruthy()
    expect(mine.topTags.some((tag: { tag: string }) => tag.tag === '锅气')).toBe(true)
  })

  it('can change a mark to private', async () => {
    const response = await app.inject({
      method: 'POST',
      url: `/api/taste-marks/place/${placeId}`,
      headers: { cookie },
      payload: {
        feeling: 'inner_circle',
        tasteTags: ['锅气'],
        memory: '这家只带熟人去。',
        visibility: 'private',
      },
    })
    expect(response.statusCode).toBe(200)
    expect(response.json().mark.id).toBe(markId)
    expect(response.json().mark.visibility).toBe('private')

    const anonymousDetail = await app.inject({ method: 'GET', url: `/api/places/${placeId}` })
    expect(anonymousDetail.json().place.publicTasteMarks.some((mark: { id: string }) => mark.id === markId)).toBe(false)

    const ownerDetail = await app.inject({
      method: 'GET',
      url: `/api/places/${placeId}`,
      headers: { cookie },
    })
    expect(ownerDetail.json().place.myTasteMark.visibility).toBe('private')

    const foodies = await app.inject({ method: 'GET', url: '/api/foodies' })
    expect(foodies.json().foodies.some((foodie: { id: string }) => foodie.id === userId)).toBe(false)
  })

  it('returns a public foodie taste map', async () => {
    const response = await app.inject({ method: 'GET', url: `/api/foodies/${userId}` })
    expect(response.statusCode).toBe(200)
    expect(response.json().foodie.displayName).toBe('味觉测试员')
    expect(response.json().foodie.publicMarks).toEqual([])
  })
})

