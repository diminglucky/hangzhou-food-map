import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, LockKeyhole, Mail, UserRound } from 'lucide-react'
import { Brand } from '../../components/Brand'
import { useAuth } from '../../lib/auth'
import { useToast } from '../../components/Toast'

export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const { login, register } = useAuth()
  const { pushToast } = useToast()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const next = params.get('next') || '/'

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      if (mode === 'login') await login({ email, password })
      else await register({ email, password, displayName })
      pushToast(mode === 'login' ? '欢迎回来' : '账号创建成功', 'success')
      navigate(next)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '提交失败，请稍后重试')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth-page">
      <section className="auth-story">
        <div className="auth-story__top">
          <Brand />
          <Link to="/" className="text-button text-button--light"><ArrowLeft size={16} /> 返回地图</Link>
        </div>
        <div className="auth-story__copy">
          <span className="section-kicker section-kicker--light">一座城的味觉记忆</span>
          <h1>把值得再去的店，留在杭州的地图上。</h1>
          <p>游客可以直接浏览。登录后，分享地点、写下真实评价，也可以给街坊补充一条有用信息。</p>
        </div>
        <div className="auth-story__footer">
          <span>楼外楼 · 方老大面 · 游埠豆浆</span>
          <span>HANGZHOU · 120.16°E</span>
        </div>
      </section>

      <section className="auth-form-wrap">
        <div className="auth-form-card">
          <span className="section-kicker">{mode === 'login' ? '邮箱登录' : '创建账号'}</span>
          <h2>{mode === 'login' ? '继续你的杭州食单' : '成为杭州食单的贡献者'}</h2>
          <p className="auth-form-card__intro">
            {mode === 'login' ? '登录后才能发布地点、评价和评论。' : '首版使用邮箱注册，手机号登录后续接入。'}
          </p>

          <form className="auth-form" onSubmit={handleSubmit}>
            {mode === 'register' && (
              <label className="field field--icon">
                <span>昵称</span>
                <div><UserRound size={18} /><input value={displayName} onChange={(event) => setDisplayName(event.target.value)} placeholder="例如：西湖边走边吃" required minLength={2} maxLength={24} /></div>
              </label>
            )}
            <label className="field field--icon">
              <span>邮箱</span>
              <div><Mail size={18} /><input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" required autoComplete="email" /></div>
            </label>
            <label className="field field--icon">
              <span>密码</span>
              <div><LockKeyhole size={18} /><input type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="至少 8 位" required minLength={8} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} /></div>
            </label>
            {error && <div className="form-error">{error}</div>}
            <button type="submit" className="button button--primary button--wide" disabled={busy}>
              {busy ? '处理中…' : mode === 'login' ? '登录' : '注册并登录'}
              {!busy && <ArrowRight size={17} />}
            </button>
          </form>

          <div className="auth-switch">
            {mode === 'login' ? (
              <>还没有账号？<Link to={`/register?next=${encodeURIComponent(next)}`}>邮箱注册</Link></>
            ) : (
              <>已经有账号？<Link to={`/login?next=${encodeURIComponent(next)}`}>直接登录</Link></>
            )}
          </div>
        </div>
      </section>
    </div>
  )
}
