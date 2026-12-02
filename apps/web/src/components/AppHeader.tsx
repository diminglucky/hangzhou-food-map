import { Link, NavLink, useNavigate } from 'react-router-dom'
import { LogOut, MapPinned, Plus, ShieldCheck, UserRound } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { Brand } from './Brand'

export function AppHeader({ variant = 'transparent' }: { variant?: 'transparent' | 'solid' }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  async function handleLogout() {
    await logout()
    navigate('/')
  }

  return (
    <header className={`app-header app-header--${variant}`}>
      <Brand />
      <nav className="main-nav" aria-label="主要导航">
        <NavLink to="/" end>
          <MapPinned size={17} />
          探索地图
        </NavLink>
        <NavLink to="/submit">
          <Plus size={17} />
          分享地点
        </NavLink>
        {user && (
          <NavLink to="/profile">
            <UserRound size={17} />
            味觉档案
          </NavLink>
        )}
        {user && (user.role === 'admin' || user.role === 'moderator') && (
          <NavLink to="/admin">
            <ShieldCheck size={17} />
            审核台
          </NavLink>
        )}
      </nav>
      <div className="header-account">
        {user ? (
          <>
            <Link to="/profile" className="account-chip">
              <span>{user.displayName.slice(0, 1)}</span>
              {user.displayName}
            </Link>
            <button type="button" className="icon-button" onClick={handleLogout} aria-label="退出登录">
              <LogOut size={17} />
            </button>
          </>
        ) : (
          <Link to="/login" className="button button--ink button--small">
            登录
          </Link>
        )}
      </div>
    </header>
  )
}
