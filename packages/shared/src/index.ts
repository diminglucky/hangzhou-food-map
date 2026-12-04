import { z } from 'zod'

export const placeCategories = ['restaurant', 'snack', 'cafe', 'dessert'] as const
export const placeCategorySchema = z.enum(placeCategories)
export type PlaceCategory = z.infer<typeof placeCategorySchema>

export const placeCategoryLabels: Record<PlaceCategory, string> = {
  restaurant: '杭帮菜',
  snack: '小吃',
  cafe: '咖啡',
  dessert: '甜品',
}

export const contentStatuses = ['pending', 'published', 'hidden', 'rejected', 'deleted'] as const
export const contentStatusSchema = z.enum(contentStatuses)
export type ContentStatus = z.infer<typeof contentStatusSchema>

export const userRoles = ['user', 'moderator', 'admin'] as const
export const userRoleSchema = z.enum(userRoles)
export type UserRole = z.infer<typeof userRoleSchema>

export const userStatuses = ['active', 'restricted', 'banned'] as const
export const userStatusSchema = z.enum(userStatuses)
export type UserStatus = z.infer<typeof userStatusSchema>

export const placeSources = ['seed', 'amap', 'manual'] as const
export const placeSourceSchema = z.enum(placeSources)
export type PlaceSource = z.infer<typeof placeSourceSchema>

const emailSchema = z.string().trim().toLowerCase().email('请输入有效邮箱').max(254)
const passwordSchema = z.string().min(8, '密码至少 8 位').max(128, '密码不能超过 128 位')
const displayNameSchema = z.string().trim().min(2, '昵称至少 2 个字').max(24, '昵称不能超过 24 个字')

export const registerInputSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  displayName: displayNameSchema,
})
export type RegisterInput = z.infer<typeof registerInputSchema>

export const loginInputSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, '请输入密码').max(128),
})
export type LoginInput = z.infer<typeof loginInputSchema>

export const placeQuerySchema = z
  .object({
    minLng: z.coerce.number().min(-180).max(180).optional(),
    minLat: z.coerce.number().min(-90).max(90).optional(),
    maxLng: z.coerce.number().min(-180).max(180).optional(),
    maxLat: z.coerce.number().min(-90).max(90).optional(),
    category: placeCategorySchema.optional(),
    q: z.string().trim().max(80).optional(),
    limit: z.coerce.number().int().min(1).max(100).default(60),
  })
  .superRefine((value, ctx) => {
    const hasAnyBound = [value.minLng, value.minLat, value.maxLng, value.maxLat].some(
      (item) => item !== undefined,
    )
    if (!hasAnyBound) return

    const allBounds = [value.minLng, value.minLat, value.maxLng, value.maxLat].every(
      (item) => item !== undefined,
    )
    if (!allBounds) {
      ctx.addIssue({ code: 'custom', message: '地图边界必须同时提供四个坐标' })
      return
    }
    if (value.minLng! >= value.maxLng! || value.minLat! >= value.maxLat!) {
      ctx.addIssue({ code: 'custom', message: '地图边界顺序不正确' })
    }
  })
export type PlaceQuery = z.infer<typeof placeQuerySchema>

export const createPlaceInputSchema = z.object({
  name: z.string().trim().min(1, '请输入店名').max(80),
  category: placeCategorySchema,
  address: z.string().trim().min(1, '请输入地址').max(160),
  description: z.string().trim().max(500).default(''),
  longitude: z.number().min(-180).max(180),
  latitude: z.number().min(-90).max(90),
  source: placeSourceSchema.default('manual'),
  amapPoiId: z.string().trim().max(80).optional(),
})
export type CreatePlaceInput = z.infer<typeof createPlaceInputSchema>

const recommendedDishesSchema = z
  .array(z.string().trim().min(1).max(24))
  .max(8, '最多推荐 8 道菜')
  .transform((items) => [...new Set(items)])
  .default([])

export const reviewInputSchema = z.object({
  rating: z.number().int().min(1).max(5),
  content: z.string().trim().min(5, '评价至少 5 个字').max(1000, '评价不能超过 1000 字'),
  avgPrice: z.number().min(0).max(10000).optional(),
  recommendedDishes: recommendedDishesSchema,
})
export type ReviewInput = z.infer<typeof reviewInputSchema>

export const commentInputSchema = z.object({
  content: z.string().trim().min(1, '请输入评论').max(500, '评论不能超过 500 字'),
  parentId: z.string().uuid().optional(),
})
export type CommentInput = z.infer<typeof commentInputSchema>

export const favoriteInputSchema = z.object({
  placeId: z.string().uuid(),
})

export const presignUploadInputSchema = z.object({
  reviewId: z.string().uuid(),
  contentType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
  size: z.number().int().min(1).max(8 * 1024 * 1024),
  fileName: z.string().trim().min(1).max(160),
})
export type PresignUploadInput = z.infer<typeof presignUploadInputSchema>

export const moderationCategories = [
  'safe',
  'spam',
  'harassment',
  'sexual',
  'violence',
  'illegal',
  'privacy',
  'political',
  'other',
] as const
export const moderationCategorySchema = z.enum(moderationCategories)
export type ModerationCategory = z.infer<typeof moderationCategorySchema>

export const moderationRiskLevels = ['none', 'low', 'medium', 'high'] as const
export const moderationRiskLevelSchema = z.enum(moderationRiskLevels)
export type ModerationRiskLevel = z.infer<typeof moderationRiskLevelSchema>

export const moderationResultSchema = z.object({
  riskLevel: moderationRiskLevelSchema,
  category: moderationCategorySchema,
  confidence: z.number().min(0).max(1),
  reason: z.string().trim().min(1).max(500),
  suggestedAction: z.enum(['allow', 'review', 'hide']),
})
export type ModerationResult = z.infer<typeof moderationResultSchema>

export const poiResultSchema = z.object({
  id: z.string(),
  name: z.string(),
  address: z.string(),
  longitude: z.number(),
  latitude: z.number(),
  category: z.string().optional(),
})
export type PoiResult = z.infer<typeof poiResultSchema>

export const adminModerationActionSchema = z.object({
  action: z.enum(['approve', 'reject', 'hide']),
  reason: z.string().trim().min(1).max(500),
  warnUser: z.boolean().default(true),
})
export type AdminModerationAction = z.infer<typeof adminModerationActionSchema>

export const reportInputSchema = z.object({
  targetType: z.enum(['place', 'review', 'comment', 'taste_mark']),
  targetId: z.string().uuid(),
  reason: z.enum(['spam', 'harassment', 'false-info', 'illegal', 'other']),
  details: z.string().trim().max(500).default(''),
})
export type ReportInput = z.infer<typeof reportInputSchema>



export const appealInputSchema = z.object({
  targetType: z.enum(['place', 'review', 'comment']),
  targetId: z.string().uuid(),
  reason: z.string().trim().min(10, '申诉理由至少 10 个字').max(1000),
})
export type AppealInput = z.infer<typeof appealInputSchema>

export const tasteFeelings = [
  'want_to_try',
  'worth_trip',
  'revisit',
  'inner_circle',
  'not_for_me',
] as const
export const tasteFeelingSchema = z.enum(tasteFeelings)
export type TasteFeeling = z.infer<typeof tasteFeelingSchema>

export const tasteMarkVisibilities = ['public', 'private'] as const
export const tasteMarkVisibilitySchema = z.enum(tasteMarkVisibilities)
export type TasteMarkVisibility = z.infer<typeof tasteMarkVisibilitySchema>

export const tasteTagPalette = [
  '锅气',
  '鲜',
  '糯',
  '酥',
  '偏甜',
  '清淡',
  '烟火气',
  '辣',
  '香',
  '有创意',
] as const

export const tasteMarkInputSchema = z.object({
  feeling: tasteFeelingSchema,
  tasteTags: z
    .array(z.string().trim().min(1).max(12))
    .min(1, '至少选择一个味觉标签')
    .max(3, '最多选择三个味觉标签')
    .transform((items) => [...new Set(items)]),
  memory: z.string().trim().max(280, '味觉记忆不能超过 280 字').default(''),
  visibility: tasteMarkVisibilitySchema.default('public'),
})
export type TasteMarkInput = z.infer<typeof tasteMarkInputSchema>

export const tasteMarkPhotoPresignSchema = z.object({
  contentType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
  size: z.number().int().min(1).max(8 * 1024 * 1024),
  fileName: z.string().trim().min(1).max(160),
})
export type TasteMarkPhotoPresignInput = z.infer<typeof tasteMarkPhotoPresignSchema>
