import { ArrowUpRight, MapPin } from 'lucide-react'
import type { FoodieSummary } from '../types'
import { assetUrl } from '../lib/api'
import { tasteFeelingLabels } from '../lib/format'

export function FoodieCard({ foodie, onOpen }: { foodie: FoodieSummary; onOpen: () => void }) {
  return (
    <button type="button" className="foodie-card" onClick={onOpen}>
      <span className="foodie-card__avatar">{foodie.displayName.slice(0, 1)}</span>
      <span className="foodie-card__body">
        <span className="foodie-card__top">
          <strong>{foodie.displayName}</strong>
          <small><MapPin size={12} />{foodie.placeCount} 个地点</small>
        </span>
        <span className="foodie-card__tags">
          {foodie.topTags.slice(0, 3).map((tag) => <i key={tag.tag}>{tag.tag}</i>)}
        </span>
        <span className="foodie-card__memory">
          {foodie.latestMark.photoUrl && <img src={assetUrl(foodie.latestMark.photoUrl)} alt="" />}
          <span>“{foodie.latestMark.memory || tasteFeelingLabels[foodie.latestMark.feeling]}”</span>
        </span>
      </span>
      <ArrowUpRight size={18} />
    </button>
  )
}
