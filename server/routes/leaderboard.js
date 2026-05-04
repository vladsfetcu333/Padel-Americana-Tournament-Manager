const express = require('express');
const router = express.Router();
const { all, get } = require('../database');

// GET /api/leaderboard/monthly - Current month leaderboard
router.get('/monthly', (req, res) => {
  const now = new Date();
  const year = parseInt(req.query.year) || now.getFullYear();
  const month = parseInt(req.query.month) || (now.getMonth() + 1);

  const stats = all(`
    SELECT ms.*, p.name, p.avatar, p.elo_rating
    FROM monthly_stats ms
    JOIN players p ON ms.player_id = p.id
    WHERE ms.year = ? AND ms.month = ?
    ORDER BY ms.total_points DESC, ms.total_games_won DESC
  `, [year, month]);

  res.json({ year, month, stats });
});

// GET /api/leaderboard/months - List available months
router.get('/months', (req, res) => {
  const months = all(`
    SELECT DISTINCT year, month
    FROM monthly_stats
    ORDER BY year DESC, month DESC
  `);
  res.json(months);
});

module.exports = router;
