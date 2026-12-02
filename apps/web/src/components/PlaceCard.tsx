import { MapPin, Star } from 'lucide-react'
import type { PlaceSummary } from '../types'
import { assetUrl } from '../lib/api'
import { categoryLabels, ratingText } from '../lib/format'

export function PlaceCard({ place, active, onSelect }: { place: PlaceSummary; active: boolean; onSelect: () => void }) {
  return (
    <button type="button" className={active ? 'place-card place-card--active' : 'place-card'} onClick={onSelect}>
      <span className="place-card__media">
        {place.coverUrl ? (
          <img src={assetUrl(place.coverUrl)} alt="" loading="lazy" />
        ) : (
          <span className={`place-card__fallback place-card__fallback--${place.category}`}>{place.name.slice(0, 1)}</span>
        )}
      </span>
      <span className="place-card__body">
        <span className="place-card__topline">
          <span className="eyebrow-text">{categoryLabels[place.category]}</span>
          <span className="rating-inline">
            <Star size={13} fill="currentColor" />
            {ratingText(place.rating)}
            <small>{place.reviewCount} 条</small>
          </span>
        </span>
        <strong>{place.name}</strong>
        <span className="place-card__address">
          <MapPin size={13} />
          {place.address}
        </span>
        <span className="place-card__description">{place.description || '等待第一位食客补充推荐理由。'}</span>
      </span>
    </button>
  )
}
