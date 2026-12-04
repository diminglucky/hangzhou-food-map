import type {
  AdminQueue,
  Contributions,
  PlaceCategory,
  PlaceDetail,
  PlaceSummary,
  FoodieProfile,
  FoodieSummary,
  MyTasteMap,
  PoiResult,
  PublicUser,
  TasteFeeling,
  TasteMarkVisibility,
} from '../types'

export const API_URL = import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? 'http://localhost:3101' : '')

export class ApiError extends Error {
  statusCode: number
  code?: string
  details?: unknown

  constructor(message: string, statusCode: number, code?: string, details?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.statusCode = statusCode
    this.code = code
    this.details = details
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers)
  if (options.body && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json')
  }
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
    credentials: 'include',
  })
  if (!response.ok) {
    let message = '请求失败，请稍后重试'
    let code: string | undefined
    let details: unknown
    try {
      const payload = (await response.json()) as {
        error?: { message?: string; code?: string; details?: unknown }
      }
      message = payload.error?.message ?? message
      code = payload.error?.code
      details = payload.error?.details
    } catch {
      // Keep the generic message for non-JSON failures.
    }
    throw new ApiError(message, response.status, code, details)
  }
  if (response.status === 204) return undefined as T
  return (await response.json()) as T
}

export function assetUrl(url: string | null | undefined): string {
  if (!url) return ''
  if (/^(https?:|data:|blob:)/.test(url)) return url
  return `${API_URL}${url}`
}

export function getMe() {
  return request<{ user: PublicUser | null }>('/api/auth/me')
}

export function login(input: { email: string; password: string }) {
  return request<{ user: PublicUser }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function register(input: { email: string; password: string; displayName: string }) {
  return request<{ user: PublicUser }>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function logout() {
  return request<void>('/api/auth/logout', { method: 'POST' })
}

export function getPlaces(params: { category?: PlaceCategory; q?: string } = {}) {
  const search = new URLSearchParams()
  if (params.category) search.set('category', params.category)
  if (params.q) search.set('q', params.q)
  const suffix = search.size ? `?${search.toString()}` : ''
  return request<{ places: PlaceSummary[] }>(`/api/places${suffix}`)
}

export function getPlace(id: string) {
  return request<{ place: PlaceDetail }>(`/api/places/${id}`)
}

export function searchPois(q: string) {
  return request<{ configured: boolean; results: PoiResult[] }>(
    `/api/poi/search?q=${encodeURIComponent(q)}`,
  )
}

export function createPlace(input: {
  name: string
  category: PlaceCategory
  address: string
  description: string
  longitude: number
  latitude: number
  source: 'manual' | 'amap'
  amapPoiId?: string
}) {
  return request<{ place: { id: string; status: string; name: string } }>('/api/places', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function submitReview(
  placeId: string,
  input: { rating: number; content: string; avgPrice?: number; recommendedDishes: string[] },
) {
  return request<{
    review: { id: string; status: string }
    moderation: { reason: string; riskLevel: string }
  }>(`/api/places/${placeId}/reviews`, {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function submitComment(placeId: string, input: { content: string; parentId?: string }) {
  return request<{
    comment: { id: string; status: string }
    moderation: { reason: string; riskLevel: string }
  }>(`/api/places/${placeId}/comments`, {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function addFavorite(placeId: string) {
  return request<{ ok: true }>('/api/favorites', {
    method: 'POST',
    body: JSON.stringify({ placeId }),
  })
}

export function removeFavorite(placeId: string) {
  return request<void>(`/api/favorites/${placeId}`, { method: 'DELETE' })
}

export function getFavorites() {
  return request<{ places: PlaceSummary[] }>('/api/favorites')
}

export function uploadLocalImage(reviewId: string, file: File) {
  const formData = new FormData()
  formData.append('file', file)
  return request<{ image: { id: string; status: string }; publicUrl: string }>(
    `/api/uploads/local?reviewId=${encodeURIComponent(reviewId)}`,
    { method: 'POST', body: formData },
  )
}

export function getContributions() {
  return request<Contributions>('/api/me/contributions')
}

export function getAdminQueue() {
  return request<AdminQueue>('/api/admin/queue')
}

export function moderateTarget(
  targetType: 'place' | 'review' | 'comment' | 'image' | 'taste_mark' | 'taste_mark_photo',
  id: string,
  input: { action: 'approve' | 'reject' | 'hide'; reason: string; warnUser?: boolean },
) {
  return request<{ status: string }>(`/api/admin/${targetType}/${id}/action`, {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function submitAppeal(input: {
  targetType: 'place' | 'review' | 'comment'
  targetId: string
  reason: string
}) {
  return request<{ appeal: { id: string; status: string } }>('/api/appeals', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function resolveAppeal(id: string, status: 'approved' | 'rejected') {
  return request<{ appeal: unknown }>(`/api/admin/appeals/${id}`, {
    method: 'POST',
    body: JSON.stringify({ status }),
  })
}

export function resolveReport(id: string, status: 'resolved' | 'dismissed') {
  return request<{ report: unknown }>(`/api/admin/reports/${id}`, {
    method: 'POST',
    body: JSON.stringify({ status }),
  })
}

export function reportContent(input: {
  targetType: 'place' | 'review' | 'comment'
  targetId: string
  reason: 'spam' | 'harassment' | 'false-info' | 'illegal' | 'other'
  details?: string
}) {
  return request<{ report: unknown }>('/api/reports', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}



export function saveTasteMark(
  placeId: string,
  input: {
    feeling: TasteFeeling
    tasteTags: string[]
    memory: string
    visibility: TasteMarkVisibility
  },
) {
  return request<{
    mark: { id: string; status: string; visibility: TasteMarkVisibility; photoUrl: string | null }
    moderation: { reason: string; riskLevel: string }
    warningCount: number
  }>(`/api/taste-marks/place/${placeId}`, {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function getUploadConfig() {
  return request<{ mode: 'local' | 's3' }>('/api/uploads/config')
}

export async function uploadTasteMarkPhoto(markId: string, file: File) {
  const config = await getUploadConfig()
  if (config.mode === 'local') {
    const formData = new FormData()
    formData.append('file', file)
    return request<{ photoUrl: string | null }>(`/api/taste-marks/${markId}/photo`, {
      method: 'POST',
      body: formData,
    })
  }

  const contentType = file.type
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(contentType)) {
    throw new ApiError('只支持 JPG、PNG 或 WebP 图片', 400)
  }
  const presigned = await request<{ uploadUrl: string; storageKey: string }>(
    `/api/taste-marks/${markId}/photo/presign`,
    {
      method: 'POST',
      body: JSON.stringify({ contentType, size: file.size, fileName: file.name }),
    },
  )
  const upload = await fetch(presigned.uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': contentType },
    body: file,
  })
  if (!upload.ok) throw new ApiError('图片上传失败', upload.status)
  return request<{ photoUrl: string | null }>(`/api/taste-marks/${markId}/photo/complete`, {
    method: 'POST',
    body: JSON.stringify({ storageKey: presigned.storageKey, contentType }),
  })
}

export function deleteTasteMark(markId: string) {
  return request<void>(`/api/taste-marks/${markId}`, { method: 'DELETE' })
}

export function getFoodies() {
  return request<{ foodies: FoodieSummary[] }>('/api/foodies')
}

export function getFoodie(userId: string) {
  return request<{ foodie: FoodieProfile }>(`/api/foodies/${userId}`)
}

export function getMyTasteMap() {
  return request<MyTasteMap>('/api/me/taste-map')
}
