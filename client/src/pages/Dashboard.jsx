import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import { Trophy, Users, Calendar, ChevronRight, Plus, BarChart3 } from 'lucide-react'
import PlayerAvatar from '../components/PlayerAvatar'

export default function Dashboard() {
  const [tournaments, setTournaments] = useState([])
  const [monthlyStats, setMonthlyStats] = useState([])
  const [players, setPlayers] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([
      api.getTournaments(),
      api.getMonthlyLeaderboard(new Date().getFullYear(), new Date().getMonth() + 1),
      api.getPlayers()
    ]).then(([t, m, p]) => {
      setTournaments(t)
      setMonthlyStats(m.stats || [])
      setPlayers(p)
      setLoading(false)
    }).catch(() => setLoading(false))
  }, [])

  const activeTournament = tournaments.find(t => t.status === 'active')
  const recentTournaments = tournaments.filter(t => t.status === 'finished').slice(0, 5)
  const tournamentsThisMonth = tournaments.filter(t => {
    const d = new Date(t.date)
    const now = new Date()
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && t.status === 'finished'
  }).length
  const monthlyLeader = monthlyStats[0]

  if (loading) return <div className="flex justify-center py-20"><div className="animate-spin w-8 h-8 border-2 border-primary border-t-transparent rounded-full" /></div>

  return (
    <div className="space-y-6">
      {/* Hero */}
      <div className="bg-gradient-to-r from-primary/20 to-accent/10 rounded-2xl p-6 md:p-8 border border-primary/30">
        <h1 className="text-2xl md:text-3xl font-bold mb-2">Bine ai venit la Padel Hub</h1>
        <p className="text-text-muted mb-4">Manager de turnee Americana pentru padel</p>
        <div className="flex flex-wrap gap-3">
          <Link to="/tournament/new" className="inline-flex items-center gap-2 bg-primary hover:bg-primary-dark text-bg font-semibold px-5 py-2.5 rounded-lg transition-colors no-underline">
            <Plus className="w-5 h-5" />
            Turneu Nou
          </Link>
          <Link to="/players" className="inline-flex items-center gap-2 bg-surface-light hover:bg-surface-lighter text-text font-semibold px-5 py-2.5 rounded-lg transition-colors no-underline">
            <Users className="w-5 h-5" />
            Jucători ({players.length})
          </Link>
        </div>
      </div>

      {/* Quick stats */}
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-surface rounded-xl p-4 border border-surface-lighter text-center">
          <p className="text-3xl font-black text-primary tabular-nums leading-none">{players.length}</p>
          <p className="text-xs text-text-muted mt-1.5 uppercase tracking-wider">Jucători</p>
        </div>
        <div className="bg-surface rounded-xl p-4 border border-surface-lighter text-center">
          <p className="text-3xl font-black text-accent tabular-nums leading-none">{tournamentsThisMonth}</p>
          <p className="text-xs text-text-muted mt-1.5 uppercase tracking-wider">Turnee/Lună</p>
        </div>
        <div className="bg-surface rounded-xl p-4 border border-surface-lighter text-center min-w-0">
          {monthlyLeader ? (
            <>
              <p className="text-base font-bold text-gold truncate leading-none mt-1">{monthlyLeader.name}</p>
              <p className="text-xs text-text-muted mt-1.5 uppercase tracking-wider">Lider Lunar</p>
            </>
          ) : (
            <>
              <p className="text-3xl font-black text-text-muted tabular-nums leading-none">—</p>
              <p className="text-xs text-text-muted mt-1.5 uppercase tracking-wider">Lider Lunar</p>
            </>
          )}
        </div>
      </div>

      {/* Active tournament banner */}
      {activeTournament && (
        <Link to={`/tournament/${activeTournament.id}`} className="block bg-accent/20 border border-accent/40 rounded-xl p-4 hover:bg-accent/30 transition-colors no-underline">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-accent rounded-xl flex items-center justify-center">
                <Trophy className="w-6 h-6 text-bg" />
              </div>
              <div>
                <p className="text-xs text-accent font-semibold uppercase tracking-wider">Turneu Activ</p>
                <p className="text-lg font-bold text-text">{activeTournament.name}</p>
              </div>
            </div>
            <ChevronRight className="w-6 h-6 text-accent" />
          </div>
        </Link>
      )}

      <div className="grid md:grid-cols-2 gap-6">
        {/* Monthly leaderboard preview */}
        <div className="bg-surface rounded-xl p-5 border border-surface-lighter">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-primary" />
              Clasament Lunar
            </h2>
            <Link to="/leaderboard/monthly" className="text-primary text-sm hover:underline no-underline">
              Vezi tot
            </Link>
          </div>
          {monthlyStats.length === 0 ? (
            <p className="text-text-muted text-sm">Niciun turneu finalizat luna aceasta</p>
          ) : (
            <div className="space-y-2">
              {monthlyStats.slice(0, 5).map((stat, idx) => (
                <div key={stat.player_id} className="flex items-center gap-3 py-2">
                  <span className={`w-6 text-center font-bold text-sm ${idx === 0 ? 'text-gold' : idx === 1 ? 'text-silver' : idx === 2 ? 'text-bronze' : 'text-text-muted'}`}>
                    {idx + 1}
                  </span>
                  <PlayerAvatar name={stat.name} size="sm" />
                  <span className="flex-1 font-medium text-sm">{stat.name}</span>
                  <span className="text-primary font-bold">{stat.total_points} pct</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent tournaments */}
        <div className="bg-surface rounded-xl p-5 border border-surface-lighter">
          <h2 className="text-lg font-bold flex items-center gap-2 mb-4">
            <Calendar className="w-5 h-5 text-accent" />
            Turnee Recente
          </h2>
          {recentTournaments.length === 0 ? (
            <p className="text-text-muted text-sm">Niciun turneu finalizat încă</p>
          ) : (
            <div className="space-y-2">
              {recentTournaments.map(t => (
                <Link key={t.id} to={`/tournament/${t.id}`} className="flex items-center justify-between py-2 px-3 rounded-lg hover:bg-surface-light transition-colors no-underline">
                  <div>
                    <p className="font-medium text-sm text-text">{t.name}</p>
                    <p className="text-xs text-text-muted">{new Date(t.date).toLocaleDateString('ro-RO')}</p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-text-muted" />
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
