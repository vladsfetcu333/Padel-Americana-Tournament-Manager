import { useState, useEffect, useCallback } from 'react'
import { useParams } from 'react-router-dom'
import { api } from '../api'
import socket from '../socket'
import { CheckCircle, Trophy, Edit2 } from 'lucide-react'

export default function ScoreEntry() {
  const { id } = useParams()
  const [tournament, setTournament] = useState(null)
  const [scores, setScores] = useState({})
  const [submitted, setSubmitted] = useState({})
  const [editing, setEditing] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(() => {
    api.getTournament(id).then(t => {
      setTournament(t)
      setLoading(false)
    }).catch(() => setLoading(false))
  }, [id])

  useEffect(() => {
    load()
    socket.on('tournament:updated', (data) => {
      if (data.tournamentId == id) load()
    })
    return () => socket.off('tournament:updated')
  }, [id, load])

  const activeRound = tournament?.rounds?.find(r => r.status === 'active')

  const submit = async (matchId) => {
    const s = scores[matchId]
    if (s?.team1 === '' || s?.team1 === undefined || s?.team2 === '' || s?.team2 === undefined) {
      setError('Introdu scorul pentru ambele echipe')
      return
    }
    setError('')
    try {
      await api.submitScore(matchId, parseInt(s.team1), parseInt(s.team2))
      setSubmitted(prev => ({ ...prev, [matchId]: true }))
      setEditing(prev => ({ ...prev, [matchId]: false }))
    } catch (err) {
      setError(err.message)
    }
  }

  if (loading) return (
    <div className="min-h-screen bg-bg flex items-center justify-center">
      <div className="animate-spin w-12 h-12 border-4 border-primary border-t-transparent rounded-full" />
    </div>
  )

  if (!tournament || tournament.status !== 'active') return (
    <div className="min-h-screen bg-bg flex flex-col items-center justify-center gap-4 p-6">
      <Trophy className="w-16 h-16 text-primary" />
      <h1 className="text-2xl font-bold text-text text-center">
        {!tournament ? 'Turneu negăsit' : tournament.status === 'finished' ? 'Turneul s-a terminat' : 'Turneul nu a început'}
      </h1>
    </div>
  )

  if (!activeRound) return (
    <div className="min-h-screen bg-bg flex flex-col items-center justify-center gap-4 p-6">
      <CheckCircle className="w-16 h-16 text-primary" />
      <h1 className="text-2xl font-bold text-text text-center">Runda completă!</h1>
      <p className="text-text-muted text-center">Asteaptă generarea rundei următoare</p>
    </div>
  )

  const allSubmitted = activeRound.matches.every(m => submitted[m.id] || m.score_team1 !== null)

  return (
    <div className="min-h-screen bg-bg p-4 pb-10">
      {/* Header */}
      <div className="text-center mb-6">
        <div className="inline-flex items-center gap-2 bg-primary/20 text-primary px-4 py-1 rounded-full text-sm font-bold mb-3">
          RUNDA {activeRound.round_number} din {tournament.rounds_total}
        </div>
        <h1 className="text-2xl font-bold text-text">{tournament.name}</h1>
        <p className="text-text-muted text-sm mt-1">Găsește-ți terenul și introdu scorul</p>
      </div>

      {error && (
        <p className="text-danger text-sm bg-danger/10 border border-danger/30 px-4 py-2 rounded-lg mb-4 text-center">
          {error}
        </p>
      )}

      {allSubmitted && (
        <div className="max-w-sm mx-auto mb-4 bg-primary/10 border border-primary/30 rounded-xl px-4 py-3 flex items-center gap-3">
          <CheckCircle className="w-6 h-6 text-primary shrink-0" />
          <div className="flex-1">
            <p className="font-bold text-primary">Toate scorurile introduse!</p>
            <p className="text-xs text-text-muted">Arbitrul va genera runda următoare. Poți încă să modifici un scor greșit.</p>
          </div>
        </div>
      )}
      {(
        <div className="space-y-4 max-w-sm mx-auto">
          {activeRound.matches.map(match => {
            const alreadyScored = match.score_team1 !== null
            const isSubmitted = (submitted[match.id] || alreadyScored) && !editing[match.id]
            const s = scores[match.id] || {}

            return (
              <div
                key={match.id}
                className={`rounded-2xl border-2 p-5 transition-all ${
                  isSubmitted
                    ? 'border-primary/40 bg-primary/5'
                    : 'border-surface-lighter bg-surface'
                }`}
              >
                {/* Court label */}
                <div className="flex items-center justify-between mb-4">
                  <span className="bg-primary/20 text-primary font-bold text-base px-3 py-1 rounded-full">
                    Teren {match.court_number}
                  </span>
                  {isSubmitted && (
                    <span className="flex items-center gap-1 text-primary text-sm font-semibold">
                      <CheckCircle className="w-4 h-4" />
                      Salvat
                    </span>
                  )}
                </div>

                {/* Teams */}
                <div className="space-y-3 mb-5">
                  {/* Team 1 */}
                  <div className="bg-surface-light rounded-xl p-3">
                    <p className="text-xs text-text-muted font-semibold uppercase tracking-wider mb-1">Echipa 1</p>
                    <p className="font-bold text-lg text-text leading-tight">{match.t1p1_name}</p>
                    <p className="font-bold text-lg text-primary leading-tight">{match.t1p2_name}</p>
                  </div>
                  {/* Team 2 */}
                  <div className="bg-surface-light rounded-xl p-3">
                    <p className="text-xs text-text-muted font-semibold uppercase tracking-wider mb-1">Echipa 2</p>
                    <p className="font-bold text-lg text-text leading-tight">{match.t2p1_name}</p>
                    <p className="font-bold text-lg text-accent leading-tight">{match.t2p2_name}</p>
                  </div>
                </div>

                {/* Score inputs */}
                {!isSubmitted ? (
                  <>
                    <div className="flex items-center gap-3 mb-4">
                      <div className="flex-1">
                        <p className="text-xs text-text-muted text-center mb-1">Echipa 1</p>
                        <input
                          type="number"
                          inputMode="numeric"
                          min="0"
                          max="7"
                          placeholder="0"
                          value={s.team1 ?? ''}
                          onChange={e => setScores(prev => ({ ...prev, [match.id]: { ...prev[match.id], team1: e.target.value } }))}
                          className="w-full bg-bg border-2 border-surface-lighter focus:border-primary rounded-xl text-center text-4xl font-black text-text py-4 focus:outline-none transition-colors"
                        />
                      </div>
                      <span className="text-3xl font-bold text-text-muted pb-6">—</span>
                      <div className="flex-1">
                        <p className="text-xs text-text-muted text-center mb-1">Echipa 2</p>
                        <input
                          type="number"
                          inputMode="numeric"
                          min="0"
                          max="7"
                          placeholder="0"
                          value={s.team2 ?? ''}
                          onChange={e => setScores(prev => ({ ...prev, [match.id]: { ...prev[match.id], team2: e.target.value } }))}
                          className="w-full bg-bg border-2 border-surface-lighter focus:border-primary rounded-xl text-center text-4xl font-black text-text py-4 focus:outline-none transition-colors"
                        />
                      </div>
                    </div>
                    <button
                      onClick={() => submit(match.id)}
                      disabled={s.team1 === undefined || s.team1 === '' || s.team2 === undefined || s.team2 === ''}
                      className="w-full bg-primary hover:bg-primary-dark disabled:opacity-30 disabled:cursor-not-allowed text-bg font-black text-xl py-4 rounded-xl transition-colors"
                    >
                      Confirmă Scorul
                    </button>
                  </>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center justify-center gap-4 py-2">
                      <span className="text-5xl font-black text-text">
                        {alreadyScored ? match.score_team1 : s.team1}
                      </span>
                      <span className="text-3xl text-text-muted">—</span>
                      <span className="text-5xl font-black text-text">
                        {alreadyScored ? match.score_team2 : s.team2}
                      </span>
                    </div>
                    <button
                      onClick={() => {
                        setEditing(prev => ({ ...prev, [match.id]: true }))
                        setScores(prev => ({
                          ...prev,
                          [match.id]: {
                            team1: String(match.score_team1 ?? ''),
                            team2: String(match.score_team2 ?? '')
                          }
                        }))
                      }}
                      className="w-full flex items-center justify-center gap-2 bg-surface-light hover:bg-surface-lighter text-text-muted hover:text-text font-semibold py-2.5 rounded-xl transition-colors text-sm"
                    >
                      <Edit2 className="w-4 h-4" />
                      Modifică scorul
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
}
