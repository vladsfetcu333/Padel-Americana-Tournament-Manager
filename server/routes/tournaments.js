const express = require('express');
const router = express.Router();
const { all, get, run } = require('../database');
const {
  createRoundMatchups,
  processMatchResult,
  recalculateTournamentScores,
  updateEloRatings,
  updateMonthlyStats
} = require('../tournament-logic');

// GET /api/tournaments - List all tournaments
router.get('/', (req, res) => {
  const tournaments = all('SELECT * FROM tournaments ORDER BY date DESC');
  res.json(tournaments);
});

// GET /api/tournaments/:id - Get tournament with full details
router.get('/:id', (req, res) => {
  const tournament = get('SELECT * FROM tournaments WHERE id = ?', [req.params.id]);
  if (!tournament) return res.status(404).json({ error: 'Turneu negăsit' });

  const players = all(`
    SELECT tp.*, p.name, p.avatar, p.elo_rating
    FROM tournament_players tp
    JOIN players p ON tp.player_id = p.id
    WHERE tp.tournament_id = ?
    ORDER BY tp.total_points DESC, tp.games_won DESC, tp.games_lost ASC
  `, [req.params.id]);

  const rounds = all('SELECT * FROM rounds WHERE tournament_id = ? ORDER BY round_number', [req.params.id]);

  const roundsWithMatches = rounds.map(round => {
    const matches = all(`
      SELECT m.*,
        p1.name as t1p1_name, p2.name as t1p2_name,
        p3.name as t2p1_name, p4.name as t2p2_name,
        p1.avatar as t1p1_avatar, p2.avatar as t1p2_avatar,
        p3.avatar as t2p1_avatar, p4.avatar as t2p2_avatar
      FROM matches m
      JOIN players p1 ON m.team1_player1 = p1.id
      JOIN players p2 ON m.team1_player2 = p2.id
      JOIN players p3 ON m.team2_player1 = p3.id
      JOIN players p4 ON m.team2_player2 = p4.id
      WHERE m.round_id = ?
      ORDER BY m.court_number
    `, [round.id]);
    return { ...round, matches };
  });

  res.json({ ...tournament, players, rounds: roundsWithMatches });
});

// POST /api/tournaments - Create tournament
router.post('/', (req, res) => {
  const { name, date, rounds_total, courts, playerIds, win_points, draw_points, loss_points, pairing_mode } = req.body;

  if (!name || !date) return res.status(400).json({ error: 'Numele și data sunt obligatorii' });

  const requestedCourts = Math.min(Math.max(parseInt(courts) || 2, 1), 4);
  const requiredPlayers = requestedCourts * 4;

  if (!playerIds || playerIds.length !== requiredPlayers) {
    return res.status(400).json({ error: `Trebuie exact ${requiredPlayers} jucători pentru ${requestedCourts} terenuri` });
  }

  const result = run(`INSERT INTO tournaments (name, date, rounds_total, courts, win_points, draw_points, loss_points, pairing_mode)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [name, date, rounds_total || 5, requestedCourts, win_points ?? 3, draw_points ?? 1, loss_points ?? 0, pairing_mode || 'balanced']);

  const tournamentId = result.lastInsertRowid;

  for (const playerId of playerIds) {
    run('INSERT INTO tournament_players (tournament_id, player_id) VALUES (?, ?)', [tournamentId, playerId]);
  }

  const tournament = get('SELECT * FROM tournaments WHERE id = ?', [tournamentId]);
  res.status(201).json(tournament);
});

// PUT /api/tournaments/:id - Update tournament settings
router.put('/:id', (req, res) => {
  const { name, rounds_total, courts, win_points, draw_points, loss_points, pairing_mode } = req.body;
  const tournament = get('SELECT * FROM tournaments WHERE id = ?', [req.params.id]);
  if (!tournament) return res.status(404).json({ error: 'Turneu negăsit' });

  run(`UPDATE tournaments SET
    name = COALESCE(?, name),
    rounds_total = COALESCE(?, rounds_total),
    courts = COALESCE(?, courts),
    win_points = COALESCE(?, win_points),
    draw_points = COALESCE(?, draw_points),
    loss_points = COALESCE(?, loss_points),
    pairing_mode = COALESCE(?, pairing_mode)
    WHERE id = ?`,
    [name, rounds_total, courts, win_points, draw_points, loss_points, pairing_mode, req.params.id]);

  const updated = get('SELECT * FROM tournaments WHERE id = ?', [req.params.id]);
  res.json(updated);
});

// POST /api/tournaments/:id/start - Start tournament (activate and generate round 1)
router.post('/:id/start', (req, res) => {
  const tournament = get('SELECT * FROM tournaments WHERE id = ?', [req.params.id]);
  if (!tournament) return res.status(404).json({ error: 'Turneu negăsit' });
  if (tournament.status !== 'pending') return res.status(400).json({ error: 'Turneul a fost deja pornit' });

  run('UPDATE tournaments SET status = ? WHERE id = ?', ['active', req.params.id]);

  // Generate round 1
  try {
    const roundResult = run('INSERT INTO rounds (tournament_id, round_number, status) VALUES (?, 1, ?)', [req.params.id, 'active']);
    const roundId = roundResult.lastInsertRowid;

    const matchups = createRoundMatchups(req.params.id, 1);
    for (const matchup of matchups) {
      run(`INSERT INTO matches (round_id, court_number, team1_player1, team1_player2, team2_player1, team2_player2)
        VALUES (?, ?, ?, ?, ?, ?)`,
        [roundId, matchup.court, matchup.team1[0], matchup.team1[1], matchup.team2[0], matchup.team2[1]]);
    }

    // Emit socket event
    if (req.io) req.io.emit('tournament:updated', { tournamentId: req.params.id });

    res.json({ success: true, roundId });
  } catch (err) {
    run('UPDATE tournaments SET status = ? WHERE id = ?', ['pending', req.params.id]);
    res.status(400).json({ error: err.message });
  }
});

// POST /api/tournaments/:id/next-round - Generate next round
router.post('/:id/next-round', (req, res) => {
  const tournament = get('SELECT * FROM tournaments WHERE id = ?', [req.params.id]);
  if (!tournament) return res.status(404).json({ error: 'Turneu negăsit' });
  if (tournament.status !== 'active') return res.status(400).json({ error: 'Turneul nu este activ' });

  // Check current round is completed
  const currentRound = get('SELECT * FROM rounds WHERE tournament_id = ? ORDER BY round_number DESC LIMIT 1', [req.params.id]);
  if (currentRound && currentRound.status !== 'completed') {
    return res.status(400).json({ error: 'Runda curentă nu este completă' });
  }

  const nextRoundNum = currentRound ? currentRound.round_number + 1 : 1;
  if (nextRoundNum > tournament.rounds_total) {
    return res.status(400).json({ error: 'Toate rundele au fost jucate' });
  }

  try {
    const { mode } = req.body;
    const roundResult = run('INSERT INTO rounds (tournament_id, round_number, status) VALUES (?, ?, ?)', [req.params.id, nextRoundNum, 'active']);
    const roundId = roundResult.lastInsertRowid;

    const matchups = createRoundMatchups(req.params.id, nextRoundNum, mode);
    for (const matchup of matchups) {
      run(`INSERT INTO matches (round_id, court_number, team1_player1, team1_player2, team2_player1, team2_player2)
        VALUES (?, ?, ?, ?, ?, ?)`,
        [roundId, matchup.court, matchup.team1[0], matchup.team1[1], matchup.team2[0], matchup.team2[1]]);
    }

    if (req.io) req.io.emit('tournament:updated', { tournamentId: req.params.id });

    res.json({ success: true, roundId, roundNumber: nextRoundNum });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// POST /api/tournaments/:id/override-matches - Manual override of team assignments
router.post('/:id/override-matches', (req, res) => {
  const { roundId, matches } = req.body;

  const round = get('SELECT * FROM rounds WHERE id = ? AND tournament_id = ?', [roundId, req.params.id]);
  if (!round) return res.status(404).json({ error: 'Rundă negăsită' });
  if (round.status === 'completed') return res.status(400).json({ error: 'Runda este deja completă' });

  // Delete existing matches for this round
  run('DELETE FROM matches WHERE round_id = ?', [roundId]);

  // Insert new matches
  for (const match of matches) {
    run(`INSERT INTO matches (round_id, court_number, team1_player1, team1_player2, team2_player1, team2_player2)
      VALUES (?, ?, ?, ?, ?, ?)`,
      [roundId, match.court, match.team1[0], match.team1[1], match.team2[0], match.team2[1]]);
  }

  if (req.io) req.io.emit('tournament:updated', { tournamentId: req.params.id });

  res.json({ success: true });
});

// POST /api/matches/:id/score - Submit score for a match
router.post('/matches/:id/score', (req, res) => {
  const { score_team1, score_team2 } = req.body;

  if (score_team1 === undefined || score_team2 === undefined) {
    return res.status(400).json({ error: 'Scorul este obligatoriu' });
  }

  const match = get('SELECT m.*, r.tournament_id FROM matches m JOIN rounds r ON m.round_id = r.id WHERE m.id = ?', [req.params.id]);
  if (!match) return res.status(404).json({ error: 'Meci negăsit' });

  // If score already existed, recalculate from scratch
  const hadScore = match.score_team1 !== null;

  run('UPDATE matches SET score_team1 = ?, score_team2 = ? WHERE id = ?', [score_team1, score_team2, req.params.id]);

  if (hadScore) {
    recalculateTournamentScores(match.tournament_id);
  } else {
    processMatchResult(req.params.id, score_team1, score_team2);
  }

  // Check if all matches in the round are scored
  const round = get('SELECT * FROM rounds WHERE id = ?', [match.round_id]);
  const unscoredCount = get('SELECT COUNT(*) as cnt FROM matches WHERE round_id = ? AND score_team1 IS NULL', [match.round_id]);

  if (unscoredCount.cnt === 0) {
    run('UPDATE rounds SET status = ? WHERE id = ?', ['completed', match.round_id]);
  }

  if (req.io) req.io.emit('tournament:updated', { tournamentId: match.tournament_id });

  res.json({ success: true });
});

// POST /api/tournaments/:id/finish - Finish tournament
router.post('/:id/finish', (req, res) => {
  const tournament = get('SELECT * FROM tournaments WHERE id = ?', [req.params.id]);
  if (!tournament) return res.status(404).json({ error: 'Turneu negăsit' });
  if (tournament.status !== 'active') return res.status(400).json({ error: 'Turneul nu este activ' });

  run('UPDATE tournaments SET status = ? WHERE id = ?', ['finished', req.params.id]);

  // Update ELO ratings
  updateEloRatings(req.params.id);

  // Update monthly stats
  updateMonthlyStats(req.params.id);

  if (req.io) req.io.emit('tournament:updated', { tournamentId: req.params.id });
  if (req.io) req.io.emit('tournament:finished', { tournamentId: req.params.id });

  res.json({ success: true });
});

// DELETE /api/tournaments/:id - Delete tournament
router.delete('/:id', (req, res) => {
  const tournament = get('SELECT * FROM tournaments WHERE id = ?', [req.params.id]);
  if (!tournament) return res.status(404).json({ error: 'Turneu negăsit' });

  // Delete all related data
  const rounds = all('SELECT id FROM rounds WHERE tournament_id = ?', [req.params.id]);
  for (const round of rounds) {
    run('DELETE FROM matches WHERE round_id = ?', [round.id]);
  }
  run('DELETE FROM rounds WHERE tournament_id = ?', [req.params.id]);
  run('DELETE FROM tournament_players WHERE tournament_id = ?', [req.params.id]);
  run('DELETE FROM tournaments WHERE id = ?', [req.params.id]);

  res.json({ success: true });
});

module.exports = router;
