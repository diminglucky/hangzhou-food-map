import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { Check, Flag, Image, MapPin, MessageCircle, ShieldCheck, Stamp, Star, X } from 'lucide-react'
import { assetUrl, getAdminQueue, moderateTarget, resolveAppeal, resolveReport } from '../../lib/api'
import { useAuth } from '../../lib/auth'
import { formatDate } from '../../lib/format'
import { AppHeader } from '../../components/AppHeader'
import { StatusBadge } from '../../components/StatusBadge'
import { useToast } from '../../components/Toast'

type QueueTab = 'places' | 'reviews' | 'comments' | 'images' | 'marks' | 'photos' | 'appeals' | 'reports'

export function AdminPage() {
  const { user, isLoading } = useAuth()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { pushToast } = useToast()
  const [tab, setTab] = useState<QueueTab>('places')
  const [busyId, setBusyId] = useState('')
  const queue = useQuery({
    queryKey: ['admin-queue'],
    queryFn: getAdminQueue,
    enabled: Boolean(user && (user.role === 'admin' || user.role === 'moderator')),
  })

  useEffect(() => {
    if (!isLoading && !user) navigate('/login?next=/admin')
  }, [isLoading, navigate, user])

  if (!user) return null
  if (user.role !== 'admin' && user.role !== 'moderator') {
    return (
      <div className="page-shell">
        <AppHeader variant="solid" />
        <main className="success-page"><div className="success-card"><ShieldCheck size={42} /><h1>需要管理员权限</h1><p>当前账号没有进入审核台的权限。</p><button type="button" className="button button--primary" onClick={() => navigate('/')}>返回地图</button></div></main>
      </div>
    )
  }

  const data = queue.data
  const tabs: Array<{ value: QueueTab; label: string; count: number }> = [
    { value: 'places', label: '地点', count: data?.places.length ?? 0 },
    { value: 'reviews', label: '评价', count: data?.reviews.length ?? 0 },
    { value: 'comments', label: '评论', count: data?.comments.length ?? 0 },
    { value: 'images', label: '图片', count: data?.images.length ?? 0 },
    { value: 'marks', label: '味觉印记', count: data?.tasteMarks.length ?? 0 },
    { value: 'photos', label: '印记图片', count: data?.tasteMarkPhotos.length ?? 0 },
    { value: 'appeals', label: '申诉', count: data?.appeals.length ?? 0 },
    { value: 'reports', label: '举报', count: data?.reports.length ?? 0 },
  ]

  async function act(targetType: 'place' | 'review' | 'comment' | 'image' | 'taste_mark' | 'taste_mark_photo', id: string, action: 'approve' | 'reject' | 'hide') {
    setBusyId(id)
    try {
      const reason = action === 'approve' ? '管理员审核通过' : action === 'hide' ? '管理员隐藏内容，等待进一步处理' : '内容不符合社区规范'
      await moderateTarget(targetType, id, { action, reason, warnUser: action !== 'approve' })
      await queryClient.invalidateQueries({ queryKey: ['admin-queue'] })
      await queryClient.invalidateQueries({ queryKey: ['places'] })
      pushToast(action === 'approve' ? '已审核通过' : '已处理内容', 'success')
    } catch (error) {
      pushToast(error instanceof Error ? error.message : '审核操作失败', 'error')
    } finally {
      setBusyId('')
    }
  }

  async function handleAppeal(id: string, status: 'approved' | 'rejected') {
    setBusyId(id)
    try {
      await resolveAppeal(id, status)
      await queryClient.invalidateQueries({ queryKey: ['admin-queue'] })
      await queryClient.invalidateQueries({ queryKey: ['places'] })
      pushToast(status === 'approved' ? '申诉已通过，内容已恢复' : '申诉已驳回', 'success')
    } catch (error) {
      pushToast(error instanceof Error ? error.message : '申诉处理失败', 'error')
    } finally {
      setBusyId('')
    }
  }

  async function handleReport(id: string, status: 'resolved' | 'dismissed') {
    setBusyId(id)
    try {
      await resolveReport(id, status)
      await queryClient.invalidateQueries({ queryKey: ['admin-queue'] })
      pushToast(status === 'resolved' ? '举报已处理' : '举报已忽略', 'success')
    } catch (error) {
      pushToast(error instanceof Error ? error.message : '举报处理失败', 'error')
    } finally {
      setBusyId('')
    }
  }

  return (
    <div className="page-shell">
      <AppHeader variant="solid" />
      <main className="admin-page">
        <div className="page-title-row">
          <div>
            <span className="section-kicker">内容审核台</span>
            <h1>让地图保持可信、有用、友善。</h1>
          </div>
          <div className="admin-summary">
            <div><strong>{(data?.places.length ?? 0) + (data?.reviews.length ?? 0) + (data?.comments.length ?? 0)}</strong><span>待审内容</span></div>
            <div><strong>{data?.reports.length ?? 0}</strong><span>开放举报</span></div>
          </div>
        </div>

        <div className="tab-rail" role="tablist">
          {tabs.map((item) => (
            <button key={item.value} type="button" className={tab === item.value ? 'tab-button is-active' : 'tab-button'} onClick={() => setTab(item.value)}>
              {item.label}<span>{item.count}</span>
            </button>
          ))}
        </div>

        {queue.isLoading && <div className="loading-block">正在读取审核队列…</div>}
        {queue.isError && <div className="error-block">审核队列加载失败。</div>}

        <div className="admin-list">
          {tab === 'places' && data?.places.map((item) => (
            <article key={item.id} className="admin-card">
              <span className="admin-card__icon"><MapPin size={19} /></span>
              <div className="admin-card__body">
                <div className="admin-card__head"><strong>{item.name}</strong><StatusBadge status={item.status} /></div>
                <p>{item.address} · {item.description}</p>
                <small>{item.userName ?? '未知用户'} · {formatDate(item.createdAt)}</small>
              </div>
              <AdminActions busy={busyId === item.id} onAction={(action) => act('place', item.id, action)} />
            </article>
          ))}

          {tab === 'reviews' && data?.reviews.map((item) => (
            <article key={item.id} className="admin-card">
              <span className="admin-card__icon"><Star size={19} /></span>
              <div className="admin-card__body">
                <div className="admin-card__head"><strong>{item.placeName} · {item.rating} 星</strong><StatusBadge status={item.status} /></div>
                <p>{item.content}</p>
                <small>{item.userName} · {item.moderationReason ?? '无审核说明'}</small>
              </div>
              <AdminActions busy={busyId === item.id} onAction={(action) => act('review', item.id, action)} />
            </article>
          ))}

          {tab === 'comments' && data?.comments.map((item) => (
            <article key={item.id} className="admin-card">
              <span className="admin-card__icon"><MessageCircle size={19} /></span>
              <div className="admin-card__body">
                <div className="admin-card__head"><strong>{item.placeName}</strong><StatusBadge status={item.status} /></div>
                <p>{item.content}</p>
                <small>{item.userName} · {item.moderationReason ?? '无审核说明'}</small>
              </div>
              <AdminActions busy={busyId === item.id} onAction={(action) => act('comment', item.id, action)} />
            </article>
          ))}

          {tab === 'images' && data?.images.map((item) => (
            <article key={item.id} className="admin-card admin-card--image">
              <img className="admin-thumb" src={assetUrl(item.publicUrl)} alt="待审核用户图片" />
              <div className="admin-card__body">
                <div className="admin-card__head"><strong>{item.placeName}</strong><StatusBadge status={item.status} /></div>
                <p><Image size={15} /> 用户上传图片</p>
                <small>{item.userName} · {item.moderationReason ?? '等待图片审核'}</small>
              </div>
              <AdminActions busy={busyId === item.id} onAction={(action) => act('image', item.id, action)} />
            </article>
          ))}

          {tab === 'marks' && data?.tasteMarks.map((item) => (
            <article key={item.id} className="admin-card">
              <span className="admin-card__icon"><Stamp size={19} /></span>
              <div className="admin-card__body">
                <div className="admin-card__head"><strong>{item.placeName} · {item.feeling}</strong><StatusBadge status={item.status} /></div>
                <p>{item.tasteTags.join(' / ')} · {item.memory || '没有文字记忆'}</p>
                <small>{item.userName} · {item.visibility === 'private' ? '私密' : '公开'} · {item.moderationReason ?? '无审核说明'}</small>
              </div>
              <AdminActions busy={busyId === item.id} onAction={(action) => act('taste_mark', item.id, action)} />
            </article>
          ))}

          {tab === 'photos' && data?.tasteMarkPhotos.map((item) => (
            <article key={item.id} className="admin-card admin-card--image">
              <img className="admin-thumb" src={assetUrl(item.photoUrl)} alt="待审核味觉印记图片" />
              <div className="admin-card__body">
                <div className="admin-card__head"><strong>{item.placeName}</strong><StatusBadge status={item.photoStatus} /></div>
                <p><Image size={15} /> 味觉印记实拍</p>
                <small>{item.userName} · {item.photoModerationReason ?? '等待图片审核'} · {formatDate(item.createdAt)}</small>
              </div>
              <AdminActions busy={busyId === item.id} onAction={(action) => act('taste_mark_photo', item.id, action)} />
            </article>
          ))}

          {tab === 'appeals' && data?.appeals.map((item) => (
            <article key={item.id} className="admin-card">
              <span className="admin-card__icon"><ShieldCheck size={19} /></span>
              <div className="admin-card__body">
                <div className="admin-card__head"><strong>申诉 · {item.targetType}</strong><StatusBadge status={item.status} /></div>
                <p>{item.reason}</p>
                <small>{item.userName} · {formatDate(item.createdAt)} · 目标 {item.targetId.slice(0, 8)}</small>
              </div>
              <div className="admin-actions">
                <button type="button" className="icon-button icon-button--success" onClick={() => handleAppeal(item.id, 'approved')} disabled={busyId === item.id} aria-label="通过申诉"><Check size={17} /></button>
                <button type="button" className="icon-button icon-button--danger" onClick={() => handleAppeal(item.id, 'rejected')} disabled={busyId === item.id} aria-label="驳回申诉"><X size={17} /></button>
              </div>
            </article>
          ))}

          {tab === 'reports' && data?.reports.map((item) => (
            <article key={item.id} className="admin-card">
              <span className="admin-card__icon"><Flag size={19} /></span>
              <div className="admin-card__body">
                <div className="admin-card__head"><strong>举报 · {item.reason}</strong><StatusBadge status={item.status} /></div>
                <p>{item.details || '用户未填写额外说明'}</p>
                <small>{item.reporterName ?? '匿名用户'} · {item.targetType} · {formatDate(item.createdAt)}</small>
              </div>
              <div className="admin-actions">
                <button type="button" className="icon-button" onClick={() => handleReport(item.id, 'resolved')} disabled={busyId === item.id} aria-label="举报已处理"><Check size={17} /></button>
                <button type="button" className="icon-button" onClick={() => handleReport(item.id, 'dismissed')} disabled={busyId === item.id} aria-label="忽略举报"><X size={17} /></button>
              </div>
            </article>
          ))}

          {data && tabs.find((item) => item.value === tab)?.count === 0 && (
            <div className="empty-block"><span>这个队列已经清空。</span><small>新的待审内容会自动出现在这里。</small></div>
          )}
        </div>
      </main>
    </div>
  )
}

function AdminActions({ busy, onAction }: { busy: boolean; onAction: (action: 'approve' | 'reject' | 'hide') => void }) {
  return (
    <div className="admin-actions">
      <button type="button" className="icon-button icon-button--success" onClick={() => onAction('approve')} disabled={busy} aria-label="审核通过"><Check size={17} /></button>
      <button type="button" className="icon-button icon-button--danger" onClick={() => onAction('reject')} disabled={busy} aria-label="驳回内容"><X size={17} /></button>
    </div>
  )
}
