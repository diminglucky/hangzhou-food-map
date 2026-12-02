import { Link } from 'react-router-dom'

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <Link to="/" className={compact ? 'brand brand--compact' : 'brand'} aria-label="杭食地图首页">
      <span className="brand__seal">杭</span>
      <span className="brand__copy">
        <strong>杭食地图</strong>
        {!compact && <small>HANGZHOU FOOD MAP</small>}
      </span>
    </Link>
  )
}
