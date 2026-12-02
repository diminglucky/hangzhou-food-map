import { eq, sql } from 'drizzle-orm'
import { db } from '../db/client.js'
import { moderationEvents, penalties, users } from '../db/schema.js'
import type { ContentStatus, ModerationCategory, ModerationResult, ModerationRiskLevel } from '@foodmap/shared'

const riskRank: Record<ModerationRiskLevel, number> = {
  none: 0,
  low: 1,
  medium: 2,
  high: 3,
}

const actionRank: Record<ModerationResult['suggestedAction'], number> = {
  allow: 0,
  review: 1,
  hide: 2,
}

const harassmentPatterns = [
  /傻逼|傻B|脑残|去死|滚出去|废物|狗东西/i,
  /(?:操|草)你(?:妈|全家)/i,
]

const violencePatterns = [
  /杀人|砍死|弄死你|炸死|血腥|肢解/i,
  /炸弹|爆炸物|枪支交易/i,
]

const illegalPatterns = [
  /毒品交易|出售毒品|代开发票|办假证|洗钱|赌博平台/i,
  /色情交易|招嫖|裸聊/i,
]

const privacyPatterns = [
  /(?:\d[ -]?){11,19}/,
  /\b1[3-9]\d{9}\b/,
  /(?:身份证|银行卡|住址)\s*[:：]?\s*\d+/,
]

const spamPatterns = [
  /加(?:我)?微信|加V|vx[:：]?\s*[a-z0-9_-]+/i,
  /(?:扫码|二维码).{0,12}(?:领|送|返现)/i,
  /(?:兼职|刷单|贷款|博彩|稳定收益)/i,
  /(?:电话|手机号)\s*[:：]?\s*1[3-9]\d{9}/,
]

function result(
  riskLevel: ModerationRiskLevel,
  category: ModerationCategory,
  confidence: number,
  reason: string,
  suggestedAction: ModerationResult['suggestedAction'],
): ModerationResult {
  return { riskLevel, category, confidence, reason, suggestedAction }
}

export function evaluateRules(text: string): ModerationResult {
  const normalized = text.replace(/\s+/g, ' ').trim()
  if (!normalized) {
    return result('medium', 'spam', 0.99, '内容为空或只有空白字符', 'review')
  }

  if (harassmentPatterns.some((pattern) => pattern.test(normalized))) {
    return result('high', 'harassment', 0.96, '包含直接人身攻击或侮辱性表达', 'hide')
  }

  if (violencePatterns.some((pattern) => pattern.test(normalized))) {
    return result('high', 'violence', 0.95, '包含暴力威胁或危险物品交易信息', 'hide')
  }

  if (illegalPatterns.some((pattern) => pattern.test(normalized))) {
    return result('high', 'illegal', 0.93, '包含疑似违法交易或违法服务信息', 'hide')
  }

  if (spamPatterns.some((pattern) => pattern.test(normalized))) {
    return result('medium', 'spam', 0.9, '包含联系方式、引流或营销广告特征', 'review')
  }

  if (privacyPatterns.some((pattern) => pattern.test(normalized))) {
    return result('medium', 'privacy', 0.9, '包含疑似手机号、身份证或银行卡等隐私信息', 'review')
  }

  if (/([\u4e00-\u9fff]{2,4})\1{3,}/u.test(normalized)) {
    return result('low', 'spam', 0.76, '包含明显重复或低信息量内容', 'review')
  }

  return result('none', 'safe', 0.99, '规则引擎未发现明显违规特征', 'allow')
}

export function combineModerationResults(results: ModerationResult[]): ModerationResult {
  if (results.length === 0) {
    return result('medium', 'other', 0, '审核未返回结果，转人工复核', 'review')
  }

  return [...results].sort((left, right) => {
    const riskDifference = riskRank[right.riskLevel] - riskRank[left.riskLevel]
    if (riskDifference !== 0) return riskDifference
    const actionDifference = actionRank[right.suggestedAction] - actionRank[left.suggestedAction]
    if (actionDifference !== 0) return actionDifference
    return right.confidence - left.confidence
  })[0]!
}

export function resolveModerationStatus(input: {
  result: ModerationResult
  isNewContributor: boolean
  hasWarnings: boolean
  requireFirstContributionReview: boolean
}): ContentStatus {
  if (input.result.riskLevel === 'high' || input.result.suggestedAction === 'hide') {
    return 'rejected'
  }
  if (
    input.result.riskLevel === 'medium' ||
    input.result.suggestedAction === 'review' ||
    input.hasWarnings ||
    (input.requireFirstContributionReview && input.isNewContributor)
  ) {
    return 'pending'
  }
  return 'published'
}



export type UserTextModeration = {
  result: ModerationResult
  engine: 'rule' | 'ai' | 'cloud'
}

export async function moderateUserText(
  text: string,
  aiModerator?: (value: string) => Promise<ModerationResult>,
  cloudModerator?: (value: string) => Promise<ModerationResult>,
): Promise<UserTextModeration> {
  const ruleResult = evaluateRules(text)
  if (ruleResult.riskLevel === 'high') {
    return { result: ruleResult, engine: 'rule' }
  }

  const [aiResult, cloudResult] = await Promise.all([
    aiModerator ? aiModerator(text) : Promise.resolve(null),
    cloudModerator ? cloudModerator(text) : Promise.resolve(null),
  ])
  const results = [ruleResult, aiResult, cloudResult].filter(
    (item): item is ModerationResult => item !== null,
  )
  const result = combineModerationResults(results)
  const engine: UserTextModeration['engine'] =
    result === ruleResult ? 'rule' : cloudResult && result.category === cloudResult.category ? 'cloud' : 'ai'
  return { result, engine }
}

export async function recordModerationOutcome(input: {
  targetType: 'place' | 'review' | 'comment' | 'taste_mark'
  targetId: string
  result: ModerationResult
  engine: 'rule' | 'ai' | 'cloud' | 'manual' | 'system'
  action: string
  userId?: string
}): Promise<number> {
  await db.insert(moderationEvents).values({
    targetType: input.targetType,
    targetId: input.targetId,
    source: input.engine,
    riskLevel: input.result.riskLevel,
    category: input.result.category,
    confidence: input.result.confidence,
    reason: input.result.reason,
    action: input.action,
  })

  if (!input.userId || input.result.riskLevel !== 'high') return 0

  const [updated] = await db
    .update(users)
    .set({ warningCount: sql`${users.warningCount} + 1`, updatedAt: new Date() })
    .where(eq(users.id, input.userId))
    .returning({ warningCount: users.warningCount })

  await db.insert(penalties).values({
    userId: input.userId,
    type: 'warning',
    reason: input.result.reason,
  })
  return updated?.warningCount ?? 1
}
