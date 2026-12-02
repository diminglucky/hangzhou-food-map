import type { PoiResult } from '@foodmap/shared'
import { poiResultSchema } from '@foodmap/shared'
import { env } from '../config.js'
import { AppError } from '../http/errors.js'

type CacheEntry = { expiresAt: number; results: PoiResult[] }
const cache = new Map<string, CacheEntry>()

type AmapPoi = {
  id?: string
  name?: string
  address?: string | string[]
  location?: string
  type?: string
}

function inferCategory(type: string): string {
  if (/咖啡|饮品|甜品|糕饼|蛋糕/.test(type)) return 'cafe'
  if (/小吃|快餐|面馆|包子|早点/.test(type)) return 'snack'
  return 'restaurant'
}

export async function searchPois(query: string): Promise<{ configured: boolean; results: PoiResult[] }> {
  if (!env.amapWebServiceKey) return { configured: false, results: [] }

  const key = query.trim().toLowerCase()
  const cached = cache.get(key)
  if (cached && cached.expiresAt > Date.now()) {
    return { configured: true, results: cached.results }
  }

  const params = new URLSearchParams({
    key: env.amapWebServiceKey,
    keywords: query,
    city: '杭州',
    citylimit: 'true',
    offset: '20',
    page: '1',
    extensions: 'base',
  })
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 8000)
  try {
    const response = await fetch(`https://restapi.amap.com/v3/place/text?${params.toString()}`, {
      signal: controller.signal,
      headers: { 'User-Agent': 'HangzhouFoodMap/0.1' },
    })
    if (!response.ok) throw new Error(`AMap HTTP ${response.status}`)
    const payload = (await response.json()) as { status?: string; info?: string; pois?: AmapPoi[] }
    if (payload.status !== '1') throw new Error(payload.info ?? 'AMap search failed')

    const results = (payload.pois ?? []).flatMap((poi) => {
      if (!poi.id || !poi.name || !poi.location) return []
      const [longitude, latitude] = poi.location.split(',').map(Number)
      if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) return []
      const rawType = poi.type ?? ''
      return [
        poiResultSchema.parse({
          id: poi.id,
          name: poi.name,
          address: Array.isArray(poi.address) ? poi.address.join('') : (poi.address ?? '杭州市'),
          longitude,
          latitude,
          category: inferCategory(rawType),
        }),
      ]
    })

    cache.set(key, {
      results,
      expiresAt: Date.now() + env.amapPoiCacheTtlSeconds * 1000,
    })
    return { configured: true, results }
  } catch (error) {
    throw new AppError(
      502,
      'POI_SEARCH_FAILED',
      error instanceof Error ? `高德搜索暂时不可用：${error.message}` : '高德搜索暂时不可用',
    )
  } finally {
    clearTimeout(timer)
  }
}
