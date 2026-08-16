import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from './AuthContext'

const menus = {
  admin: [
    ['Homepage', '/app'],
    ['School Administration', '/app/admin'],
    ['Community', '/app/community'],
    ['Profile & Security', '/app/profile']
  ],
  teacher: [
    ['Homepage', '/app'],
    ['Teaching Workspace', '/app/teacher'],
    ['Community', '/app/community'],
    ['Profile & Security', '/app/profile']
  ],
  parent: [
    ['Homepage', '/app'],
    ['My Family', '/app/parent'],
    ['Community', '/app/community'],
    ['Profile & Security', '/app/profile']
  ],
  member: [
    ['Homepage', '/app'],
    ['My Family', '/app/parent'],
    ['Community', '/app/community'],
    ['Profile & Security', '/app/profile']
  ],
  student: [
    ['Homepage', '/app'],
    ['My Learning', '/app/student'],
    ['Community', '/app/community'],
    ['Profile & Security', '/app/profile']
  ]
}

export default function Layout() {
  const { session, logout } = useAuth()
  const items = menus[session.user.role] || menus.member
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-home-title">Home</div>
        <NavLink to="/" className="brand brand-light">
          <span className="brand-mark">B</span>
          <span><strong>Balalahari</strong><small>School Community</small></span>
        </NavLink>
        <div className="school-chip">
          <span>Current school</span>
          <strong>{session.school.branch_name || session.school.name}</strong>
        </div>
        <nav>
          {items.map(([label, path]) => (
            <NavLink key={path} to={path} end={path === '/app'}>{label}</NavLink>
          ))}
        </nav>
        <button className="ghost-button sidebar-logout" onClick={logout}>Sign out</button>
      </aside>
      <main className="workspace">
        <header className="topbar">
          <div>
            <span className="eyebrow">{session.school.name}</span>
            <h2>{session.user.first_name} {session.user.last_name}</h2>
          </div>
          <span className="role-badge">{session.user.role}</span>
        </header>
        <Outlet />
      </main>
    </div>
  )
}
