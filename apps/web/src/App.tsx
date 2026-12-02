import { Link, Route, Routes } from 'react-router-dom'
import { MapPage } from './features/map/MapPage'
import { AuthPage } from './features/auth/AuthPage'
import { SubmitPage } from './features/submit/SubmitPage'
import { ProfilePage } from './features/profile/ProfilePage'
import { AdminPage } from './features/admin/AdminPage'
import { FoodiePage } from './features/map/FoodiePage'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<MapPage />} />
      <Route path="/places/:id" element={<MapPage />} />
      <Route path="/foodies/:userId" element={<FoodiePage />} />
      <Route path="/login" element={<AuthPage mode="login" />} />
      <Route path="/register" element={<AuthPage mode="register" />} />
      <Route path="/submit" element={<SubmitPage />} />
      <Route path="/profile" element={<ProfilePage />} />
      <Route path="/admin" element={<AdminPage />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}

function NotFound() {
  return (
    <main className="success-page">
      <div className="success-card">
        <span className="section-kicker">404</span>
        <h1>这条巷子没有找到</h1>
        <p>页面可能已经移动，回到地图继续找杭州好吃的。</p>
        <Link to="/" className="button button--primary">回到地图</Link>
      </div>
    </main>
  )
}
