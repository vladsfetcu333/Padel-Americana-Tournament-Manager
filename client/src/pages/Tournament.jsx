import { useState, useEffect, useCallback } from 'react'
import { useParams, Link } from 'react-router-dom'
import { api } from '../api'
import socket from '../socket'
import { Trophy, Play, SkipForward, Flag, Monitor, ChevronDown, ChevronUp } from 'lucide-react'
import PlayerAvatar from '../components/PlayerAvatar'

export default function Tournament() {
  const { id } = useParams()
  const [tournament, setTournament] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [expandedRound, setExpandedRound] = useState(null)
  const [scores, setScores] = useState({})
  const [submitting, setSubmitting] = useState(false)

  const load = useCallback(() => {
    api.getTournament(id).then(t => {
      setTournament(t)
      setLoading(false)
      // Auto-expand the latest active/pending round
      const activeRound = t.rounds?.find(r => r.status === 'active') || t.rounds?.[t.rounds.length - 1]
      if (activeRound) setExpandedRound(activeRound.round_number)
    }).catch(err => { setError(err.message); setLoading(false) })
  }, [id])

  useEffect(() => {
    load()
    socket.on('tournament:updated', (data) => {
      if (data.tournamentId == id) load()
    })
    return () => { socket.off('tournament:updated') }
  }, [id, load])

  const startTournament = async () => {
    try {
      await api.startTournament(id)
      load()
    } catch (err) { setError(err.message) }
  }

  const nextRound = async () => {
    try {
      await api.nextRound(id)
      load()
    } catch (err) { setError(err.message) }
  }

  const finishTournament = async () => {
    if (!confirm('Ești sigur că vrei să finalizezi turneul?')) return
    try {
      await api.finishTournament(id)
      load()
    } catch (err) { setError(err.message) }
  }

  const submitScore = async (matchId) => {
    const s = scores[matchId]
    if (s?.team1 === undefined || s?.team2 === undefined) return
    setSubmitting(true)
    try {
      await api.submitScore(matchId, parseInt(s.team1), parseInt(s.team2))
      setScores(prev => { const next = {...prev}; delete next[matchId]; return next })
      load()
    } catch (err) { setError(err.message) }
    setSubmitting(false)
  }

  if (loading) return <div className="flex justify-center py-20"><div className="animate-spin w-8 h-8 border-2 border-primary border-t-transparent rounded-full" /></div>
  if (!tournament) return <p className="text-center text-danger py-10">{error || 'Turneu negăsit'}</p>

  const currentRound = tournament.rounds?.length > 0
    ? tournament.rounds[tournament.rounds.length - 1]
    : null
  const completedRounds = tournament.rounds?.filter(r => r.status === 'completed').length || 0
  const isFinished = tournament.status === 'finished'
  const isPending = tournament.status === 'pending'

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className={`text-xs font-bold px-2 py-0.5 rounded ${
              isFinished ? 'bg-text-muted/20 text-text-muted' : isPending ? 'bg-accent/20 text-accent' : 'bg-primary/20 text-primary'
            }`}>
              {isFinished ? 'FINALIZAT' : isPending ? 'ÎN AȘTEPTARE' : 'ACTIV'}
            </span>
          </div>
          <h1 className="text-2xl font-bold">{tournament.name}</h1>
          <p className="text-text-muted text-sm">{new Date(tournament.date).toLocaleDateString('ro-RO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          {!isFinished && (
            <Link
              to={`/cast/${id}`}
              target="_blank"
              className="inline-flex items-center gap-2 bg-surface-light hover:bg-surface-lighter text-text px-4 py-2 rounded-lg text-sm transition-colors no-underline"
            >
              <Monitor className="w-4 h-4" />
              Ecran TV
            </Link>
          )}
          {isPending && (
            <button onClick={startTournament} className="inline-flex items-center gap-2 bg-primary hover:bg-primary-dark text-bg font-semibold px-4 py-2 rounded-lg transition-colors">
              <Play className="w-4 h-4" />
              Pornește Turneul
            </button>
          )}
          {tournament.status === 'active' && currentRound?.status === 'completed' && completedRounds < tournament.rounds_total && (
            <button onClick={nextRound} className="inline-flex items-center gap-2 bg-primary hover:bg-primary-dark text-bg font-semibold px-4 py-2 rounded-lg transition-colors">
              <SkipForward className="w-4 h-4" />
              Runda Următoare
            </button>
          )}
          {tournament.status === 'active' && (
            <button onClick={finishTournament} className="inline-flex items-center gap-2 bg-danger/80 hover:bg-danger text-white font-semibold px-4 py-2 rounded-lg transition-colors">
              <Flag className="w-4 h-4" />
              Finalizează
            </button>
          )}
        </div>
      </div>

      {error && <p className="text-danger text-sm bg-danger/10 border border-danger/30 px-4 py-2 rounded-lg">{error}</p>}

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Rounds */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-lg">Runde ({completedRounds}/{tournament.rounds_total})</h2>
            <span className="text-xs text-text-muted">
              {Math.round((completedRounds / tournament.rounds_total) * 100)}% complet
            </span>
          </div>
          <div className="h-2 bg-surface rounded-full overflow-hidden">
            <div
              className="h-full bg-primary transition-all duration-500"
              style={{ width: `${Math.min(100, (completedRounds / tournament.rounds_total) * 100)}%` }}
            />
          </div>

          {tournament.rounds?.length === 0 && isPending && (
            <div className="bg-surface rounded-xl p-8 text-center border border-surface-lighter">
              <Trophy className="w-12 h-12 text-primary mx-auto mb-3" />
              <p className="text-text-muted">Pornește turneul pentru a genera prima rundă</p>
            </div>
          )}

          {tournament.rounds?.map(round => {
            const isExpanded = expandedRound === round.round_number
            return (
              <div key={round.id} className="bg-surface rounded-xl border border-surface-lighter overflow-hidden">
                <button
                  onClick={() => setExpandedRound(isExpanded ? null : round.round_number)}
                  className="w-full flex items-center justify-between px-5 py-3 hover:bg-surface-light transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <span className={`text-xs font-bold px-2 py-0.5 rounded ${
                      round.status === 'completed' ? 'bg-primary/20 text-primary' : round.status === 'active' ? 'bg-accent/20 text-accent' : 'bg-surface-lighter text-text-muted'
                    }`}>
                      {round.status === 'completed' ? 'COMPLET' : round.status === 'active' ? 'ACTIV' : 'AȘTEPTARE'}
                    </span>
                    <span className="font-semibold">Runda {round.round_number}</span>
                  </div>
                  {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>

                {isExpanded && (
                  <div className="px-5 pb-4 space-y-3">
                    {/* Sitting-out players for this round */}
                    {(() => {
                      const playingIds = new Set()
                      round.matches?.forEach(m => {
                        playingIds.add(m.team1_player1); playingIds.add(m.team1_player2)
                        playingIds.add(m.team2_player1); playingIds.add(m.team2_player2)
                      })
                      const resting = tournament.players?.filter(p => !playingIds.has(p.player_id)) || []
                      if (resting.length === 0) return null
                      return (
                        <div className="bg-surface-light/50 border border-surface-lighter rounded-lg px-4 py-2.5 flex items-center gap-3 flex-wrap">
                          <span className="text-xs font-semibold uppercase tracking-wider text-accent shrink-0">Pauză</span>
                          <div className="flex items-center gap-2 flex-wrap">
                            {resting.map(p => (
                              <span key={p.player_id} className="flex items-center gap-1.5 bg-surface rounded-full pl-1 pr-3 py-0.5">
                                <PlayerAvatar name={p.name} size="sm" />
                                <span className="text-sm">{p.name}</span>
                              </span>
                            ))}
                          </div>
                        </div>
                      )
                    })()}

                    {round.matches?.map(match => {
                      const hasScore = match.score_team1 !== null
                      const scoreKey = match.id
                      const localScore = scores[scoreKey]
                      const team1Won = hasScore && match.score_team1 > match.score_team2
                      const team2Won = hasScore && match.score_team2 > match.score_team1

                      return (
                        <div key={match.id} className="bg-surface-light rounded-lg p-4">
                          <p className="text-xs text-text-muted mb-3 font-medium">Teren {match.court_number}</p>

                          <div className="flex items-center gap-3">
                            {/* Team 1 */}
                            <div className={`flex-1 text-right ${team1Won ? 'opacity-100' : team2Won ? 'opacity-60' : ''}`}>
                              <div className="flex items-center justify-end gap-2">
                                <div className="text-right">
                                  <p className="text-sm font-medium">{match.t1p1_name}</p>
                                  <p className="text-sm font-medium">{match.t1p2_name}</p>
                                </div>
                                <div className="flex flex-col gap-1">
                                  <PlayerAvatar name={match.t1p1_name} size="sm" />
                                  <PlayerAvatar name={match.t1p2_name} size="sm" />
                                </div>
                              </div>
                            </div>

                            {/* Score */}
                            <div className="flex flex-col items-center gap-1 min-w-[80px]">
                              {hasScore ? (
                                <div className="flex items-center gap-1">
                                  <span className={`text-2xl font-bold ${team1Won ? 'text-primary' : 'text-text'}`}>{match.score_team1}</span>
                                  <span className="text-text-muted text-lg">-</span>
                                  <span className={`text-2xl font-bold ${team2Won ? 'text-primary' : 'text-text'}`}>{match.score_team2}</span>
                                </div>
                              ) : (
                                <span className="text-text-muted text-sm">VS</span>
                              )}
                            </div>

                            {/* Team 2 */}
                            <div className={`flex-1 text-left ${team2Won ? 'opacity-100' : team1Won ? 'opacity-60' : ''}`}>
                              <div className="flex items-center gap-2">
                                <div className="flex flex-col gap-1">
                                  <PlayerAvatar name={match.t2p1_name} size="sm" />
                                  <PlayerAvatar name={match.t2p2_name} size="sm" />
                                </div>
                                <div>
                                  <p className="text-sm font-medium">{match.t2p1_name}</p>
                                  <p className="text-sm font-medium">{match.t2p2_name}</p>
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* Score entry */}
                          {round.status === 'active' && !isFinished && (
                            <div className="mt-3 flex items-center justify-center gap-2">
                              <input
                                type="number"
                                min="0"
                                max="7"
                                placeholder="0"
                                value={localScore?.team1 ?? (hasScore ? match.score_team1 : '')}
                                onChange={e => setScores(s => ({...s, [scoreKey]: {...s[scoreKey], team1: e.target.value}}))}
                                className="w-16 bg-surface border border-surface-lighter rounded-lg px-3 py-2 text-center text-text focus:outline-none focus:border-primary"
                              />
                              <span className="text-text-muted">-</span>
                              <input
                                type="number"
                                min="0"
                                max="7"
                                placeholder="0"
                                value={localScore?.team2 ?? (hasScore ? match.score_team2 : '')}
                                onChange={e => setScores(s => ({...s, [scoreKey]: {...s[scoreKey], team2: e.target.value}}))}
                                className="w-16 bg-surface border border-surface-lighter rounded-lg px-3 py-2 text-center text-text focus:outline-none focus:border-primary"
                              />
                              <button
                                onClick={() => submitScore(match.id)}
                                disabled={submitting}
                                className="bg-primary hover:bg-primary-dark disabled:opacity-50 text-bg font-semibold px-4 py-2 rounded-lg text-sm transition-colors"
                              >
                                {hasScore ? 'Actualizează' : 'Salvează'}
                              </button>
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            )
          })}
        </div>

        {/* Leaderboard sidebar */}
        <div>
          <div className="bg-surface rounded-xl border border-surface-lighter sticky top-4">
            <div className="px-5 py-3 border-b border-surface-lighter">
              <h2 className="font-semibold text-lg flex items-center gap-2">
                <Trophy className="w-5 h-5 text-accent" />
                Clasament
              </h2>
            </div>
            <div className="divide-y divide-surface-lighter">
              {tournament.players?.map((player, idx) => (
                <div key={player.player_id} className="flex items-center gap-3 px-5 py-2.5">
                  <span className={`w-6 text-center font-bold text-sm ${
                    isFinished && idx === 0 ? 'text-gold' : isFinished && idx === 1 ? 'text-silver' : isFinished && idx === 2 ? 'text-bronze' : 'text-text-muted'
                  }`}>
                    {idx + 1}
                  </span>
                  <PlayerAvatar name={player.name} size="sm" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{player.name}</p>
                    <p className="text-xs text-text-muted">Game: {player.games_won}-{player.games_lost}</p>
                  </div>
                  <span className="text-primary font-bold text-sm">{player.total_points}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
