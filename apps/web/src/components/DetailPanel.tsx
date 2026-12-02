import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Bookmark, Flag, MapPin, MessageCircle, Share2, Star, Stamp, X } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import type { PlaceDetail } from '../types'
import { addFavorite, assetUrl, removeFavorite, reportContent, submitComment } from '../lib/api'
import { useAuth } from '../lib/auth'
import { categoryLabels, formatDate, formatPrice, initials, ratingText, tasteFeelingLabels } from '../lib/format'
import { Stars } from './Stars'
import { ReviewComposer } from './ReviewComposer'
import { TasteMarkComposer } from './TasteMarkComposer'
import { useToast } from './Toast'

export function DetailPanel({ place, onClose }: { place: PlaceDetail; onClose: () => void }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { pushToast } = useToast()
  const [favorite, setFavorite] = useState(place.isFavorite)
  const [showReviewForm, setShowReviewForm] = useState(false)
  const [showTasteComposer, setShowTasteComposer] = useState(false)
  const [comment, setComment] = useState('')
  const [commentBusy, setCommentBusy] = useState(false)

  function requireLogin() {
    navigate(`/login?next=${encodeURIComponent(`/places/${place.id}`)}`)
  }

  async function refreshPlace() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['place', place.id] }),
      queryClient.invalidateQueries({ queryKey: ['places'] }),
      queryClient.invalidateQueries({ queryKey: ['contributions'] }),
      queryClient.invalidateQueries({ queryKey: ['me'] }),
    ])
    setShowReviewForm(false)
    setShowTasteComposer(false)
  }

  async function toggleFavorite() {
    if (!user) return requireLogin()
    try {
      if (favorite) await removeFavorite(place.id)
      else await addFavorite(place.id)
      setFavorite(!favorite)
      pushToast(favorite ? '已取消收藏' : '已加入收藏', 'success')
    } catch (error) {
      pushToast(error instanceof Error ? error.message : '收藏操作失败', 'error')
    }
  }

  async function sharePlace() {
    await navigator.clipboard.writeText(window.location.href)
    pushToast('地点链接已复制', 'success')
  }

  async function submitNewComment(event: React.FormEvent) {
    event.preventDefault()
    if (!user) return requireLogin()
    if (!comment.trim()) return
    setCommentBusy(true)
    try {
      const result = await submitComment(place.id, { content: comment.trim() })
      setComment('')
      await refreshPlace()
      if (result.comment.status === 'rejected') {
        pushToast(`评论未通过审核：${result.moderation.reason}`, 'error')
      } else {
        pushToast(
          result.comment.status === 'published' ? '评论已发布' : '评论已提交审核',
          'success',
        )
      }
    } catch (error) {
      pushToast(error instanceof Error ? error.message : '评论提交失败', 'error')
    } finally {
      setCommentBusy(false)
    }
  }

  async function flagPlace() {
    if (!user) return requireLogin()
    try {
      await reportContent({
        targetType: 'place',
        targetId: place.id,
        reason: 'false-info',
        details: '用户提交地点信息纠错',
      })
      pushToast('已提交纠错，管理员会尽快处理', 'success')
    } catch (error) {
      pushToast(error instanceof Error ? error.message : '纠错提交失败', 'error')
    }
  }

  return (
    <aside className="detail-panel" aria-label={place.name}>
      <div className="detail-panel__scroll">
        <div className="detail-hero">
          {place.coverUrl ? (
            <img src={assetUrl(place.coverUrl)} alt={place.name} />
          ) : (
            <div className={`detail-hero__fallback detail-hero__fallback--${place.category}`}>
              {place.name.slice(0, 1)}
            </div>
          )}
          <div className="detail-hero__shade" />
          <button type="button" className="detail-close" onClick={onClose} aria-label="关闭地点详情">
            <X size={19} />
          </button>
          <div className="detail-hero__copy">
            <span className="eyebrow-text">{categoryLabels[place.category]} · {place.address}</span>
            <h1>{place.name}</h1>
          </div>
        </div>

        <div className="detail-body">
          <div className="detail-summary">
            <div className="detail-score">
              <strong>{ratingText(place.rating)}</strong>
              <div>
                <Stars value={Math.round(place.rating)} />
                <small>{place.reviewCount} 条食客评价</small>
              </div>
            </div>
            <div className="detail-actions">
              <button type="button" className={favorite ? 'icon-button is-active' : 'icon-button'} onClick={toggleFavorite} aria-label="收藏">
                <Bookmark size={18} fill={favorite ? 'currentColor' : 'none'} />
              </button>
              <button type="button" className="icon-button" onClick={sharePlace} aria-label="分享">
                <Share2 size={18} />
              </button>
              <button type="button" className="icon-button" onClick={flagPlace} aria-label="纠错">
                <Flag size={17} />
              </button>
            </div>
          </div>

          <p className="detail-description">{place.description || '这位地点还没有简介，等你补充第一手体验。'}</p>
          <div className="detail-meta">
            <span><MapPin size={15} />{place.address}</span>
            <span>{formatPrice(place.reviews.find((review) => review.avgPrice)?.avgPrice)}</span>
          </div>

          <div className="taste-memory-chip-row">
            {place.myTasteMark ? (
              <div className="my-taste-chip">
                <span>{tasteFeelingLabels[place.myTasteMark.feeling]}</span>
                <small>{place.myTasteMark.visibility === 'private' ? '仅自己可见' : '公开印记'}</small>
              </div>
            ) : (
              <div className="my-taste-chip my-taste-chip--empty">
                <span>还没有你的味觉印记</span>
                <small>留下第一口记忆</small>
              </div>
            )}
          </div>

          <div className="detail-cta-row">
            <button type="button" className="button button--primary" onClick={() => user ? setShowTasteComposer((current) => !current) : requireLogin()}>
              <Stamp size={17} />
              {showTasteComposer ? '收起味觉印记' : place.myTasteMark ? '更新味觉印记' : '留下味觉印记'}
            </button>
            <button type="button" className="button button--ghost" onClick={() => user ? setShowReviewForm((current) => !current) : requireLogin()}>
              {showReviewForm ? '收起食评' : '写食评'}
            </button>
          </div>

          {showTasteComposer && <TasteMarkComposer placeId={place.id} existingMark={place.myTasteMark} onSuccess={refreshPlace} />}
          {showReviewForm && <ReviewComposer placeId={place.id} onSuccess={refreshPlace} />}

          <section className="detail-section taste-section">
            <div className="section-heading">
              <h2>这些舌头怎么记得它</h2>
              <span>{place.publicTasteMarks.length}</span>
            </div>
            {place.publicTasteMarks.length === 0 ? (
              <div className="empty-note">
                <Stamp size={18} />
                <span>还没有公开味觉印记，来盖下第一枚。</span>
              </div>
            ) : (
              <div className="place-taste-list">
                {place.publicTasteMarks.map((mark) => (
                  <article key={mark.id} className="place-taste-card">
                    <div className="place-taste-card__seal">{tasteFeelingLabels[mark.feeling]}</div>
                    <div className="place-taste-card__body">
                      <strong>{mark.user.displayName}</strong>
                      <div className="taste-tag-cloud taste-tag-cloud--readonly">
                        {mark.tasteTags.map((tag) => <span key={tag}>{tag}</span>)}
                      </div>
                      {mark.memory && <p>“{mark.memory}”</p>}
                      {mark.photoUrl && <img src={assetUrl(mark.photoUrl)} alt="味觉印记实拍" loading="lazy" />}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section className="detail-section">
            <div className="section-heading">
              <h2>食评</h2>
              <span>{place.reviews.length}</span>
            </div>
            {place.reviews.length === 0 ? (
              <div className="empty-note">
                <Star size={18} />
                <span>还没有公开评价，来做第一个分享的人。</span>
              </div>
            ) : (
              <div className="review-list">
                {place.reviews.map((review) => (
                  <article key={review.id} className="review-item">
                    <div className="review-item__head">
                      <span className="avatar">{initials(review.user.displayName)}</span>
                      <div>
                        <strong>{review.user.displayName}</strong>
                        <span>{formatDate(review.createdAt)} · {formatPrice(review.avgPrice)}</span>
                      </div>
                      <Stars value={review.rating} />
                    </div>
                    <p>{review.content}</p>
                    {review.recommendedDishes.length > 0 && (
                      <div className="dish-row">
                        {review.recommendedDishes.map((dish) => <span key={dish}>{dish}</span>)}
                      </div>
                    )}
                    {review.images.length > 0 && (
                      <div className="review-images">
                        {review.images.map((image) => (
                          <img key={image.id} src={assetUrl(image.publicUrl)} alt={`${place.name} 实拍`} loading="lazy" />
                        ))}
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>

          <section className="detail-section">
            <div className="section-heading">
              <h2>街坊补充</h2>
              <span>{place.comments.length}</span>
            </div>
            <div className="comment-list">
              {place.comments.map((item) => (
                <article key={item.id} className="comment-item">
                  <span className="avatar avatar--small">{initials(item.user.displayName)}</span>
                  <div>
                    <strong>{item.user.displayName}<small>{formatDate(item.createdAt)}</small></strong>
                    <p>{item.content}</p>
                  </div>
                </article>
              ))}
              {place.comments.length === 0 && <p className="empty-inline">还没有补充，来说一句实用信息。</p>}
            </div>
            <form className="comment-composer" onSubmit={submitNewComment}>
              <MessageCircle size={18} />
              <input
                value={comment}
                onChange={(event) => setComment(event.target.value)}
                placeholder={user ? '补充排队、停车或点单建议…' : '登录后参与评论'}
                onFocus={() => { if (!user) requireLogin() }}
                maxLength={500}
              />
              <button type="submit" className="button button--ink button--small" disabled={commentBusy}>
                {commentBusy ? '发送中' : '发送'}
              </button>
            </form>
          </section>
        </div>
      </div>
    </aside>
  )
}
