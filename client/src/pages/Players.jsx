import { useState, useEffect } from 'react'
import { api } from '../api'
import { Plus, Trash2, Edit2, X, Check, Search } from 'lucide-react'
import PlayerAvatar from '../components/PlayerAvatar'

export default function Players() {
  const [players, setPlayers] = useState([])
  const [loading, setLoading] = useState(true)
  const [newName, setNewName] = useState('')
  const [editingId, setEditingId] = useState(null)
  const [editName, setEditName] = useState('')
  const [search, setSearch] = useState('')
  const [error, setError] = useState('')

  const load = () => {
    api.getPlayers().then(p => { setPlayers(p); setLoading(false) }).catch(() => setLoading(false))
  }

  useEffect(load, [])

  const addPlayer = async (e) => {
    e.preventDefault()
    if (!newName.trim()) return
    setError('')
    try {
      await api.createPlayer({ name: newName.trim() })
      setNewName('')
      load()
    } catch (err) { setError(err.message) }
  }

  const saveEdit = async (id) => {
    if (!editName.trim()) return
    try {
      await api.updatePlayer(id, { name: editName.trim() })
      setEditingId(null)
      load()
    } catch (err) { setError(err.message) }
  }

  const deletePlayer = async (id) => {
    if (!confirm('Ești sigur că vrei să ștergi acest jucător?')) return
    try {
      await api.deletePlayer(id)
      load()
    } catch (err) { setError(err.message) }
  }

  const filtered = players.filter(p => p.name.toLowerCase().includes(search.toLowerCase()))

  if (loading) return <div className="flex justify-center py-20"><div className="animate-spin w-8 h-8 border-2 border-primary border-t-transparent rounded-full" /></div>

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold">Jucători</h1>

      {/* Add player form */}
      <form onSubmit={addPlayer} className="flex gap-2">
        <input
          type="text"
          value={newName}
          onChange={e => setNewName(e.target.value)}
          placeholder="Nume jucător nou..."
          className="flex-1 bg-surface border border-surface-lighter rounded-lg px-4 py-2.5 text-text placeholder:text-text-muted focus:outline-none focus:border-primary"
        />
        <button type="submit" className="bg-primary hover:bg-primary-dark text-bg font-semibold px-4 py-2.5 rounded-lg flex items-center gap-2 transition-colors">
          <Plus className="w-4 h-4" />
          Adaugă
        </button>
      </form>

      {error && <p className="text-danger text-sm bg-danger/10 border border-danger/30 px-4 py-2 rounded-lg">{error}</p>}

      {/* Search */}
      {players.length > 5 && (
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Caută jucător..."
            className="w-full bg-surface border border-surface-lighter rounded-lg pl-10 pr-4 py-2 text-text placeholder:text-text-muted focus:outline-none focus:border-primary"
          />
        </div>
      )}

      {/* Player list */}
      <div className="bg-surface rounded-xl border border-surface-lighter divide-y divide-surface-lighter">
        {filtered.length === 0 ? (
          <p className="text-text-muted text-center py-8">
            {players.length === 0 ? 'Niciun jucător adăugat' : 'Niciun rezultat'}
          </p>
        ) : (
          filtered.map(player => (
            <div key={player.id} className="flex items-center gap-3 px-4 py-3">
              <PlayerAvatar name={player.name} />
              <div className="flex-1 min-w-0">
                {editingId === player.id ? (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={editName}
                      onChange={e => setEditName(e.target.value)}
                      onKeyDown={e => e.key === 'Enter' && saveEdit(player.id)}
                      className="flex-1 bg-surface-light border border-surface-lighter rounded px-3 py-1 text-text focus:outline-none focus:border-primary"
                      autoFocus
                    />
                    <button onClick={() => saveEdit(player.id)} className="text-primary hover:text-primary-dark">
                      <Check className="w-4 h-4" />
                    </button>
                    <button onClick={() => setEditingId(null)} className="text-text-muted hover:text-text">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <>
                    <p className="font-medium truncate">{player.name}</p>
                    <p className="text-xs text-text-muted">ELO: {Math.round(player.elo_rating)}</p>
                  </>
                )}
              </div>
              {editingId !== player.id && (
                <div className="flex gap-1">
                  <button
                    onClick={() => { setEditingId(player.id); setEditName(player.name) }}
                    className="p-2 rounded-lg hover:bg-surface-light text-text-muted hover:text-text transition-colors"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => deletePlayer(player.id)}
                    className="p-2 rounded-lg hover:bg-danger/10 text-text-muted hover:text-danger transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  )
}
