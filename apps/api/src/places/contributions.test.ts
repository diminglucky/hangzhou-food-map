import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { eq } from 'drizzle-orm'
import { buildApp } from '../app.js'
import { db, pool } from '../db/client.js'
import { comments, favorites, reviews, users } from '../db/schema.js'

const email = `contribution-test-${Date.now()}@example.com`
let app: Awaited<ReturnType<typeof buildApp>>
let cookie = ''
let userId = ''
const placeId = '20000000-0000-4000-8000-000000000001'
let reviewId = ''
let rejectedCommentId = ''

beforeAll(async () => {
  await db.delete(users).where(eq(users.email, email))
  app = await buildApp({ logger: false })
})

afterAll(async () => {
  if (userId) {
    await db.delete(reviews).where(eq(reviews.userId, userId))
    await db.delete(comments).where(eq(comments.userId, userId))
    await db.delete(favorites).where(eq(favorites.userId, userId))
  }
  await db.delete(users).where(eq(users.email, email))
  await app.close()
  await pool.end()
})

describe('contributions API', () => {
  it('registers a contributor', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: { email, password: 'delicious123', displayName: '贡献测试员' },
    })
    expect(response.statusCode).toBe(201)
    const setCookie = response.headers['set-cookie']!
    cookie = (Array.isArray(setCookie) ? setCookie[0]! : setCookie).split(';')[0]!
    userId = response.json().user.id
  })

  it('creates the first review in pending state', async () => {
    const response = await app.inject({
      method: 'POST',
      url: `/api/places/${placeId}/reviews`,
      headers: { cookie },
      payload: {
        rating: 5,
        content: '龙井虾仁很清爽，西湖边散步后过来吃很合适。',
        avgPrice: 150,
        recommendedDishes: ['龙井虾仁'],
      },
    })
    expect(response.statusCode).toBe(202)
    expect(response.json().review.status).toBe('pending')
    reviewId = response.json().review.id
  })

  it('updates the same user review instead of creating a duplicate', async () => {
    const response = await app.inject({
      method: 'POST',
      url: `/api/places/${placeId}/reviews`,
      headers: { cookie },
      payload: {
        rating: 4,
        content: '第二次来吃，整体还是不错，饭点比较拥挤。',
        avgPrice: 160,
        recommendedDishes: ['东坡肉'],
      },
    })
    expect(response.statusCode).toBe(202)
    expect(response.json().review.id).toBe(reviewId)
  })

  it('publishes safe comments', async () => {
    const response = await app.inject({
      method: 'POST',
      url: `/api/places/${placeId}/comments`,
      headers: { cookie },
      payload: { content: '建议避开十二点，排队会短一些。' },
    })
    expect(response.statusCode).toBe(201)
    expect(response.json().comment.status).toBe('published')
  })

  it('rejects a direct personal attack and records a warning', async () => {
    const response = await app.inject({
      method: 'POST',
      url: `/api/places/${placeId}/comments`,
      headers: { cookie },
      payload: { content: '你就是个傻逼，滚出去' },
    })
    expect(response.statusCode).toBe(202)
    expect(response.json().comment.status).toBe('rejected')
    rejectedCommentId = response.json().comment.id
    const [user] = await db.select().from(users).where(eq(users.id, userId))
    expect(user?.warningCount).toBe(1)
  })

  it('allows a user to appeal a rejected contribution', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/appeals',
      headers: { cookie },
      payload: {
        targetType: 'comment',
        targetId: rejectedCommentId,
        reason: '这是一次语境误判，我希望管理员重新查看这条评论。',
      },
    })
    expect(response.statusCode).toBe(201)
    expect(response.json().appeal.status).toBe('pending')
  })
  it('adds and lists a favorite', async () => {
    const create = await app.inject({
      method: 'POST',
      url: '/api/favorites',
      headers: { cookie },
      payload: { placeId },
    })
    expect(create.statusCode).toBe(201)

    const list = await app.inject({
      method: 'GET',
      url: '/api/favorites',
      headers: { cookie },
    })
    expect(list.statusCode).toBe(200)
    expect(list.json().places.some((place: { id: string }) => place.id === placeId)).toBe(true)
  })

  it('returns local upload configuration when S3 is not configured', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/uploads/config' })
    expect(response.statusCode).toBe(200)
    expect(response.json().mode).toBe('local')
  })

  it('returns a safe unconfigured POI search response without an AMap key', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/poi/search?q=%E7%89%87%E5%84%BF%E5%B7%9D',
    })
    expect(response.statusCode).toBe(200)
    expect(response.json().configured).toBe(false)
  })

  it('returns the signed-in user contributions and moderation status', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/me/contributions',
      headers: { cookie },
    })
    expect(response.statusCode).toBe(200)
    expect(response.json().reviews.some((review: { id: string }) => review.id === reviewId)).toBe(true)
  })
})


