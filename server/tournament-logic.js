const { all, get, run } = require('./database');

// Generate pairings for a round using the Americana format
function generatePairings(tournamentId, roundNumber, mode) {
  const tournament = get('SELECT * FROM tournaments WHERE id = ?', [tournamentId]);
  if (!tournament) throw new Error('Turneu negăsit');

  const players = all(`
    SELECT tp.*, p.name, p.elo_rating
    FROM tournament_players tp
    JOIN players p ON tp.player_id = p.id
    WHERE tp.tournament_id = ?
    ORDER BY tp.total_points DESC, tp.games_won DESC
  `, [tournamentId]);

  if (players.length < 4 || players.length % 2 !== 0) {
    throw new Error('Număr invalid de jucători (minim 4, număr par)');
  }

  // Get previous pairings to avoid repeats
  const previousPairings = getPreviousPairings(tournamentId);

  let pairs;
  const effectiveMode = mode || tournament.pairing_mode;

  if (roundNumber === 1 && effectiveMode === 'random') {
    pairs = generateRandomPairs(players);
  } else if (effectiveMode === 'random') {
    pairs = generateRandomPairs(players, previousPairings);
  } else if (effectiveMode === 'top_together') {
    pairs = generateTopTogetherPairs(players, previousPairings);
  } else {
    // balanced mode: mix top with bottom
    pairs = generateBalancedPairs(players, previousPairings);
  }

  // Create matches from pairs — limited by available courts
  // Each match needs 2 pairs (teams), so max matches = floor(pairs / 2)
  const maxMatchesByPairs = Math.floor(pairs.length / 2);
  const maxMatchesByCourts = tournament.courts || maxMatchesByPairs;
  const numMatches = Math.min(maxMatchesByPairs, maxMatchesByCourts);
  const matches = [];
  for (let i = 0; i < numMatches * 2; i += 2) {
    matches.push({
      court: Math.floor(i / 2) + 1,
      team1: pairs[i],
      team2: pairs[i + 1]
    });
  }

  return matches;
}

function getPreviousPairings(tournamentId) {
  const previousMatches = all(`
    SELECT m.* FROM matches m
    JOIN rounds r ON m.round_id = r.id
    WHERE r.tournament_id = ?
  `, [tournamentId]);

  const pairings = new Set();
  for (const match of previousMatches) {
    // Store both orderings
    const pair1 = [match.team1_player1, match.team1_player2].sort().join('-');
    const pair2 = [match.team2_player1, match.team2_player2].sort().join('-');
    pairings.add(pair1);
    pairings.add(pair2);
  }
  return pairings;
}

function isPairUsed(p1, p2, previousPairings) {
  const key = [p1, p2].sort().join('-');
  return previousPairings.has(key);
}

function generateRandomPairs(players, previousPairings = new Set()) {
  const maxAttempts = 100;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const shuffled = [...players].sort(() => Math.random() - 0.5);
    const pairs = [];
    let valid = true;

    for (let i = 0; i < shuffled.length; i += 2) {
      if (isPairUsed(shuffled[i].player_id, shuffled[i + 1].player_id, previousPairings)) {
        valid = false;
        break;
      }
      pairs.push([shuffled[i].player_id, shuffled[i + 1].player_id]);
    }

    if (valid || attempt === maxAttempts - 1) {
      // On last attempt, accept even with repeats
      if (!valid) {
        const shuffled2 = [...players].sort(() => Math.random() - 0.5);
        const fallbackPairs = [];
        for (let i = 0; i < shuffled2.length; i += 2) {
          fallbackPairs.push([shuffled2[i].player_id, shuffled2[i + 1].player_id]);
        }
        return fallbackPairs;
      }
      return pairs;
    }
  }
}

function generateTopTogetherPairs(players, previousPairings) {
  // Sort by points (descending), then pair adjacent players
  const sorted = [...players].sort((a, b) => {
    if (b.total_points !== a.total_points) return b.total_points - a.total_points;
    return b.games_won - a.games_won;
  });

  return pairWithAvoidance(sorted, previousPairings);
}

function generateBalancedPairs(players, previousPairings) {
  // Pair top player with bottom player, 2nd with 2nd-to-last, etc.
  const sorted = [...players].sort((a, b) => {
    if (b.total_points !== a.total_points) return b.total_points - a.total_points;
    return b.games_won - a.games_won;
  });

  const reordered = [];
  const half = Math.floor(sorted.length / 2);
  for (let i = 0; i < half; i++) {
    reordered.push(sorted[i]);
    reordered.push(sorted[sorted.length - 1 - i]);
  }

  return pairWithAvoidance(reordered, previousPairings);
}

function pairWithAvoidance(orderedPlayers, previousPairings) {
  // Try to pair adjacent players, swapping if the pairing was already used
  const pairs = [];
  const used = new Set();
  const available = [...orderedPlayers];

  while (available.length >= 2) {
    const p1 = available.shift();
    let bestIdx = 0;
    let bestScore = Infinity;

    for (let i = 0; i < available.length; i++) {
      const wasPaired = isPairUsed(p1.player_id, available[i].player_id, previousPairings);
      const score = (wasPaired ? 1000 : 0) + i; // Prefer closer in ranking, avoid repeats
      if (score < bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }

    const p2 = available.splice(bestIdx, 1)[0];
    pairs.push([p1.player_id, p2.player_id]);
  }

  return pairs;
}

// Create matchups for a round: pair teams against each other
function createRoundMatchups(tournamentId, roundNumber, mode) {
  const pairs = generatePairings(tournamentId, roundNumber, mode);
  return pairs; // Already formatted as matches with court assignments
}

// Process match results and update scores
function processMatchResult(matchId, scoreTeam1, scoreTeam2) {
  const match = get('SELECT m.*, r.tournament_id FROM matches m JOIN rounds r ON m.round_id = r.id WHERE m.id = ?', [matchId]);
  if (!match) throw new Error('Meci negăsit');

  const tournament = get('SELECT * FROM tournaments WHERE id = ?', [match.tournament_id]);

  // Update match score
  run('UPDATE matches SET score_team1 = ?, score_team2 = ? WHERE id = ?', [scoreTeam1, scoreTeam2, matchId]);

  // Determine points for each team
  let team1Points, team2Points;
  if (scoreTeam1 > scoreTeam2) {
    team1Points = tournament.win_points;
    team2Points = tournament.loss_points;
  } else if (scoreTeam1 < scoreTeam2) {
    team1Points = tournament.loss_points;
    team2Points = tournament.win_points;
  } else {
    team1Points = tournament.draw_points;
    team2Points = tournament.draw_points;
  }

  // Update each player's tournament stats
  const team1Players = [match.team1_player1, match.team1_player2];
  const team2Players = [match.team2_player1, match.team2_player2];

  for (const playerId of team1Players) {
    run(`UPDATE tournament_players SET
      total_points = total_points + ?,
      games_won = games_won + ?,
      games_lost = games_lost + ?
      WHERE tournament_id = ? AND player_id = ?`,
      [team1Points, scoreTeam1, scoreTeam2, match.tournament_id, playerId]);
  }

  for (const playerId of team2Players) {
    run(`UPDATE tournament_players SET
      total_points = total_points + ?,
      games_won = games_won + ?,
      games_lost = games_lost + ?
      WHERE tournament_id = ? AND player_id = ?`,
      [team2Points, scoreTeam2, scoreTeam1, match.tournament_id, playerId]);
  }
}

// Recalculate all tournament scores from match data (used after editing a score)
function recalculateTournamentScores(tournamentId) {
  // Reset all tournament player stats
  run('UPDATE tournament_players SET total_points = 0, games_won = 0, games_lost = 0 WHERE tournament_id = ?', [tournamentId]);

  const tournament = get('SELECT * FROM tournaments WHERE id = ?', [tournamentId]);
  const matches = all(`
    SELECT m.* FROM matches m
    JOIN rounds r ON m.round_id = r.id
    WHERE r.tournament_id = ? AND m.score_team1 IS NOT NULL
  `, [tournamentId]);

  for (const match of matches) {
    let team1Points, team2Points;
    if (match.score_team1 > match.score_team2) {
      team1Points = tournament.win_points;
      team2Points = tournament.loss_points;
    } else if (match.score_team1 < match.score_team2) {
      team1Points = tournament.loss_points;
      team2Points = tournament.win_points;
    } else {
      team1Points = tournament.draw_points;
      team2Points = tournament.draw_points;
    }

    const team1Players = [match.team1_player1, match.team1_player2];
    const team2Players = [match.team2_player1, match.team2_player2];

    for (const playerId of team1Players) {
      run(`UPDATE tournament_players SET
        total_points = total_points + ?,
        games_won = games_won + ?,
        games_lost = games_lost + ?
        WHERE tournament_id = ? AND player_id = ?`,
        [team1Points, match.score_team1, match.score_team2, tournamentId, playerId]);
    }

    for (const playerId of team2Players) {
      run(`UPDATE tournament_players SET
        total_points = total_points + ?,
        games_won = games_won + ?,
        games_lost = games_lost + ?
        WHERE tournament_id = ? AND player_id = ?`,
        [team2Points, match.score_team2, match.score_team1, tournamentId, playerId]);
    }
  }
}

// Update ELO ratings after a tournament
function updateEloRatings(tournamentId) {
  const matches = all(`
    SELECT m.* FROM matches m
    JOIN rounds r ON m.round_id = r.id
    WHERE r.tournament_id = ? AND m.score_team1 IS NOT NULL
  `, [tournamentId]);

  const K = 32; // ELO K-factor

  for (const match of matches) {
    const p1 = get('SELECT elo_rating FROM players WHERE id = ?', [match.team1_player1]);
    const p2 = get('SELECT elo_rating FROM players WHERE id = ?', [match.team1_player2]);
    const p3 = get('SELECT elo_rating FROM players WHERE id = ?', [match.team2_player1]);
    const p4 = get('SELECT elo_rating FROM players WHERE id = ?', [match.team2_player2]);

    const team1Avg = (p1.elo_rating + p2.elo_rating) / 2;
    const team2Avg = (p3.elo_rating + p4.elo_rating) / 2;

    const expected1 = 1 / (1 + Math.pow(10, (team2Avg - team1Avg) / 400));
    const expected2 = 1 - expected1;

    let actual1, actual2;
    if (match.score_team1 > match.score_team2) {
      actual1 = 1; actual2 = 0;
    } else if (match.score_team1 < match.score_team2) {
      actual1 = 0; actual2 = 1;
    } else {
      actual1 = 0.5; actual2 = 0.5;
    }

    const delta1 = K * (actual1 - expected1);
    const delta2 = K * (actual2 - expected2);

    // Update each player
    for (const pid of [match.team1_player1, match.team1_player2]) {
      run('UPDATE players SET elo_rating = elo_rating + ? WHERE id = ?', [delta1, pid]);
    }
    for (const pid of [match.team2_player1, match.team2_player2]) {
      run('UPDATE players SET elo_rating = elo_rating + ? WHERE id = ?', [delta2, pid]);
    }
  }
}

// Update monthly stats when a tournament finishes
function updateMonthlyStats(tournamentId) {
  const tournament = get('SELECT * FROM tournaments WHERE id = ?', [tournamentId]);
  const date = new Date(tournament.date);
  const year = date.getFullYear();
  const month = date.getMonth() + 1;

  const tPlayers = all('SELECT * FROM tournament_players WHERE tournament_id = ?', [tournamentId]);

  // Find the winner (player with most points)
  const sorted = [...tPlayers].sort((a, b) => {
    if (b.total_points !== a.total_points) return b.total_points - a.total_points;
    return b.games_won - a.games_won;
  });
  const winnerId = sorted.length > 0 ? sorted[0].player_id : null;

  for (const tp of tPlayers) {
    // Upsert monthly stats
    const existing = get('SELECT * FROM monthly_stats WHERE player_id = ? AND year = ? AND month = ?', [tp.player_id, year, month]);

    if (existing) {
      run(`UPDATE monthly_stats SET
        tournaments_played = tournaments_played + 1,
        total_points = total_points + ?,
        total_games_won = total_games_won + ?,
        total_games_lost = total_games_lost + ?,
        wins = wins + ?
        WHERE player_id = ? AND year = ? AND month = ?`,
        [tp.total_points, tp.games_won, tp.games_lost, tp.player_id === winnerId ? 1 : 0, tp.player_id, year, month]);
    } else {
      run(`INSERT INTO monthly_stats (player_id, year, month, tournaments_played, total_points, total_games_won, total_games_lost, wins)
        VALUES (?, ?, ?, 1, ?, ?, ?, ?)`,
        [tp.player_id, year, month, tp.total_points, tp.games_won, tp.games_lost, tp.player_id === winnerId ? 1 : 0]);
    }
  }
}

module.exports = {
  generatePairings,
  createRoundMatchups,
  processMatchResult,
  recalculateTournamentScores,
  updateEloRatings,
  updateMonthlyStats
};
