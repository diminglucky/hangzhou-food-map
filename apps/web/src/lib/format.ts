import type { PlaceCategory, TasteFeeling } from '@foodmap/shared'

export const categoryLabels: Record<PlaceCategory, string> = {
  restaurant: '杭帮菜',
  snack: '小吃',
  cafe: '咖啡茶饮',
  dessert: '甜品烘焙',
}

export const categoryShortLabels: Record<PlaceCategory, string> = {
  restaurant: '餐',
  snack: '小',
  cafe: '咖',
  dessert: '甜',
}

export function formatDate(value: string) {
  return new Intl.DateTimeFormat('zh-CN', { month: 'short', day: 'numeric' }).format(new Date(value))
}

export function formatPrice(value: number | null | undefined) {
  return value ? `¥${value}/人` : '价格待补充'
}

export function initials(name: string) {
  return name.slice(0, 1).toUpperCase()
}

export function ratingText(rating: number) {
  return rating > 0 ? rating.toFixed(1) : '暂无'
}

export const moderationLabels: Record<string, string> = {
  pending: '审核中',
  published: '已公开',
  rejected: '已驳回',
  hidden: '已隐藏',
  deleted: '已删除',
  open: '待处理',
  resolved: '已处理',
  dismissed: '已忽略',
  approved: '已通过',
}


export const tasteFeelingLabels: Record<TasteFeeling, string> = {
  want_to_try: '想尝',
  worth_trip: '值得专程',
  revisit: '会再吃',
  inner_circle: '只带熟人',
  not_for_me: '不合口味',
}

export const tasteFeelingShortLabels: Record<TasteFeeling, string> = {
  want_to_try: '想',
  worth_trip: '专',
  revisit: '再',
  inner_circle: '藏',
  not_for_me: '避',
}
