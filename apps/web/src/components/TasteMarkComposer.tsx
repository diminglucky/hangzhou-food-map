import { useState } from 'react'
import { Camera, Eye, EyeOff, Sparkles } from 'lucide-react'
import { tasteFeelings, tasteTagPalette, type TasteFeeling, type TasteMarkVisibility } from '@foodmap/shared'
import { deleteTasteMark, saveTasteMark, uploadTasteMarkPhoto } from '../lib/api'
import { tasteFeelingLabels } from '../lib/format'
import type { TasteMark } from '../types'
import { useToast } from './Toast'

const feelingCopy: Record<TasteFeeling, string> = {
  want_to_try: '先存进待探索清单',
  worth_trip: '愿意为它跨区',
  revisit: '日常还会回来',
  inner_circle: '只想带熟人',
  not_for_me: '这是我的避雷',
}

export function TasteMarkComposer({ placeId, existingMark, onSuccess }: { placeId: string; existingMark: TasteMark | null; onSuccess: () => void }) {
  const [feeling, setFeeling] = useState<TasteFeeling>(existingMark?.feeling ?? 'worth_trip')
  const [tags, setTags] = useState<string[]>(existingMark?.tasteTags ?? [])
  const [memory, setMemory] = useState(existingMark?.memory ?? '')
  const [visibility, setVisibility] = useState<TasteMarkVisibility>(existingMark?.visibility ?? 'public')
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const { pushToast } = useToast()

  function toggleTag(tag: string) {
    setTags((current) => {
      if (current.includes(tag)) return current.filter((item) => item !== tag)
      if (current.length >= 3) {
        pushToast('最多选择 3 个味觉标签', 'info')
        return current
      }
      return [...current, tag]
    })
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (tags.length === 0) {
      pushToast('至少选择一个味觉标签', 'error')
      return
    }
    setBusy(true)
    try {
      const result = await saveTasteMark(placeId, { feeling, tasteTags: tags, memory, visibility })
      if (file) await uploadTasteMarkPhoto(result.mark.id, file)
      if (result.mark.status === 'rejected') {
        pushToast(`这枚印记未通过审核：${result.moderation.reason}`, 'error')
      } else {
        pushToast(result.mark.status === 'published' ? (visibility === 'public' ? '味觉印记已公开' : '私密印记已保存') : '印记已提交审核', 'success')
      }
      onSuccess()
    } catch (error) {
      pushToast(error instanceof Error ? error.message : '味觉印记保存失败', 'error')
    } finally {
      setBusy(false)
    }
  }

  async function handleDelete() {
    if (!existingMark) return
    if (!window.confirm('删除这枚味觉印记？删除后无法恢复。')) return
    setDeleting(true)
    try {
      await deleteTasteMark(existingMark.id)
      pushToast('味觉印记已删除', 'success')
      onSuccess()
    } catch (error) {
      pushToast(error instanceof Error ? error.message : '删除失败', 'error')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <form className="taste-composer" onSubmit={handleSubmit}>
      <div className="taste-composer__intro">
        <span className="taste-seal-mini">味</span>
        <div><strong>这一口，你想怎么记住？</strong><small>不是打卡。选一枚属于你的味觉印章。</small></div>
      </div>
      <div className="feeling-grid">
        {tasteFeelings.map((value) => (
          <button key={value} type="button" className={feeling === value ? `feeling-option feeling-option--${value} is-active` : `feeling-option feeling-option--${value}`} onClick={() => setFeeling(value)}>
            <strong>{tasteFeelingLabels[value]}</strong><small>{feelingCopy[value]}</small>
          </button>
        ))}
      </div>
      <div className="taste-tag-block">
        <span>选 1–3 个味觉标签 <small>{tags.length}/3</small></span>
        <div className="taste-tag-cloud">
          {tasteTagPalette.map((tag) => (
            <button key={tag} type="button" className={tags.includes(tag) ? 'taste-tag is-active' : 'taste-tag'} onClick={() => toggleTag(tag)}>{tag}</button>
          ))}
        </div>
      </div>
      <label className="field">
        <span>这一口的记忆</span>
        <textarea value={memory} onChange={(event) => setMemory(event.target.value)} rows={3} maxLength={280} placeholder="例如：加班后一个人来吃，锅气把整条街都点亮了。" />
      </label>
      <div className="taste-composer__bottom">
        <label className="upload-field upload-field--compact">
          <Camera size={17} /><span>{file ? file.name : '加一张实拍'}</span>
          <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
        </label>
        <button type="button" className={visibility === 'public' ? 'visibility-toggle is-public' : 'visibility-toggle'} onClick={() => setVisibility((current) => current === 'public' ? 'private' : 'public')}>
          {visibility === 'public' ? <Eye size={16} /> : <EyeOff size={16} />}{visibility === 'public' ? '公开' : '仅自己'}
        </button>
      </div>
      <div className="taste-composer__footer">
        <span><Sparkles size={14} /> 公开印记会经过内容审核</span>
        <div className="taste-composer__footer-actions">
          {existingMark && (
            <button type="button" className="text-button text-button--danger" onClick={handleDelete} disabled={deleting || busy}>
              {deleting ? '删除中…' : '删除印记'}
            </button>
          )}
          <button type="submit" className="button button--primary" disabled={busy || deleting}>{busy ? '盖印中…' : existingMark ? '更新这枚印记' : '盖下这枚印记'}</button>
        </div>
      </div>
    </form>
  )
}
