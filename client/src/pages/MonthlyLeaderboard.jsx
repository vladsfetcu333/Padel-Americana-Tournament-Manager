import { useState, useEffect } from 'react'
import { api } from '../api'
import { BarChart3, ChevronLeft, ChevronRight, Printer } from 'lucide-react'
import PlayerAvatar from '../components/PlayerAvatar'

const MONTH_NAMES = [
  'Ianuarie', 'Februarie', 'Martie', 'Aprilie', 'Mai', 'Iunie',
  'Iulie', 'August', 'Septembrie', 'Octombrie', 'Noiembrie', 'Decembrie'
]

export default function MonthlyLeaderboard() {
  const now = new Date()
  const [year, setYear] = useState(now.getFullYear())
  const [month, setMonth] = useState(now.getMonth() + 1)
  const [stats, setStats] = useState([])
  const [availableMonths, setAvailableMonths] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.getAvailableMonths().then(setAvailableMonths).catch(() => {})
  }, [])

  useEffect(() => {
    setLoading(true)
    api.getMonthlyLeaderboard(year, month).then(data => {
      setStats(data.stats || [])
      setLoading(false)
    }).catch(() => setLoading(false))
  }, [year, month])

  const prevMonth = () => {
    if (month === 1) { setMonth(12); setYear(y => y - 1) }
    else setMonth(m => m - 1)
  }

  const nextMonth = () => {
    if (month === 12) { setMonth(1); setYear(y => y + 1) }
    else setMonth(m => m + 1)
  }

  const printLeaderboard = () => {
    window.print()
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold flex items-center gap-3">
          <BarChart3 className="w-7 h-7 text-primary" />
          Clasament Lunar
        </h1>
        <button
          onClick={printLeaderboard}
          className="inline-flex items-center gap-2 bg-surface-light hover:bg-surface-lighter text-text px-4 py-2 rounded-lg text-sm transition-colors print:hidden"
        >
          <Printer className="w-4 h-4" />
          Printează
        </button>
      </div>

      {/* Month selector */}
      <div className="flex items-center justify-center gap-4 print:hidden">
        <button onClick={prevMonth} className="p-2 rounded-lg hover:bg-surface-light transition-colors">
          <ChevronLeft className="w-5 h-5" />
        </button>
        <h2 className="text-xl font-semibold min-w-[200px] text-center">
          {MONTH_NAMES[month - 1]} {year}
        </h2>
        <button onClick={nextMonth} className="p-2 rounded-lg hover:bg-surface-light transition-colors">
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>

      {/* Archive quick links */}
      {availableMonths.length > 0 && (
        <div className="flex flex-wrap gap-2 justify-center print:hidden">
          {availableMonths.map(m => (
            <button
              key={`${m.year}-${m.month}`}
              onClick={() => { setYear(m.year); setMonth(m.month) }}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                m.year === year && m.month === month
                  ? 'bg-primary text-bg'
                  : 'bg-surface-light hover:bg-surface-lighter text-text-muted'
              }`}
            >
              {MONTH_NAMES[m.month - 1].slice(0, 3)} {m.year}
            </button>
          ))}
        </div>
      )}

      {/* Leaderboard table */}
      {loading ? (
        <div className="flex justify-center py-10"><div className="animate-spin w-8 h-8 border-2 border-primary border-t-transparent rounded-full" /></div>
      ) : stats.length === 0 ? (
        <div className="bg-surface rounded-xl p-10 text-center border border-surface-lighter">
          <BarChart3 className="w-12 h-12 text-text-muted mx-auto mb-3" />
          <p className="text-text-muted">Niciun turneu finalizat în {MONTH_NAMES[month - 1]} {year}</p>
        </div>
      ) : (
        <div className="bg-surface rounded-xl border border-surface-lighter overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[480px]">
              <thead>
                <tr className="bg-surface-light text-text-muted text-xs uppercase tracking-wider">
                  <th className="px-3 py-3 text-center w-10">#</th>
                  <th className="px-3 py-3 text-left">Jucător</th>
                  <th className="px-2 py-3 text-center w-12" title="Turnee">T</th>
                  <th className="px-2 py-3 text-center w-12" title="Victorii">V</th>
                  <th className="px-2 py-3 text-center w-14" title="Game-uri Câștigate">GC</th>
                  <th className="px-2 py-3 text-center w-14" title="Game-uri Pierdute">GP</th>
                  <th className="px-3 py-3 text-center w-16">Pct</th>
                </tr>
              </thead>
              <tbody>
                {stats.map((stat, idx) => (
                  <tr
                    key={stat.player_id}
                    className={`border-t border-surface-lighter ${idx < 3 ? 'bg-surface-light/40' : ''}`}
                  >
                    <td className={`px-3 py-3 text-center font-bold ${
                      idx === 0 ? 'text-gold' : idx === 1 ? 'text-silver' : idx === 2 ? 'text-bronze' : 'text-text-muted'
                    }`}>
                      {idx + 1}
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2 min-w-0">
                        <PlayerAvatar name={stat.name} size="sm" />
                        <span className="font-medium truncate">{stat.name}</span>
                      </div>
                    </td>
                    <td className="px-2 py-3 text-center text-text-muted">{stat.tournaments_played}</td>
                    <td className="px-2 py-3 text-center text-text-muted">{stat.wins}</td>
                    <td className="px-2 py-3 text-center text-text-muted">{stat.total_games_won}</td>
                    <td className="px-2 py-3 text-center text-text-muted">{stat.total_games_lost}</td>
                    <td className="px-3 py-3 text-center font-bold text-primary">{stat.total_points}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Legend */}
          <div className="px-5 py-2 bg-surface-light text-text-muted text-xs border-t border-surface-lighter">
            T = Turnee · V = Victorii · GC = Game-uri Câștigate · GP = Game-uri Pierdute · Pct = Puncte
          </div>
        </div>
      )}
    </div>
  )
}
