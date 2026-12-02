import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { AlertTriangle, MapPin, MessageCircle, Stamp, Star, UserRound } from 'lucide-react'
import { getContributions, getMyTasteMap, submitAppeal } from '../../lib/api'
import { useAuth } from '../../lib/auth'
import { categoryLabels, formatDate, moderationLabels, tasteFeelingLabels } from '../../lib/format'
import { AppHeader } from '../../components/AppHeader'
import { StatusBadge } from '../../components/StatusBadge'
import { useToast } from '../../components/Toast'

type Tab = 'taste' | 'reviews' | 'comments' | 'places' | 'warnings'

export function ProfilePage() {
  const { user, isLoading } = useAuth()
  const navigate = useNavigate()
  const [tab, setTab] = useState<Tab>('taste')
  const [appealTarget, setAppealTarget] = useState('')
  const [appealReason, setAppealReason] = useState('')
  const [appealBusy, setAppealBusy] = useState(false)
  const queryClient = useQueryClient()
  const { pushToast } = useToast()
  const contributions = useQuery({
    queryKey: ['contributions'],
    queryFn: getContributions,
    enabled: Boolean(user),
  })
  const tasteMap = useQuery({
    queryKey: ['my-taste-map'],
    queryFn: getMyTasteMap,
    enabled: Boolean(user),
  })

  useEffect(() => {
    if (!isLoading && !user) navigate('/login?next=/profile')
  }, [isLoading, navigate, user])

  if (!user) return null
  const data = contributions.data
  const appealable = [
    ...(data?.reviews.filter((item) => item.status === 'rejected' || item.status === 'hidden').map((item) => ({ key: `review:${item.id}`, label: `评价 · ${item.placeName}` })) ?? []),
    ...(data?.comments.filter((item) => item.status === 'rejected' || item.status === 'hidden').map((item) => ({ key: `comment:${item.id}`, label: `评论 · ${item.placeName}` })) ?? []),
    ...(data?.places.filter((item) => item.status === 'rejected' || item.status === 'hidden').map((item) => ({ key: `place:${item.id}`, label: `地点 · ${item.name}` })) ?? []),
  ]
  const tabs: Array<{ value: Tab; label: string; count: number }> = [
    { value: 'taste', label: '味觉印记', count: tasteMap.data?.marks.length ?? 0 },
    { value: 'reviews', label: '我的评价', count: data?.reviews.length ?? 0 },
    { value: 'comments', label: '我的评论', count: data?.comments.length ?? 0 },
    { value: 'places', label: '我分享的地点', count: data?.places.length ?? 0 },
    { value: 'warnings', label: '提醒与警告', count: data?.warnings.length ?? 0 },
  ]

  async function handleAppeal(event: React.FormEvent) {
    event.preventDefault()
    if (!appealTarget || appealReason.trim().length < 10) {
      pushToast('请选择内容并填写至少 10 个字的申诉理由', 'error')
      return
    }
    const [targetType, targetId] = appealTarget.split(':') as ['place' | 'review' | 'comment', string]
    setAppealBusy(true)
    try {
      await submitAppeal({ targetType, targetId, reason: appealReason.trim() })
      await queryClient.invalidateQueries({ queryKey: ['contributions'] })
      setAppealTarget('')
      setAppealReason('')
      pushToast('申诉已提交，管理员会重新审核', 'success')
    } catch (error) {
      pushToast(error instanceof Error ? error.message : '申诉提交失败', 'error')
    } finally {
      setAppealBusy(false)
    }
  }

  return (
    <div className="page-shell">
      <AppHeader variant="solid" />
      <main className="profile-page">
        <aside className="profile-card">
          <span className="profile-card__avatar">{user.displayName.slice(0, 1)}</span>
          <span className="section-kicker">杭州食客</span>
          <h1>{user.displayName}</h1>
          <p>{user.email}</p>
          <div className="profile-card__stats profile-card__stats--four">
            <div><strong>{tasteMap.data?.marks.length ?? 0}</strong><span>印记</span></div>
            <div><strong>{data?.reviews.length ?? 0}</strong><span>评价</span></div>
            <div><strong>{data?.comments.length ?? 0}</strong><span>评论</span></div>
            <div><strong>{data?.places.length ?? 0}</strong><span>地点</span></div>
          </div>
          {user.warningCount > 0 && (
            <div className="profile-warning">
              <AlertTriangle size={18} />
              <span>账号有 {user.warningCount} 次内容违规提醒</span>
            </div>
          )}
          <button type="button" className="button button--ghost button--wide profile-public-button" onClick={() => navigate(`/foodies/${user.id}`)}>
            查看我的公开味觉地图
          </button>
          {(user.role === 'admin' || user.role === 'moderator') && (
            <button type="button" className="button button--ink button--wide" onClick={() => navigate('/admin')}>
              进入审核台
            </button>
          )}
          <div className="profile-card__note">
            <UserRound size={16} />
            审核状态会实时显示在每条贡献中。
          </div>
        </aside>

        <section className="contributions-panel">
          <div className="page-title-row">
            <div>
              <span className="section-kicker">我的味觉档案</span>
              <h2>你如何记住杭州</h2>
            </div>
          </div>

          <div className="tab-rail" role="tablist">
            {tabs.map((item) => (
              <button key={item.value} type="button" className={tab === item.value ? 'tab-button is-active' : 'tab-button'} onClick={() => setTab(item.value)}>
                {item.label}<span>{item.count}</span>
              </button>
            ))}
          </div>

          {contributions.isLoading && <div className="loading-block">正在整理你的贡献…</div>}
          {contributions.isError && <div className="error-block">贡献记录加载失败。</div>}

          {tab === 'taste' && (
            <div className="taste-profile-view">
              <div className="taste-spectrum-card">
                <div>
                  <span className="section-kicker">味觉色谱</span>
                  <h3>你的杭州，尝起来是什么样？</h3>
                </div>
                <div className="foodie-tag-spectrum">
                  {tasteMap.data?.topTags.map((tag) => <span key={tag.tag}>{tag.tag}<small>{tag.count}</small></span>)}
                  {tasteMap.data?.topTags.length === 0 && <p>留下第一枚味觉印记后，这里会长出你的味觉色谱。</p>}
                </div>
              </div>
              <div className="contribution-list">
                {tasteMap.data?.marks.map((mark) => (
                  <button key={mark.id} type="button" className="contribution-item taste-contribution" onClick={() => mark.status === 'published' && navigate(`/places/${mark.placeId}`)}>
                    <span className="contribution-item__icon"><Stamp size={18} /></span>
                    <span className="contribution-item__body">
                      <span className="contribution-item__top"><strong>{mark.placeName}</strong><StatusBadge status={mark.status} /></span>
                      <span><b>{tasteFeelingLabels[mark.feeling]}</b> · {mark.tasteTags.join(' / ')} · {mark.visibility === 'private' ? '仅自己可见' : '公开'}</span>
                      {mark.memory && <span>“{mark.memory}”</span>}
                      <small>{formatDate(mark.updatedAt)}</small>
                    </span>
                  </button>
                ))}
                {tasteMap.data?.marks.length === 0 && <EmptyContribution text="还没有味觉印记。打开一家店，盖下你的第一枚印章。" />}
              </div>
            </div>
          )}

          {tab === 'reviews' && (
            <div className="contribution-list">
              {data?.reviews.map((review) => (
                <button key={review.id} type="button" className="contribution-item" onClick={() => navigate(`/places/${review.placeId}`)}>
                  <span className="contribution-item__icon"><Star size={18} /></span>
                  <span className="contribution-item__body">
                    <span className="contribution-item__top"><strong>{review.placeName}</strong><StatusBadge status={review.status} /></span>
                    <span>{review.rating} 星 · {review.content}</span>
                    <small>{formatDate(review.createdAt)}{review.moderationReason ? ` · ${review.moderationReason}` : ''}</small>
                  </span>
                </button>
              ))}
              {data?.reviews.length === 0 && <EmptyContribution text="还没有发布评价。找一家店，写下你的第一口杭州。" />}
            </div>
          )}

          {tab === 'comments' && (
            <div className="contribution-list">
              {data?.comments.map((comment) => (
                <button key={comment.id} type="button" className="contribution-item" onClick={() => navigate(`/places/${comment.placeId}`)}>
                  <span className="contribution-item__icon"><MessageCircle size={18} /></span>
                  <span className="contribution-item__body">
                    <span className="contribution-item__top"><strong>{comment.placeName}</strong><StatusBadge status={comment.status} /></span>
                    <span>{comment.content}</span>
                    <small>{formatDate(comment.createdAt)}{comment.moderationReason ? ` · ${comment.moderationReason}` : ''}</small>
                  </span>
                </button>
              ))}
              {data?.comments.length === 0 && <EmptyContribution text="还没有评论。补充一条排队、停车或点单建议吧。" />}
            </div>
          )}

          {tab === 'places' && (
            <div className="contribution-list">
              {data?.places.map((place) => (
                <button key={place.id} type="button" className="contribution-item" onClick={() => place.status === 'published' && navigate(`/places/${place.id}`)}>
                  <span className="contribution-item__icon"><MapPin size={18} /></span>
                  <span className="contribution-item__body">
                    <span className="contribution-item__top"><strong>{place.name}</strong><StatusBadge status={place.status} /></span>
                    <span>{categoryLabels[place.category]} · {place.address}</span>
                    <small>{formatDate(place.createdAt)}</small>
                  </span>
                </button>
              ))}
              {data?.places.length === 0 && <EmptyContribution text="还没有分享地点。高德搜不到的小店，也可以手动定位。" />}
            </div>
          )}

          {tab === 'warnings' && (
            <div className="contribution-list">
              {data?.warnings.map((warning) => (
                <article key={warning.id} className="warning-item">
                  <span className="contribution-item__icon contribution-item__icon--warning"><AlertTriangle size={18} /></span>
                  <div>
                    <strong>{warning.type === 'warning' ? '内容违规提醒' : warning.type}</strong>
                    <p>{warning.reason}</p>
                    <small>{formatDate(warning.createdAt)}</small>
                  </div>
                </article>
              ))}
              {data?.warnings.length === 0 && <EmptyContribution text="没有违规提醒。继续保持真实、友善的分享。" />}

              <section className="appeal-box">
                <div>
                  <span className="section-kicker">内容申诉</span>
                  <h3>认为审核有误？</h3>
                  <p>选择被隐藏或驳回的内容，说明具体原因。申诉通过后内容会重新公开。</p>
                </div>
                <form onSubmit={handleAppeal}>
                  <label className="field">
                    <span>选择内容</span>
                    <select value={appealTarget} onChange={(event) => setAppealTarget(event.target.value)}>
                      <option value="">请选择需要申诉的内容</option>
                      {appealable.map((item) => <option key={item.key} value={item.key}>{item.label}</option>)}
                    </select>
                  </label>
                  <label className="field">
                    <span>申诉理由</span>
                    <textarea value={appealReason} onChange={(event) => setAppealReason(event.target.value)} rows={3} placeholder="请说明语境、事实依据或希望管理员重新核查的地方。" maxLength={1000} />
                  </label>
                  <button type="submit" className="button button--ink" disabled={appealBusy || appealable.length === 0}>
                    {appealBusy ? '提交中…' : '提交申诉'}
                  </button>
                </form>
              </section>

              {data && data.appeals.length > 0 && (
                <section className="appeal-history">
                  <div className="section-heading"><h2>申诉记录</h2><span>{data.appeals.length}</span></div>
                  {data.appeals.map((appeal) => (
                    <article key={appeal.id} className="warning-item">
                      <span className="contribution-item__icon"><MessageCircle size={18} /></span>
                      <div>
                        <div className="contribution-item__top"><strong>{appeal.targetType} 申诉</strong><StatusBadge status={appeal.status} /></div>
                        <p>{appeal.reason}</p>
                        <small>{formatDate(appeal.createdAt)}</small>
                      </div>
                    </article>
                  ))}
                </section>
              )}
            </div>
          )}
        </section>
      </main>
    </div>
  )
}

function EmptyContribution({ text }: { text: string }) {
  return (
    <div className="empty-block">
      <span>{text}</span>
      <small>状态说明：{moderationLabels.pending}的内容不会公开展示。</small>
    </div>
  )
}
