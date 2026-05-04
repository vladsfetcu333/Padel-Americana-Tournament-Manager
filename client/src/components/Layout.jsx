import { Outlet, Link, useLocation } from 'react-router-dom'
import { Home, Users, Trophy, BarChart3, Plus } from 'lucide-react'

const navItems = [
  { path: '/', label: 'Acasă', icon: Home },
  { path: '/players', label: 'Jucători', icon: Users },
  { path: '/tournament/new', label: 'Turneu Nou', icon: Plus },
  { path: '/leaderboard/monthly', label: 'Clasament', icon: BarChart3 },
]

export default function Layout() {
  const location = useLocation()

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="bg-surface border-b border-surface-lighter">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3 no-underline">
            <div className="w-10 h-10 bg-primary rounded-lg flex items-center justify-center">
              <Trophy className="w-6 h-6 text-bg" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-text m-0 leading-tight">Padel Hub</h1>
              <p className="text-xs text-text-muted m-0">Americana Tournament Manager</p>
            </div>
          </Link>

          {/* Desktop nav */}
          <nav className="hidden md:flex items-center gap-1">
            {navItems.map(item => {
              const Icon = item.icon
              const isActive = location.pathname === item.path
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors no-underline ${
                    isActive
                      ? 'bg-primary/20 text-primary'
                      : 'text-text-muted hover:text-text hover:bg-surface-light'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </Link>
              )
            })}
          </nav>
        </div>
      </header>

      {/* Main content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-6">
        <Outlet />
      </main>

      {/* Mobile bottom nav */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-surface border-t border-surface-lighter z-50">
        <div className="flex justify-around py-2">
          {navItems.map(item => {
            const Icon = item.icon
            const isActive = location.pathname === item.path
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`flex flex-col items-center gap-1 px-3 py-1 text-xs no-underline ${
                  isActive ? 'text-primary' : 'text-text-muted'
                }`}
              >
                <Icon className="w-5 h-5" />
                {item.label}
              </Link>
            )
          })}
        </div>
      </nav>

      {/* Spacer for mobile nav */}
      <div className="md:hidden h-16" />
    </div>
  )
}
