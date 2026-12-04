import { describe, expect, it } from 'vitest'
import { combineModerationResults, evaluateRules, resolveModerationStatus } from './service.js'
import { mapTencentModerationResponse } from './tencent.js'
import { mapTencentImageModerationResponse } from './tencent-image.js'

describe('evaluateRules', () => {
  it('allows normal food comments', () => {
    const result = evaluateRules('片儿川很鲜，面条也很有嚼劲。')
    expect(result.riskLevel).toBe('none')
    expect(result.suggestedAction).toBe('allow')
  })

  it('flags obvious contact spam for review', () => {
    const result = evaluateRules('加微信 abc123 领取霸王餐，电话 13800138000')
    expect(result.category).toBe('spam')
    expect(result.riskLevel).toBe('medium')
    expect(result.suggestedAction).toBe('review')
  })

  it('hides direct personal attacks', () => {
    const result = evaluateRules('你就是个傻逼，滚出去')
    expect(result.category).toBe('harassment')
    expect(result.riskLevel).toBe('high')
    expect(result.suggestedAction).toBe('hide')
  })

  it('flags repeated low-value content', () => {
    const result = evaluateRules('好吃好吃好吃好吃好吃好吃好吃好吃')
    expect(result.category).toBe('spam')
    expect(result.riskLevel).toBe('low')
  })
})

describe('combineModerationResults', () => {
  it('keeps the most severe finding', () => {
    const result = combineModerationResults([
      { riskLevel: 'low', category: 'spam', confidence: 0.7, reason: 'a', suggestedAction: 'review' },
      { riskLevel: 'high', category: 'violence', confidence: 0.9, reason: 'b', suggestedAction: 'hide' },
    ])
    expect(result.riskLevel).toBe('high')
    expect(result.category).toBe('violence')
  })
})

describe('resolveModerationStatus', () => {
  it('publishes safe comments', () => {
    expect(resolveModerationStatus({
      result: { riskLevel: 'none', category: 'safe', confidence: 0.99, reason: 'safe', suggestedAction: 'allow' },
      isNewContributor: false,
      hasWarnings: false,
      requireFirstContributionReview: false,
    })).toBe('published')
  })

  it('holds the first review for human review even when safe', () => {
    expect(resolveModerationStatus({
      result: { riskLevel: 'none', category: 'safe', confidence: 0.99, reason: 'safe', suggestedAction: 'allow' },
      isNewContributor: true,
      hasWarnings: false,
      requireFirstContributionReview: true,
    })).toBe('pending')
  })
})

describe('mapTencentModerationResponse', () => {
  it('maps a block decision to high risk', () => {
    const result = mapTencentModerationResponse({
      Suggestion: 'Block',
      Label: 'Polity',
      Score: 95,
      SubLabel: 'IllegalPolitical',
    })
    expect(result.riskLevel).toBe('high')
    expect(result.category).toBe('political')
    expect(result.suggestedAction).toBe('hide')
  })

  it('maps a pass decision to safe', () => {
    const result = mapTencentModerationResponse({ Suggestion: 'Pass', Score: 99 })
    expect(result.riskLevel).toBe('none')
    expect(result.suggestedAction).toBe('allow')
  })
})

describe('mapTencentImageModerationResponse', () => {
  it('maps a blocked porn image to high risk', () => {
    const result = mapTencentImageModerationResponse({
      Suggestion: 'Block',
      Label: 'Porn',
      Score: 98,
      SubLabel: 'SexBehavior',
    })
    expect(result.riskLevel).toBe('high')
    expect(result.category).toBe('sexual')
    expect(result.suggestedAction).toBe('hide')
  })

  it('maps a passed image to safe', () => {
    const result = mapTencentImageModerationResponse({ Suggestion: 'Pass', Label: 'Normal', Score: 99 })
    expect(result.riskLevel).toBe('none')
    expect(result.suggestedAction).toBe('allow')
  })
})
