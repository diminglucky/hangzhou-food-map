import { tms } from 'tencentcloud-sdk-nodejs-tms'
import type { ModerationCategory, ModerationResult } from '@foodmap/shared'

type TencentResponse = {
  Suggestion?: string
  Label?: string
  SubLabel?: string
  Score?: number
  Keywords?: string[]
}

export function categoryForLabel(label: string | undefined): ModerationCategory {
  switch (label) {
    case 'Porn':
    case 'Sexy':
      return 'sexual'
    case 'Abuse':
      return 'harassment'
    case 'Ad':
      return 'spam'
    case 'Polity':
      return 'political'
    case 'Illegal':
    case 'Terror':
      return 'illegal'
    case 'Normal':
      return 'safe'
    default:
      return 'other'
  }
}

export function mapTencentModerationResponse(response: TencentResponse): ModerationResult {
  const suggestion = response.Suggestion ?? 'Review'
  const score = Math.max(0, Math.min(1, (response.Score ?? 0) / 100))
  if (suggestion === 'Pass') {
    return { riskLevel: 'none', category: 'safe', confidence: score || 0.9, reason: '腾讯云内容安全未发现明显风险', suggestedAction: 'allow' }
  }
  const category = categoryForLabel(response.Label)
  if (suggestion === 'Review') {
    return { riskLevel: 'medium', category, confidence: score || 0.7, reason: `腾讯云内容安全建议人工复核${response.SubLabel ? `：${response.SubLabel}` : ''}`, suggestedAction: 'review' }
  }
  return {
    riskLevel: 'high',
    category,
    confidence: score || 0.9,
    reason: `腾讯云内容安全命中${response.Label ?? '高风险内容'}${response.SubLabel ? `：${response.SubLabel}` : ''}`,
    suggestedAction: 'hide',
  }
}

export type CloudModerator = (text: string) => Promise<ModerationResult>

export function createTencentModerator(config: {
  secretId: string
  secretKey: string
  region: string
  bizType: string
}): CloudModerator | null {
  if (!config.secretId || !config.secretKey || !config.bizType) return null
  const Client = tms.v20201229.Client
  const client = new Client({
    credential: { secretId: config.secretId, secretKey: config.secretKey },
    region: config.region || 'ap-guangzhou',
    profile: { httpProfile: { reqMethod: 'POST', reqTimeout: 8 } },
  })

  return async (text: string) => {
    try {
      const response = await client.TextModeration({
        Content: Buffer.from(text, 'utf8').toString('base64'),
        BizType: config.bizType,
        SourceLanguage: 'zh',
        Type: 'TEXT',
      })
      return mapTencentModerationResponse(response)
    } catch (error) {
      return {
        riskLevel: 'medium',
        category: 'other',
        confidence: 0,
        reason: error instanceof Error ? `腾讯云内容安全不可用：${error.message}` : '腾讯云内容安全不可用',
        suggestedAction: 'review',
      }
    }
  }
}
