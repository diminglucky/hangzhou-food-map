import { moderationLabels } from '../lib/format'

export function StatusBadge({ status }: { status: string }) {
  return <span className={`status-badge status-badge--${status}`}>{moderationLabels[status] ?? status}</span>
}
