import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, MapPin, Stamp } from 'lucide-react'
import { getFoodie, assetUrl } from '../../lib/api'
import { tasteFeelingLabels, tasteFeelingShortLabels } from '../../lib/format'
import type { PlaceSummary } from '../../types'
import { AppHeader } from '../../components/AppHeader'
import { MapCanvas } from '../../components/MapCanvas'

const feelingTone = {
  want_to_try: 'cafe',
  worth_trip: 'restaurant',
  revisit: 'snack',
  inner_circle: 'dessert',
  not_for_me: 'not_for_me',
} as const

export function FoodiePage() {
  const { userId } = useParams<{ userId: string }>()
  const navigate = useNavigate()
  const foodieQuery = useQuery({
    queryKey: ['foodie', userId],
    queryFn: () => getFoodie(userId!),
    enabled: Boolean(userId),
  })
  const foodie = foodieQuery.data?.foodie

  const mapPlaces = useMemo<PlaceSummary[]>(
    () => (foodie?.publicMarks ?? []).map((mark) => ({
      id: mark.placeId,
      name: mark.placeName,
      category: mark.category,
      address: mark.address,
      description: mark.memory,
      longitude: mark.longitude,
      latitude: mark.latitude,
      rating: 0,
      reviewCount: 0,
      source: 'taste-mark',
      coverUrl: mark.photoUrl,
    })),
    [foodie?.publicMarks],
  )
  const markerLabels = useMemo(
    () => Object.fromEntries((foodie?.publicMarks ?? []).map((mark) => [mark.placeId, tasteFeelingShortLabels[mark.feeling]])),
    [foodie?.publicMarks],
  )
  const markerTones = useMemo(
    () => Object.fromEntries((foodie?.publicMarks ?? []).map((mark) => [mark.placeId, feelingTone[mark.feeling]])),
    [foodie?.publicMarks],
  )

  return (
    <div className="page-shell foodie-page">
      <AppHeader variant="solid" />
      <main>
        <section className="foodie-hero">
          <button type="button" className="text-button" onClick={() => navigate(-1)}><ArrowLeft size={16} /> 返回</button>
          {foodieQuery.isLoading && <div className="loading-block">正在翻开这本味觉档案…</div>}
          {foodieQuery.isError && <div className="error-block">这位食客的味觉地图暂时打不开。</div>}
          {foodie && (
            <div className="foodie-hero__content">
              <div className="foodie-hero__avatar">{foodie.displayName.slice(0, 1)}</div>
              <div className="foodie-hero__copy">
                <span className="section-kicker">一份公开的杭州味觉档案</span>
                <h1>{foodie.displayName} 的味觉地图</h1>
                <p>{foodie.markCount} 枚味觉印记 · {foodie.placeCount} 个地点 · 从“这个人怎么吃”开始探索杭州</p>
                <div className="foodie-tag-spectrum">
                  {foodie.topTags.map((tag) => <span key={tag.tag}>{tag.tag}<small>{tag.count}</small></span>)}
                </div>
              </div>
              <div className="foodie-hero__stamp"><Stamp size={30} /><span>{foodie.markCount}</span><small>枚味觉印记</small></div>
            </div>
          )}
        </section>

        {foodie && (
          <section className="foodie-map-layout">
            <div className="foodie-map-wrap">
              <MapCanvas
                places={mapPlaces}
                onSelect={(place) => navigate(`/places/${place.id}`)}
                markerLabels={markerLabels}
                markerTones={markerTones}
              />
              <div className="foodie-map-legend">
                {Object.entries(tasteFeelingShortLabels).map(([feeling, label]) => (
                  <span key={feeling}><i className={`legend-dot legend-dot--${feeling}`} />{label} · {tasteFeelingLabels[feeling as keyof typeof tasteFeelingLabels]}</span>
                ))}
              </div>
            </div>

            <div className="foodie-mark-list">
              <div className="page-title-row">
                <div><span className="section-kicker">味觉印记</span><h2>TA 记住的杭州</h2></div>
              </div>
              {foodie.publicMarks.length === 0 && <div className="empty-block">这位食客还没有公开的味觉印记。</div>}
              {foodie.publicMarks.map((mark) => (
                <button key={mark.id} type="button" className="foodie-mark-card" onClick={() => navigate(`/places/${mark.placeId}`)}>
                  {mark.photoUrl ? <img src={assetUrl(mark.photoUrl)} alt="" /> : <span className="foodie-mark-card__fallback">{mark.placeName.slice(0, 1)}</span>}
                  <span className="foodie-mark-card__body">
                    <span className="foodie-mark-card__top"><strong>{mark.placeName}</strong><i>{tasteFeelingLabels[mark.feeling]}</i></span>
                    <span className="foodie-mark-card__tags">{mark.tasteTags.map((tag) => <em key={tag}>{tag}</em>)}</span>
                    {mark.memory && <span className="foodie-mark-card__memory">“{mark.memory}”</span>}
                    <small><MapPin size={12} />{mark.address}</small>
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  )
}
