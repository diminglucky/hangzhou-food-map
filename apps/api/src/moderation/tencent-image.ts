import { ims } from 'tencentcloud-sdk-nodejs-ims'
import type { ModerationResult } from '@foodmap/shared'
import { categoryForLabel } from './tencent.js'

type TencentImageResponse = {
  Suggestion?: string
  Label?: string
  SubLabel?: string
  Score?: number
}

export function mapTencentImageModerationResponse(response: TencentImageResponse): ModerationResult {
  const suggestion = response.Suggestion ?? 'Review'
  const score = Math.max(0, Math.min(1, (response.Score ?? 0) / 100))
  if (suggestion === 'Pass') {
    return {
      riskLevel: 'none',
      category: 'safe',
      confidence: score || 0.9,
      reason: '腾讯云图片内容安全未发现明显风险',
      suggestedAction: 'allow',
    }
  }
  const category = categoryForLabel(response.Label)
  if (suggestion === 'Review') {
    return {
      riskLevel: 'medium',
      category,
      confidence: score || 0.7,
      reason: `腾讯云图片内容安全建议人工复核${response.SubLabel ? `：${response.SubLabel}` : ''}`,
      suggestedAction: 'review',
    }
  }
  return {
    riskLevel: 'high',
    category,
    confidence: score || 0.9,
    reason: `腾讯云图片内容安全命中${response.Label ?? '高风险图片'}${response.SubLabel ? `：${response.SubLabel}` : ''}`,
    suggestedAction: 'hide',
  }
}

export type ImageModerator = (content: Buffer) => Promise<ModerationResult>

export function createTencentImageModerator(config: {
  secretId: string
  secretKey: string
  region: string
  bizType: string
}): ImageModerator | null {
  if (!config.secretId || !config.secretKey || !config.bizType) return null
  const Client = ims.v20201229.Client
  const client = new Client({
    credential: { secretId: config.secretId, secretKey: config.secretKey },
    region: config.region || 'ap-guangzhou',
    profile: { httpProfile: { reqMethod: 'POST', reqTimeout: 10 } },
  })

  return async (content: Buffer) => {
    try {
      const response = await client.ImageModeration({
        FileContent: content.toString('base64'),
        BizType: config.bizType,
        Type: 'IMAGE',
      })
      return mapTencentImageModerationResponse(response)
    } catch (error) {
      return {
        riskLevel: 'medium',
        category: 'other',
        confidence: 0,
        reason: error instanceof Error ? `腾讯云图片审核不可用：${error.message}` : '腾讯云图片审核不可用',
        suggestedAction: 'review',
      }
    }
  }
}
