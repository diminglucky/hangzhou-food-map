import { describe, expect, it } from 'vitest'
import {
  commentInputSchema,
  createPlaceInputSchema,
  loginInputSchema,
  placeQuerySchema,
  registerInputSchema,
  reviewInputSchema,
  tasteMarkInputSchema,
} from './index'

describe('registerInputSchema', () => {
  it('normalizes email and trims display name', () => {
    const value = registerInputSchema.parse({
      email: '  FOODIE@Example.COM ',
      password: 'delicious123',
      displayName: '  小杭  ',
    })

    expect(value.email).toBe('foodie@example.com')
    expect(value.displayName).toBe('小杭')
  })

  it('rejects short passwords and invalid emails', () => {
    expect(() => registerInputSchema.parse({
      email: 'not-an-email',
      password: '123',
      displayName: '小杭',
    })).toThrow()
  })
})

describe('loginInputSchema', () => {
  it('accepts a valid email and password', () => {
    expect(loginInputSchema.parse({
      email: 'FOODIE@example.com',
      password: 'delicious123',
    }).email).toBe('foodie@example.com')
  })
})

describe('placeQuerySchema', () => {
  it('defaults limit and accepts a Hangzhou bbox', () => {
    const value = placeQuerySchema.parse({
      minLng: '120.0',
      minLat: '30.1',
      maxLng: '120.3',
      maxLat: '30.4',
      category: 'snack',
    })

    expect(value.limit).toBe(60)
    expect(value.minLng).toBe(120)
  })

  it('rejects inverted bounds', () => {
    expect(() => placeQuerySchema.parse({
      minLng: 121,
      minLat: 30,
      maxLng: 120,
      maxLat: 31,
    })).toThrow()
  })
})

describe('createPlaceInputSchema', () => {
  it('requires a valid coordinate and category', () => {
    const value = createPlaceInputSchema.parse({
      name: '方老大面',
      category: 'snack',
      address: '上城区望江路',
      description: '杭州老牌面馆',
      longitude: 120.17,
      latitude: 30.24,
      source: 'manual',
    })

    expect(value.category).toBe('snack')
    expect(value.longitude).toBe(120.17)
  })
})

describe('review and comment schemas', () => {
  it('accepts a structured review', () => {
    const value = reviewInputSchema.parse({
      rating: 5,
      content: '片儿川很鲜，面条偏硬。',
      avgPrice: 32,
      recommendedDishes: ['片儿川', '拌川'],
    })

    expect(value.recommendedDishes).toHaveLength(2)
  })

  it('rejects empty comments', () => {
    expect(() => commentInputSchema.parse({ content: '   ' })).toThrow()
  })
})

describe('tasteMarkInputSchema', () => {
  it('creates a public taste mark by default', () => {
    const value = tasteMarkInputSchema.parse({
      feeling: 'worth_trip',
      tasteTags: ['锅气', '鲜'],
      memory: '为了这一口拌川，值得从城西过来。',
    })

    expect(value.visibility).toBe('public')
    expect(value.tasteTags).toHaveLength(2)
  })

  it('rejects more than three taste tags', () => {
    expect(() => tasteMarkInputSchema.parse({
      feeling: 'revisit',
      tasteTags: ['锅气', '鲜', '糯', '酥'],
      memory: '',
    })).toThrow()
  })

  it('accepts a private mark', () => {
    const value = tasteMarkInputSchema.parse({
      feeling: 'inner_circle',
      tasteTags: ['烟火气'],
      memory: '只带熟人去。',
      visibility: 'private',
    })
    expect(value.visibility).toBe('private')
  })
})
