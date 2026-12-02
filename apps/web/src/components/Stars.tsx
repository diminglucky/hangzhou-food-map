import { Star } from 'lucide-react'

export function Stars({ value, interactive = false, onChange }: { value: number; interactive?: boolean; onChange?: (value: number) => void }) {
  return (
    <span className={interactive ? 'stars stars--interactive' : 'stars'} aria-label={`评分 ${value} 分`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          className={star <= value ? 'star star--filled' : 'star'}
          onClick={interactive ? () => onChange?.(star) : undefined}
          disabled={!interactive}
          aria-label={`${star} 星`}
        >
          <Star size={14} fill={star <= value ? 'currentColor' : 'none'} />
        </button>
      ))}
    </span>
  )
}
