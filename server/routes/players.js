const express = require('express');
const router = express.Router();
const { all, get, run } = require('../database');

// GET /api/players - List all players
router.get('/', (req, res) => {
  const players = all('SELECT * FROM players ORDER BY elo_rating DESC');
  res.json(players);
});

// GET /api/players/:id - Get player details with history
router.get('/:id', (req, res) => {
  const player = get('SELECT * FROM players WHERE id = ?', [req.params.id]);
  if (!player) return res.status(404).json({ error: 'Jucător negăsit' });

  const tournaments = all(`
    SELECT t.id, t.name, t.date, t.status, tp.total_points, tp.games_won, tp.games_lost
    FROM tournament_players tp
    JOIN tournaments t ON tp.tournament_id = t.id
    WHERE tp.player_id = ?
    ORDER BY t.date DESC
  `, [req.params.id]);

  const monthlyStats = all(`
    SELECT * FROM monthly_stats
    WHERE player_id = ?
    ORDER BY year DESC, month DESC
  `, [req.params.id]);

  res.json({ ...player, tournaments, monthlyStats });
});

// POST /api/players - Create player
router.post('/', (req, res) => {
  const { name, avatar } = req.body;
  if (!name || !name.trim()) return res.status(400).json({ error: 'Numele este obligatoriu' });

  const result = run('INSERT INTO players (name, avatar) VALUES (?, ?)', [name.trim(), avatar || null]);
  const player = get('SELECT * FROM players WHERE id = ?', [result.lastInsertRowid]);
  res.status(201).json(player);
});

// PUT /api/players/:id - Update player
router.put('/:id', (req, res) => {
  const { name, avatar } = req.body;
  if (!name || !name.trim()) return res.status(400).json({ error: 'Numele este obligatoriu' });

  run('UPDATE players SET name = ?, avatar = ? WHERE id = ?', [name.trim(), avatar || null, req.params.id]);
  const player = get('SELECT * FROM players WHERE id = ?', [req.params.id]);
  if (!player) return res.status(404).json({ error: 'Jucător negăsit' });
  res.json(player);
});

// DELETE /api/players/:id - Delete player
router.delete('/:id', (req, res) => {
  // Check if player is in any active tournament
  const active = get(`
    SELECT t.id FROM tournament_players tp
    JOIN tournaments t ON tp.tournament_id = t.id
    WHERE tp.player_id = ? AND t.status != 'finished'
  `, [req.params.id]);

  if (active) {
    return res.status(400).json({ error: 'Jucătorul participă într-un turneu activ' });
  }

  run('DELETE FROM players WHERE id = ?', [req.params.id]);
  res.json({ success: true });
});

module.exports = router;
