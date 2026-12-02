import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, LocateFixed, MapPin, Search, Sparkles } from 'lucide-react'
import type { PlaceCategory } from '@foodmap/shared'
import { createPlace, searchPois } from '../../lib/api'
import { useAuth } from '../../lib/auth'
import { categoryLabels } from '../../lib/format'
import type { PlaceSummary, PoiResult } from '../../types'
import { AppHeader } from '../../components/AppHeader'
import { MapCanvas } from '../../components/MapCanvas'
import { useToast } from '../../components/Toast'

const categories: PlaceCategory[] = ['restaurant', 'snack', 'cafe', 'dessert']

export function SubmitPage() {
  const { user, isLoading } = useAuth()
  const navigate = useNavigate()
  const { pushToast } = useToast()
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<PoiResult[]>([])
  const [poiConfigured, setPoiConfigured] = useState(true)
  const [searchBusy, setSearchBusy] = useState(false)
  const [name, setName] = useState('')
  const [category, setCategory] = useState<PlaceCategory>('snack')
  const [address, setAddress] = useState('')
  const [description, setDescription] = useState('')
  const [longitude, setLongitude] = useState(120.1694)
  const [latitude, setLatitude] = useState(30.2451)
  const [source, setSource] = useState<'manual' | 'amap'>('manual')
  const [amapPoiId, setAmapPoiId] = useState<string | undefined>()
  const [busy, setBusy] = useState(false)
  const [submitted, setSubmitted] = useState<{ id: string; status: string; name: string } | null>(null)

  useEffect(() => {
    if (!isLoading && !user) navigate('/login?next=/submit')
  }, [isLoading, navigate, user])

  const pickedPlaces = useMemo<PlaceSummary[]>(
    () => [{
      id: 'picked-location',
      name: name || '待确认地点',
      category,
      address,
      description,
      longitude,
      latitude,
      rating: 0,
      reviewCount: 0,
      source,
      coverUrl: null,
    }],
    [address, category, description, latitude, longitude, name, source],
  )

  async function handlePoiSearch(event: React.FormEvent) {
    event.preventDefault()
    if (!query.trim()) return
    setSearchBusy(true)
    try {
      const response = await searchPois(query.trim())
      setResults(response.results)
      setPoiConfigured(response.configured)
      if (!response.configured) pushToast('尚未配置高德 Web 服务 Key，可直接在地图上手动选点', 'info')
    } catch (error) {
      pushToast(error instanceof Error ? error.message : '高德搜索失败', 'error')
    } finally {
      setSearchBusy(false)
    }
  }

  function choosePoi(poi: PoiResult) {
    setName(poi.name)
    setAddress(poi.address)
    setLongitude(poi.longitude)
    setLatitude(poi.latitude)
    setSource('amap')
    setAmapPoiId(poi.id)
    if (poi.category === 'restaurant' || poi.category === 'snack' || poi.category === 'cafe' || poi.category === 'dessert') {
      setCategory(poi.category)
    }
    setResults([])
  }

  function pickOnMap(lng: number, lat: number) {
    setLongitude(lng)
    setLatitude(lat)
    setSource('manual')
    setAmapPoiId(undefined)
    pushToast('已记录地图选点位置', 'info')
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    try {
      const response = await createPlace({
        name,
        category,
        address,
        description,
        longitude,
        latitude,
        source,
        ...(amapPoiId ? { amapPoiId } : {}),
      })
      setSubmitted(response.place)
    } catch (error) {
      pushToast(error instanceof Error ? error.message : '地点提交失败', 'error')
    } finally {
      setBusy(false)
    }
  }

  if (submitted) {
    return (
      <div className="page-shell">
        <AppHeader variant="solid" />
        <main className="success-page">
          <div className="success-card">
            <CheckCircle2 size={46} />
            <span className="section-kicker">提交成功</span>
            <h1>{submitted.name}</h1>
            <p>地点已经进入审核队列。管理员确认信息后，它会出现在杭州地图上。</p>
            <div className="success-card__status">当前状态：{submitted.status === 'pending' ? '等待审核' : submitted.status}</div>
            <div className="success-card__actions">
              <button type="button" className="button button--primary" onClick={() => navigate('/')}>回到地图</button>
              <button type="button" className="button button--ghost" onClick={() => {
                setSubmitted(null)
                setName('')
                setAddress('')
                setDescription('')
              }}>继续分享</button>
            </div>
          </div>
        </main>
      </div>
    )
  }

  return (
    <div className="page-shell">
      <AppHeader variant="solid" />
      <main className="submit-page">
        <section className="submit-copy">
          <button type="button" className="text-button" onClick={() => navigate(-1)}><ArrowLeft size={16} /> 返回</button>
          <span className="section-kicker">分享一个杭州地点</span>
          <h1>先找到它，再把它写进地图。</h1>
          <p>优先搜索高德已有地点，减少重复。高德没有收录的小店，可以直接在右侧地图点选位置。</p>
        </section>

        <section className="submit-workbench">
          <form className="submit-form" onSubmit={handleSubmit}>
            <div className="form-section">
              <div className="form-section__heading">
                <span>01</span>
                <div><strong>搜索已有地点</strong><small>高德搜索只是辅助，最终资料由你确认</small></div>
              </div>
              <div className="poi-search">
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="例如：方老大面、定胜糕、河坊街咖啡"
                />
                <button type="button" className="button button--ink" onClick={handlePoiSearch} disabled={searchBusy}>
                  <Search size={17} /> {searchBusy ? '搜索中' : '搜索'}
                </button>
              </div>
              {!poiConfigured && (
                <div className="inline-note"><Sparkles size={16} /> 当前未配置高德搜索，请直接在地图上手动选点。</div>
              )}
              {results.length > 0 && (
                <div className="poi-results">
                  {results.map((poi) => (
                    <button key={poi.id} type="button" onClick={() => choosePoi(poi)}>
                      <MapPin size={16} />
                      <span><strong>{poi.name}</strong><small>{poi.address}</small></span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="form-section">
              <div className="form-section__heading">
                <span>02</span>
                <div><strong>确认地点资料</strong><small>店名、地址和位置会公开显示</small></div>
              </div>
              <label className="field">
                <span>店名</span>
                <input value={name} onChange={(event) => setName(event.target.value)} placeholder="这家店叫什么" required maxLength={80} />
              </label>
              <div className="field">
                <span>分类</span>
                <div className="choice-row">
                  {categories.map((value) => (
                    <button key={value} type="button" className={category === value ? 'choice-chip is-active' : 'choice-chip'} onClick={() => setCategory(value)}>
                      {categoryLabels[value]}
                    </button>
                  ))}
                </div>
              </div>
              <label className="field">
                <span>地址</span>
                <input value={address} onChange={(event) => setAddress(event.target.value)} placeholder="上城区中山南路…" required maxLength={160} />
              </label>
              <label className="field">
                <span>一句话推荐</span>
                <textarea value={description} onChange={(event) => setDescription(event.target.value)} placeholder="为什么值得去？哪道菜最推荐？" rows={3} maxLength={500} />
              </label>
            </div>

            <div className="form-section">
              <div className="form-section__heading">
                <span>03</span>
                <div><strong>确认地图位置</strong><small>右侧点击地图即可调整</small></div>
              </div>
              <div className="coordinate-card">
                <LocateFixed size={18} />
                <div><strong>{longitude.toFixed(6)}, {latitude.toFixed(6)}</strong><small>{source === 'amap' ? '来自高德地点' : '手动选点'}</small></div>
              </div>
              <button type="submit" className="button button--primary button--wide" disabled={busy}>
                {busy ? '提交中…' : '提交地点审核'}
              </button>
            </div>
          </form>

          <div className="location-map">
            <MapCanvas places={pickedPlaces} selectedId="picked-location" onMapClick={pickOnMap} />
            <div className="location-map__hint">点击地图选择位置</div>
          </div>
        </section>
      </main>
    </div>
  )
}

