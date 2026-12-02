import { useState } from 'react'
import { ImagePlus } from 'lucide-react'
import { submitReview, uploadLocalImage } from '../lib/api'
import { useToast } from '../components/Toast'
import { Stars } from '../components/Stars'

export function ReviewComposer({ placeId, onSuccess }: { placeId: string; onSuccess: () => void }) {
  const [rating, setRating] = useState(5)
  const [content, setContent] = useState('')
  const [avgPrice, setAvgPrice] = useState('')
  const [dishes, setDishes] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const { pushToast } = useToast()

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (content.trim().length < 5) {
      pushToast('评价至少写 5 个字', 'error')
      return
    }
    setBusy(true)
    try {
      const result = await submitReview(placeId, {
        rating,
        content: content.trim(),
        avgPrice: avgPrice ? Number(avgPrice) : undefined,
        recommendedDishes: dishes
          .split(/[，,]/)
          .map((item) => item.trim())
          .filter(Boolean),
      })
      if (file && result.review.status !== 'rejected') {
        await uploadLocalImage(result.review.id, file)
      }
      if (result.review.status === 'rejected') {
        pushToast(`评价未通过审核：${result.moderation.reason}`, 'error')
      } else {
        pushToast(
          result.review.status === 'published' ? '评价已发布' : '评价已提交，审核通过后公开',
          'success',
        )
      }
      onSuccess()
    } catch (error) {
      pushToast(error instanceof Error ? error.message : '评价提交失败', 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="composer" onSubmit={handleSubmit}>
      <div className="composer__rating">
        <span>这次吃得怎么样？</span>
        <Stars value={rating} interactive onChange={setRating} />
      </div>
      <label className="field">
        <span>推荐理由</span>
        <textarea
          value={content}
          onChange={(event) => setContent(event.target.value)}
          placeholder="哪道菜值得点？什么时候去最舒服？"
          rows={4}
          maxLength={1000}
        />
      </label>
      <div className="form-grid form-grid--two">
        <label className="field">
          <span>人均价格</span>
          <input
            type="number"
            min="0"
            max="10000"
            value={avgPrice}
            onChange={(event) => setAvgPrice(event.target.value)}
            placeholder="例如 45"
          />
        </label>
        <label className="field">
          <span>推荐菜品</span>
          <input
            value={dishes}
            onChange={(event) => setDishes(event.target.value)}
            placeholder="片儿川，拌川"
          />
        </label>
      </div>
      <label className="upload-field">
        <ImagePlus size={18} />
        <span>{file ? file.name : '添加一张实拍图（可选，最多 8MB）'}</span>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(event) => setFile(event.target.files?.[0] ?? null)}
        />
      </label>
      <div className="composer__footer">
        <small>发布内容会经过规则与 AI 审核，首次贡献需人工复核。</small>
        <button type="submit" className="button button--primary" disabled={busy}>
          {busy ? '提交中…' : '提交评价'}
        </button>
      </div>
    </form>
  )
}
