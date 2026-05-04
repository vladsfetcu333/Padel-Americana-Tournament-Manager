import { useState, useEffect, useCallback } from 'react'
import { useParams } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import { api } from '../api'
import socket from '../socket'
import { Trophy } from 'lucide-react'

function Clock() {
  const [time, setTime] = useState(new Date())
  useEffect(() => {
    const t = setInterval(() => setTime(new Date()), 1000)
    return () => clearInterval(t)
  }, [])
  return (
    <span>
      {time.toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' })}
    </span>
  )
}

export default function CastView() {
  const { tournamentId } = useParams()
  const [tournament, setTournament] = useState(null)
  const [showLeaderboard, setShowLeaderboard] = useState(false)
  const [lanHost, setLanHost] = useState(window.location.hostname)

  // Build a URL the phone can actually reach: LAN IP from the server,
  // current window port (keeps Vite dev 5173 and prod 3001 both working).
  const buildUrl = (host) => {
    const proto = window.location.protocol
    const port = window.location.port ? `:${window.location.port}` : ''
    return `${proto}//${host}${port}/score/${tournamentId}`
  }
  const scoreUrl = buildUrl(lanHost)

  const load = useCallback(() => {
    api.getTournament(tournamentId).then(setTournament).catch(() => {})
  }, [tournamentId])

  useEffect(() => {
    load()
    // Only fetch LAN IP if we're on localhost/127.0.0.1 — otherwise
    // window.location.hostname is already a LAN-reachable IP.
    const host = window.location.hostname
    if (host === 'localhost' || host === '127.0.0.1' || host === '0.0.0.0') {
      api.getNetworkInfo().then(info => {
        if (info.lanIp) setLanHost(info.lanIp)
      }).catch(() => {})
    }
    socket.on('tournament:updated', (data) => {
      if (data.tournamentId == tournamentId) load()
    })
    socket.on('tournament:finished', (data) => {
      if (data.tournamentId == tournamentId) { load(); setShowLeaderboard(true) }
    })
    const interval = setInterval(() => setShowLeaderboard(p => !p), 18000)
    return () => {
      socket.off('tournament:updated')
      socket.off('tournament:finished')
      clearInterval(interval)
    }
  }, [tournamentId, load])

  if (!tournament) return (
    <div className="min-h-screen bg-bg flex items-center justify-center">
      <div className="w-20 h-20 border-4 border-primary border-t-transparent rounded-full animate-spin" />
    </div>
  )

  const activeRound = tournament.rounds?.find(r => r.status === 'active')
    || tournament.rounds?.[tournament.rounds.length - 1]
  const isFinished = tournament.status === 'finished'

  return (
    <div className="min-h-screen bg-bg text-text flex flex-col overflow-hidden" style={{ fontFamily: "'Inter', 'Segoe UI', system-ui, sans-serif" }}>

      {/* ── TOP BAR ── */}
      <header className="flex items-center justify-between px-10 py-5 border-b-2 border-surface-lighter shrink-0">
        <div className="flex items-center gap-5">
          <div className="w-16 h-16 bg-primary rounded-2xl flex items-center justify-center shrink-0">
            <Trophy className="w-9 h-9 text-bg" />
          </div>
          <div>
            <h1 className="text-5xl font-black leading-none">{tournament.name}</h1>
            <p className="text-2xl text-text-muted mt-1">
              {new Date(tournament.date).toLocaleDateString('ro-RO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-8">
          {activeRound && !isFinished && (
            <div className="text-center">
              <p className="text-xl text-text-muted font-semibold uppercase tracking-widest">Runda</p>
              <p className="text-7xl font-black text-primary leading-none">{activeRound.round_number}<span className="text-3xl text-text-muted">/{tournament.rounds_total}</span></p>
            </div>
          )}
          {isFinished && (
            <div className="bg-accent/20 text-accent font-black text-4xl px-8 py-3 rounded-2xl border-2 border-accent/40">
              FINALIZAT
            </div>
          )}
          <div className="text-right">
            <p className="text-2xl text-text-muted">Ora</p>
            <p className="text-5xl font-black tabular-nums"><Clock /></p>
          </div>
        </div>
      </header>

      {/* ── MAIN CONTENT ── */}
      <main className="flex-1 flex gap-0 overflow-hidden">

        {/* LEFT: Matchups or Leaderboard */}
        <div className="flex-1 flex flex-col p-10 overflow-hidden">
          {(!showLeaderboard && activeRound && !isFinished) ? (
            /* ── MATCHUPS VIEW ── */
            <div className="flex-1 flex flex-col gap-6">
              <h2 className="text-3xl font-bold text-text-muted uppercase tracking-widest text-center shrink-0">
                Meciuri în curs
              </h2>
              <div className={`flex-1 grid gap-6 ${activeRound.matches?.length > 2 ? 'grid-rows-2' : 'grid-rows-1'}`}>
                {activeRound.matches?.map(match => {
                  const hasScore = match.score_team1 !== null
                  const t1Wins = hasScore && match.score_team1 > match.score_team2
                  const t2Wins = hasScore && match.score_team2 > match.score_team1
                  const isDraw = hasScore && match.score_team1 === match.score_team2

                  return (
                    <div key={match.id} className="bg-surface rounded-3xl border-2 border-surface-lighter flex flex-col overflow-hidden">
                      {/* Court badge */}
                      <div className="bg-primary/15 border-b-2 border-primary/30 px-8 py-3 flex items-center justify-between shrink-0">
                        <span className="text-primary font-black text-3xl uppercase tracking-wider">
                          Teren {match.court_number}
                        </span>
                        {hasScore && (
                          <span className={`font-bold text-2xl px-4 py-1 rounded-full ${
                            isDraw ? 'bg-accent/20 text-accent' : 'bg-primary/20 text-primary'
                          }`}>
                            {isDraw ? 'EGAL' : t1Wins ? `${match.t1p1_name?.split(' ')[0]} & ${match.t1p2_name?.split(' ')[0]} câștigă` : `${match.t2p1_name?.split(' ')[0]} & ${match.t2p2_name?.split(' ')[0]} câștigă`}
                          </span>
                        )}
                      </div>

                      {/* Match layout */}
                      <div className="flex-1 flex items-center px-8 gap-6 min-h-0 py-4">
                        {/* Team 1 */}
                        <div className={`flex-1 text-right transition-opacity ${t2Wins ? 'opacity-40' : 'opacity-100'}`}>
                          <p className="text-4xl xl:text-5xl font-black leading-tight">{match.t1p1_name}</p>
                          <p className="text-4xl xl:text-5xl font-black text-primary leading-tight">{match.t1p2_name}</p>
                        </div>

                        {/* Score */}
                        <div className="flex flex-col items-center shrink-0 min-w-[200px]">
                          {hasScore ? (
                            <div className="flex items-center gap-3">
                              <span className={`text-8xl xl:text-9xl font-black tabular-nums leading-none ${t1Wins ? 'text-primary' : 'text-text'}`}>
                                {match.score_team1}
                              </span>
                              <span className="text-5xl text-surface-lighter font-black">—</span>
                              <span className={`text-8xl xl:text-9xl font-black tabular-nums leading-none ${t2Wins ? 'text-primary' : 'text-text'}`}>
                                {match.score_team2}
                              </span>
                            </div>
                          ) : (
                            <div className="flex flex-col items-center gap-2">
                              <span className="text-6xl font-black text-surface-lighter">VS</span>
                              <span className="flex gap-1">
                                <span className="w-2 h-2 rounded-full bg-primary animate-bounce" style={{ animationDelay: '0ms' }} />
                                <span className="w-2 h-2 rounded-full bg-primary animate-bounce" style={{ animationDelay: '150ms' }} />
                                <span className="w-2 h-2 rounded-full bg-primary animate-bounce" style={{ animationDelay: '300ms' }} />
                              </span>
                            </div>
                          )}
                        </div>

                        {/* Team 2 */}
                        <div className={`flex-1 text-left transition-opacity ${t1Wins ? 'opacity-40' : 'opacity-100'}`}>
                          <p className="text-4xl xl:text-5xl font-black leading-tight">{match.t2p1_name}</p>
                          <p className="text-4xl xl:text-5xl font-black text-accent leading-tight">{match.t2p2_name}</p>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          ) : (
            /* ── LEADERBOARD VIEW ── */
            <div className="flex-1 flex flex-col gap-4 overflow-hidden">
              {/* Champion banner when finished */}
              {isFinished && tournament.players?.[0] && (
                <div className="bg-gradient-to-r from-gold/30 via-gold/15 to-gold/30 border-2 border-gold/50 rounded-3xl px-10 py-5 flex items-center gap-6 shrink-0">
                  <span className="text-7xl">🏆</span>
                  <div className="flex-1">
                    <p className="text-2xl text-gold font-bold uppercase tracking-widest">Campion</p>
                    <p className="text-6xl xl:text-7xl font-black leading-tight">{tournament.players[0].name}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-7xl font-black text-gold tabular-nums leading-none">{tournament.players[0].total_points}</p>
                    <p className="text-xl text-text-muted">puncte</p>
                  </div>
                </div>
              )}
              <h2 className="text-3xl font-bold text-text-muted uppercase tracking-widest text-center shrink-0 flex items-center justify-center gap-3">
                <Trophy className="w-8 h-8 text-accent" />
                Clasament {isFinished ? 'Final' : 'Live'}
              </h2>
              <div className="flex-1 flex flex-col gap-3 overflow-auto">
                {tournament.players?.map((player, idx) => {
                  const medals = ['🥇', '🥈', '🥉']
                  return (
                    <div
                      key={player.player_id}
                      className={`flex items-center gap-6 px-8 py-4 rounded-2xl border-2 ${
                        idx === 0 ? 'border-gold/40 bg-gold/5' :
                        idx === 1 ? 'border-silver/30 bg-silver/5' :
                        idx === 2 ? 'border-bronze/30 bg-bronze/5' :
                        'border-surface-lighter bg-surface'
                      }`}
                    >
                      <span className={`text-5xl font-black w-16 text-center shrink-0 ${
                        idx === 0 ? 'text-gold' : idx === 1 ? 'text-silver' : idx === 2 ? 'text-bronze' : 'text-text-muted'
                      }`}>
                        {idx < 3 ? medals[idx] : idx + 1}
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className="text-4xl xl:text-5xl font-black truncate leading-tight">{player.name}</p>
                        <p className="text-xl text-text-muted mt-0.5">Game-uri: {player.games_won} — {player.games_lost}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-6xl font-black text-primary tabular-nums leading-none">{player.total_points}</p>
                        <p className="text-xl text-text-muted">puncte</p>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>

        {/* RIGHT SIDEBAR: QR code + mini leaderboard or mini matchups */}
        {!isFinished && (
          <aside className="w-80 xl:w-96 border-l-2 border-surface-lighter flex flex-col p-8 gap-6 shrink-0">

            {/* QR code for score entry */}
            <div className="bg-surface rounded-2xl border-2 border-primary/30 p-5 flex flex-col items-center gap-3">
              <p className="font-black text-xl text-center text-primary uppercase tracking-wider">
                Introdu scorul
              </p>
              <div className="bg-white p-3 rounded-xl">
                <QRCodeSVG
                  value={scoreUrl}
                  size={160}
                  bgColor="#ffffff"
                  fgColor="#0f0f1a"
                  level="M"
                />
              </div>
              <p className="text-text-muted text-base text-center leading-snug">
                Scanează cu telefonul<br />și introdu scorul
              </p>
              <p className="text-text text-sm text-center font-mono bg-bg px-3 py-1.5 rounded-lg border border-surface-lighter break-all w-full">
                {scoreUrl.replace(/^https?:\/\//, '')}
              </p>
            </div>

            {/* Mini leaderboard or mini matchup (whichever isn't shown on left) */}
            <div className="flex-1 flex flex-col gap-3 overflow-hidden">
              <p className="text-text-muted text-lg font-bold uppercase tracking-wider shrink-0">
                {showLeaderboard && activeRound ? 'Meciuri' : 'Clasament'}
              </p>
              {showLeaderboard && activeRound ? (
                /* Mini matchups */
                <div className="flex flex-col gap-3 overflow-auto">
                  {activeRound.matches?.map(match => (
                    <div key={match.id} className="bg-surface rounded-xl border border-surface-lighter p-4">
                      <p className="text-primary font-bold text-sm mb-2">Teren {match.court_number}</p>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex-1 text-right">
                          <p className="text-xl font-bold leading-tight truncate">{match.t1p1_name}</p>
                          <p className="text-xl font-bold text-primary leading-tight truncate">{match.t1p2_name}</p>
                        </div>
                        <div className="shrink-0 text-center px-2">
                          {match.score_team1 !== null ? (
                            <span className="text-2xl font-black">{match.score_team1}–{match.score_team2}</span>
                          ) : (
                            <span className="text-xl text-text-muted font-bold">VS</span>
                          )}
                        </div>
                        <div className="flex-1 text-left">
                          <p className="text-xl font-bold leading-tight truncate">{match.t2p1_name}</p>
                          <p className="text-xl font-bold text-accent leading-tight truncate">{match.t2p2_name}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                /* Mini leaderboard */
                <div className="flex flex-col gap-2 overflow-auto">
                  {tournament.players?.map((player, idx) => (
                    <div key={player.player_id} className="flex items-center gap-3 bg-surface rounded-xl px-4 py-2.5 border border-surface-lighter">
                      <span className={`text-2xl font-black w-8 text-center shrink-0 ${
                        idx === 0 ? 'text-gold' : idx === 1 ? 'text-silver' : idx === 2 ? 'text-bronze' : 'text-text-muted'
                      }`}>{idx + 1}</span>
                      <p className="flex-1 text-xl font-bold truncate">{player.name}</p>
                      <p className="text-2xl font-black text-primary shrink-0">{player.total_points}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </aside>
        )}
      </main>

      {/* ── FOOTER ── */}
      <footer className="border-t-2 border-surface-lighter px-10 py-3 flex items-center justify-between shrink-0">
        <p className="text-xl text-text-muted">Padel Hub · Americana Tournament Manager</p>
        <p className="text-xl text-text-muted">Actualizare automată în timp real</p>
      </footer>
    </div>
  )
}
