import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../api'
import { Trophy, Check, Plus } from 'lucide-react'
import PlayerAvatar from '../components/PlayerAvatar'

export default function NewTournament() {
  const navigate = useNavigate()
  const [players, setPlayers] = useState([])
  const [selectedIds, setSelectedIds] = useState([])
  const [form, setForm] = useState({
    name: `Turneu ${new Date().toLocaleDateString('ro-RO')}`,
    date: new Date().toISOString().split('T')[0],
    rounds_total: 5,
    courts: 2,
    win_points: 3,
    draw_points: 1,
    loss_points: 0,
    pairing_mode: 'balanced'
  })
  const [error, setError] = useState('')
  const [newPlayerName, setNewPlayerName] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.getPlayers().then(p => { setPlayers(p); setLoading(false) }).catch(() => setLoading(false))
  }, [])

  const togglePlayer = (id) => {
    setSelectedIds(prev => {
      if (prev.includes(id)) return prev.filter(x => x !== id)
      // Block selecting more than required
      if (prev.length >= form.courts * 4) return prev
      return [...prev, id]
    })
  }

  const selectAll = () => {
    setSelectedIds([])
  }

  const addQuickPlayer = async () => {
    if (!newPlayerName.trim()) return
    try {
      const player = await api.createPlayer({ name: newPlayerName.trim() })
      setPlayers(prev => [...prev, player])
      // Only auto-select if there's still room in the roster
      setSelectedIds(prev => prev.length < form.courts * 4 ? [...prev, player.id] : prev)
      setNewPlayerName('')
    } catch (err) { setError(err.message) }
  }

  const requiredPlayers = form.courts * 4

  const submit = async (e) => {
    e.preventDefault()
    setError('')

    if (selectedIds.length !== requiredPlayers) {
      setError(`Selectează exact ${requiredPlayers} jucători (${form.courts} terenuri × 4)`)
      return
    }

    try {
      const tournament = await api.createTournament({
        ...form,
        playerIds: selectedIds
      })
      navigate(`/tournament/${tournament.id}`)
    } catch (err) { setError(err.message) }
  }

  if (loading) return <div className="flex justify-center py-20"><div className="animate-spin w-8 h-8 border-2 border-primary border-t-transparent rounded-full" /></div>

  return (
    <div className="max-w-3xl mx-auto">
      <h1 className="text-2xl font-bold mb-6 flex items-center gap-3">
        <Trophy className="w-7 h-7 text-primary" />
        Turneu Nou
      </h1>

      <form onSubmit={submit} className="space-y-6">
        {/* Basic info */}
        <div className="bg-surface rounded-xl p-5 border border-surface-lighter space-y-4">
          <h2 className="font-semibold text-lg">Informații</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-text-muted mb-1">Nume turneu</label>
              <input
                type="text"
                value={form.name}
                onChange={e => setForm(f => ({...f, name: e.target.value}))}
                className="w-full bg-surface-light border border-surface-lighter rounded-lg px-4 py-2.5 text-text focus:outline-none focus:border-primary"
                required
              />
            </div>
            <div>
              <label className="block text-sm text-text-muted mb-1">Data</label>
              <input
                type="date"
                value={form.date}
                onChange={e => setForm(f => ({...f, date: e.target.value}))}
                className="w-full bg-surface-light border border-surface-lighter rounded-lg px-4 py-2.5 text-text focus:outline-none focus:border-primary"
                required
              />
            </div>
            <div>
              <label className="block text-sm text-text-muted mb-1">Număr runde</label>
              <input
                type="number"
                min="1"
                max="20"
                value={form.rounds_total}
                onChange={e => setForm(f => ({...f, rounds_total: parseInt(e.target.value)}))}
                className="w-full bg-surface-light border border-surface-lighter rounded-lg px-4 py-2.5 text-text focus:outline-none focus:border-primary"
              />
            </div>
            <div>
              <label className="block text-sm text-text-muted mb-1">Terenuri (max 4)</label>
              <div className="grid grid-cols-4 gap-2">
                {[1, 2, 3, 4].map(n => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => {
                      // When courts change, trim selection if it exceeds new requirement
                      const newRequired = n * 4
                      setForm(f => ({...f, courts: n}))
                      if (selectedIds.length > newRequired) {
                        setSelectedIds(prev => prev.slice(0, newRequired))
                      }
                    }}
                    className={`py-2.5 rounded-lg border-2 font-bold transition-colors ${
                      form.courts === n
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-surface-lighter bg-surface-light text-text-muted hover:text-text'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
              <p className="text-xs text-text-muted mt-1.5">{form.courts * 4} jucători necesari</p>
            </div>
          </div>
        </div>

        {/* Scoring config */}
        <div className="bg-surface rounded-xl p-5 border border-surface-lighter space-y-4">
          <h2 className="font-semibold text-lg">Punctaj</h2>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="block text-sm text-text-muted mb-1">Victorie</label>
              <input
                type="number"
                min="0"
                value={form.win_points}
                onChange={e => setForm(f => ({...f, win_points: parseInt(e.target.value)}))}
                className="w-full bg-surface-light border border-surface-lighter rounded-lg px-4 py-2.5 text-text focus:outline-none focus:border-primary"
              />
            </div>
            <div>
              <label className="block text-sm text-text-muted mb-1">Egal</label>
              <input
                type="number"
                min="0"
                value={form.draw_points}
                onChange={e => setForm(f => ({...f, draw_points: parseInt(e.target.value)}))}
                className="w-full bg-surface-light border border-surface-lighter rounded-lg px-4 py-2.5 text-text focus:outline-none focus:border-primary"
              />
            </div>
            <div>
              <label className="block text-sm text-text-muted mb-1">Înfrângere</label>
              <input
                type="number"
                min="0"
                value={form.loss_points}
                onChange={e => setForm(f => ({...f, loss_points: parseInt(e.target.value)}))}
                className="w-full bg-surface-light border border-surface-lighter rounded-lg px-4 py-2.5 text-text focus:outline-none focus:border-primary"
              />
            </div>
          </div>
        </div>

        {/* Pairing mode */}
        <div className="bg-surface rounded-xl p-5 border border-surface-lighter space-y-4">
          <h2 className="font-semibold text-lg">Mod Formare Echipe</h2>
          <div className="grid sm:grid-cols-3 gap-3">
            {[
              { value: 'random', label: 'Aleatoriu', desc: 'Perechi la întâmplare' },
              { value: 'balanced', label: 'Echilibrat', desc: 'Cei mai buni cu cei mai slabi' },
              { value: 'top_together', label: 'Top Împreună', desc: 'Cei mai buni împreună' },
            ].map(mode => (
              <button
                key={mode.value}
                type="button"
                onClick={() => setForm(f => ({...f, pairing_mode: mode.value}))}
                className={`text-left p-3 rounded-lg border-2 transition-colors ${
                  form.pairing_mode === mode.value
                    ? 'border-primary bg-primary/10'
                    : 'border-surface-lighter hover:border-surface-lighter hover:bg-surface-light'
                }`}
              >
                <p className="font-medium text-sm">{mode.label}</p>
                <p className="text-xs text-text-muted mt-1">{mode.desc}</p>
              </button>
            ))}
          </div>
        </div>

        {/* Player selection */}
        <div className="bg-surface rounded-xl p-5 border border-surface-lighter space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <h2 className="font-semibold text-lg">
              Jucători
              <span className={`ml-2 text-base font-bold ${
                selectedIds.length === requiredPlayers ? 'text-primary' : 'text-accent'
              }`}>
                {selectedIds.length} / {requiredPlayers}
              </span>
            </h2>
            {selectedIds.length > 0 && (
              <button type="button" onClick={selectAll} className="text-sm text-text-muted hover:text-text hover:underline">
                Deselectează tot
              </button>
            )}
          </div>

          {/* Quick add */}
          <div className="flex gap-2">
            <input
              type="text"
              value={newPlayerName}
              onChange={e => setNewPlayerName(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addQuickPlayer())}
              placeholder="Adaugă jucător nou rapid..."
              className="flex-1 bg-surface-light border border-surface-lighter rounded-lg px-4 py-2 text-sm text-text placeholder:text-text-muted focus:outline-none focus:border-primary"
            />
            <button type="button" onClick={addQuickPlayer} className="bg-surface-lighter hover:bg-surface-light text-text px-3 py-2 rounded-lg transition-colors">
              <Plus className="w-4 h-4" />
            </button>
          </div>

          {selectedIds.length === requiredPlayers ? (
            <p className="text-primary text-sm flex items-center gap-1.5">
              <Check className="w-4 h-4" /> Roster complet — gata de start
            </p>
          ) : (
            <p className="text-text-muted text-sm">
              Mai selectează <span className="text-accent font-bold">{requiredPlayers - selectedIds.length}</span> {requiredPlayers - selectedIds.length === 1 ? 'jucător' : 'jucători'}
            </p>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {players.map(player => {
              const selected = selectedIds.includes(player.id)
              const rosterFull = selectedIds.length >= requiredPlayers
              const dimmed = !selected && rosterFull
              return (
                <button
                  key={player.id}
                  type="button"
                  onClick={() => togglePlayer(player.id)}
                  disabled={dimmed}
                  className={`flex items-center gap-2 p-3 rounded-lg border-2 transition-all text-left ${
                    selected
                      ? 'border-primary bg-primary/10'
                      : dimmed
                      ? 'border-transparent bg-surface-light/50 opacity-40 cursor-not-allowed'
                      : 'border-transparent bg-surface-light hover:bg-surface-lighter'
                  }`}
                >
                  <div className="relative">
                    <PlayerAvatar name={player.name} size="sm" />
                    {selected && (
                      <div className="absolute -top-1 -right-1 w-4 h-4 bg-primary rounded-full flex items-center justify-center">
                        <Check className="w-3 h-3 text-bg" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{player.name}</p>
                    <p className="text-xs text-text-muted">{Math.round(player.elo_rating)}</p>
                  </div>
                </button>
              )
            })}
          </div>
        </div>

        {error && <p className="text-danger text-sm bg-danger/10 border border-danger/30 px-4 py-2 rounded-lg">{error}</p>}

        <button
          type="submit"
          disabled={selectedIds.length !== requiredPlayers}
          className="w-full bg-primary hover:bg-primary-dark disabled:opacity-40 disabled:cursor-not-allowed text-bg font-bold py-3 rounded-xl text-lg transition-colors"
        >
          Creează Turneul
        </button>
      </form>
    </div>
  )
}
