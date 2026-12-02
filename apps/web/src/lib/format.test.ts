import { describe, expect, it } from 'vitest'
import { categoryLabels, formatPrice, moderationLabels, ratingText } from './format'

describe('frontend formatting helpers', () => {
  it('exposes all Hangzhou food categories', () => {
    expect(Object.values(categoryLabels)).toEqual(['杭帮菜', '小吃', '咖啡茶饮', '甜品烘焙'])
  })

  it('formats missing ratings and prices safely', () => {
    expect(ratingText(0)).toBe('暂无')
    expect(formatPrice(null)).toBe('价格待补充')
  })

  it('labels moderation and report states in Chinese', () => {
    expect(moderationLabels.pending).toBe('审核中')
    expect(moderationLabels.open).toBe('待处理')
  })
})
