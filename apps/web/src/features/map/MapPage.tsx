import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowUpRight, Search, SlidersHorizontal, Sparkles } from 'lucide-react'
import { getPlace, getPlaces } from '../../lib/api'
import { categoryLabels } from '../../lib/format'
import type { PlaceCategory, PlaceSummary } from '../../types'
import { AppHeader } from '../../components/AppHeader'
import { MapCanvas } from '../../components/MapCanvas'
import { PlaceCard } from '../../components/PlaceCard'
import { DetailPanel } from '../../components/DetailPanel'

const categories: Array<{ value: PlaceCategory | 'all'; label: string }> = [
  { value: 'all', label: '全部' },
  { value: 'restaurant', label: categoryLabels.restaurant },
  { value: 'snack', label: categoryLabels.snack },
  { value: 'cafe', label: categoryLabels.cafe },
  { value: 'dessert', label: categoryLabels.dessert },
]

export function MapPage() {
  const { id: selectedId } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [category, setCategory] = useState<PlaceCategory | 'all'>('all')
  const [query, setQuery] = useState('')

  const placesQuery = useQuery({ queryKey: ['places'], queryFn: () => getPlaces() })
  const placeQuery = useQuery({
    queryKey: ['place', selectedId],
    queryFn: () => getPlace(selectedId!),
    enabled: Boolean(selectedId),
  })

  const visiblePlaces = useMemo(() => {
    const term = query.trim().toLowerCase()
    return (placesQuery.data?.places ?? []).filter((place) => {
      const categoryMatches = category === 'all' || place.category === category
      const queryMatches = !term || [place.name, place.address, place.description]
        .join(' ')
        .toLowerCase()
        .includes(term)
      return categoryMatches && queryMatches
    })
  }, [placesQuery.data?.places, category, query])

  const topPlaces = useMemo(
    () => [...(placesQuery.data?.places ?? [])].sort((a, b) => b.rating - a.rating).slice(0, 3),
    [placesQuery.data?.places],
  )

  function selectPlace(place: PlaceSummary) {
    navigate(`/places/${place.id}`)
  }

  return (
    <div className="explore-page">
      <AppHeader />
      <div className="explore-layout">
        <aside className="explore-sidebar">
          <div className="sidebar-intro">
            <span className="section-kicker">杭州 · 西湖与街巷</span>
            <h1>今天，想吃点什么？</h1>
            <p>从一碗片儿川到一杯龙井，跟着地图找到杭州人真正会去的地方。</p>
          </div>

          <div className="search-box">
            <Search size={18} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="搜店名、菜品或街区"
              aria-label="搜索美食地点"
            />
            <SlidersHorizontal size={17} className="search-box__trail" />
          </div>

          <div className="filter-rail" aria-label="美食分类">
            {categories.map((item) => (
              <button
                key={item.value}
                type="button"
                className={category === item.value ? 'filter-chip is-active' : 'filter-chip'}
                onClick={() => setCategory(item.value)}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="result-heading">
            <span>{visiblePlaces.length} 个地点</span>
            <span>按口碑与新鲜度排序</span>
          </div>

          <div className="place-list">
            {placesQuery.isLoading && <div className="loading-block">正在翻开杭州食单…</div>}
            {placesQuery.isError && <div className="error-block">地点加载失败，请刷新页面重试。</div>}
            {!placesQuery.isLoading && visiblePlaces.length === 0 && (
              <div className="empty-block">
                <span>没有找到相关地点</span>
                <button type="button" className="text-button" onClick={() => { setQuery(''); setCategory('all') }}>
                  清空筛选
                </button>
              </div>
            )}
            {visiblePlaces.map((place) => (
              <PlaceCard
                key={place.id}
                place={place}
                active={place.id === selectedId}
                onSelect={() => selectPlace(place)}
              />
            ))}
          </div>

          <button type="button" className="sidebar-cta" onClick={() => navigate('/submit')}>
            <span>
              <strong>分享你的私藏小店</strong>
              <small>按高德搜索或在地图上手动定位</small>
            </span>
            <ArrowUpRight size={20} />
          </button>
        </aside>

        <main className="explore-map">
          <MapCanvas
            places={visiblePlaces}
            selectedId={selectedId}
            onSelect={selectPlace}
          />

          {!selectedId && (
            <div className="map-feature-card">
              <span className="section-kicker"><Sparkles size={14} /> 今日口碑</span>
              <h2>先吃这三家</h2>
              <div className="rank-list">
                {topPlaces.map((place, index) => (
                  <button key={place.id} type="button" onClick={() => selectPlace(place)}>
                    <span>0{index + 1}</span>
                    <strong>{place.name}</strong>
                    <small>{place.rating > 0 ? place.rating.toFixed(1) : '新地点'}</small>
                  </button>
                ))}
              </div>
              <p>点击地图标记，查看评价、推荐菜和街坊补充。</p>
            </div>
          )}

          {selectedId && placeQuery.data && (
            <DetailPanel
              place={placeQuery.data.place}
              onClose={() => navigate('/')}
            />
          )}
        </main>
      </div>
    </div>
  )
}
