const BASE = '/api';

async function request(url, options = {}) {
  const res = await fetch(`${BASE}${url}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
    body: options.body ? JSON.stringify(options.body) : undefined
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Eroare necunoscută');
  return data;
}

export const api = {
  // Players
  getPlayers: () => request('/players'),
  getPlayer: (id) => request(`/players/${id}`),
  createPlayer: (data) => request('/players', { method: 'POST', body: data }),
  updatePlayer: (id, data) => request(`/players/${id}`, { method: 'PUT', body: data }),
  deletePlayer: (id) => request(`/players/${id}`, { method: 'DELETE' }),

  // Tournaments
  getTournaments: () => request('/tournaments'),
  getTournament: (id) => request(`/tournaments/${id}`),
  createTournament: (data) => request('/tournaments', { method: 'POST', body: data }),
  updateTournament: (id, data) => request(`/tournaments/${id}`, { method: 'PUT', body: data }),
  deleteTournament: (id) => request(`/tournaments/${id}`, { method: 'DELETE' }),
  startTournament: (id) => request(`/tournaments/${id}/start`, { method: 'POST' }),
  nextRound: (id, mode) => request(`/tournaments/${id}/next-round`, { method: 'POST', body: { mode } }),
  overrideMatches: (id, roundId, matches) => request(`/tournaments/${id}/override-matches`, { method: 'POST', body: { roundId, matches } }),
  finishTournament: (id) => request(`/tournaments/${id}/finish`, { method: 'POST' }),

  // Matches
  submitScore: (matchId, score_team1, score_team2) => request(`/tournaments/matches/${matchId}/score`, { method: 'POST', body: { score_team1, score_team2 } }),

  // Leaderboard
  getMonthlyLeaderboard: (year, month) => request(`/leaderboard/monthly?year=${year}&month=${month}`),
  getAvailableMonths: () => request('/leaderboard/months'),

  // Network
  getNetworkInfo: () => request('/network/info'),
};
