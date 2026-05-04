const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, 'padelhub.db');

let db = null;

function saveDatabase() {
  if (db) {
    const data = db.export();
    fs.writeFileSync(DB_PATH, Buffer.from(data));
  }
}

async function initDatabase() {
  const SQL = await initSqlJs();

  if (fs.existsSync(DB_PATH)) {
    const fileBuffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(fileBuffer);
  } else {
    db = new SQL.Database();
  }

  db.run('PRAGMA journal_mode = WAL');
  db.run('PRAGMA foreign_keys = ON');

  db.run(`
    CREATE TABLE IF NOT EXISTS players (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      avatar TEXT DEFAULT NULL,
      elo_rating REAL DEFAULT 1200,
      created_at TEXT DEFAULT (datetime('now'))
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS tournaments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      date TEXT NOT NULL,
      status TEXT DEFAULT 'pending' CHECK(status IN ('pending','active','finished')),
      rounds_total INTEGER DEFAULT 5,
      courts INTEGER DEFAULT 2,
      win_points INTEGER DEFAULT 3,
      draw_points INTEGER DEFAULT 1,
      loss_points INTEGER DEFAULT 0,
      pairing_mode TEXT DEFAULT 'balanced' CHECK(pairing_mode IN ('random','balanced','top_together')),
      created_at TEXT DEFAULT (datetime('now'))
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS tournament_players (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tournament_id INTEGER NOT NULL,
      player_id INTEGER NOT NULL,
      total_points INTEGER DEFAULT 0,
      games_won INTEGER DEFAULT 0,
      games_lost INTEGER DEFAULT 0,
      FOREIGN KEY (tournament_id) REFERENCES tournaments(id),
      FOREIGN KEY (player_id) REFERENCES players(id),
      UNIQUE(tournament_id, player_id)
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS rounds (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tournament_id INTEGER NOT NULL,
      round_number INTEGER NOT NULL,
      status TEXT DEFAULT 'pending' CHECK(status IN ('pending','active','completed')),
      FOREIGN KEY (tournament_id) REFERENCES tournaments(id),
      UNIQUE(tournament_id, round_number)
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS matches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      round_id INTEGER NOT NULL,
      court_number INTEGER NOT NULL,
      team1_player1 INTEGER NOT NULL,
      team1_player2 INTEGER NOT NULL,
      team2_player1 INTEGER NOT NULL,
      team2_player2 INTEGER NOT NULL,
      score_team1 INTEGER DEFAULT NULL,
      score_team2 INTEGER DEFAULT NULL,
      FOREIGN KEY (round_id) REFERENCES rounds(id),
      FOREIGN KEY (team1_player1) REFERENCES players(id),
      FOREIGN KEY (team1_player2) REFERENCES players(id),
      FOREIGN KEY (team2_player1) REFERENCES players(id),
      FOREIGN KEY (team2_player2) REFERENCES players(id)
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS monthly_stats (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      player_id INTEGER NOT NULL,
      year INTEGER NOT NULL,
      month INTEGER NOT NULL,
      tournaments_played INTEGER DEFAULT 0,
      total_points INTEGER DEFAULT 0,
      total_games_won INTEGER DEFAULT 0,
      total_games_lost INTEGER DEFAULT 0,
      wins INTEGER DEFAULT 0,
      FOREIGN KEY (player_id) REFERENCES players(id),
      UNIQUE(player_id, year, month)
    )
  `);

  saveDatabase();
  return db;
}

function getDb() {
  if (!db) throw new Error('Database not initialized');
  return db;
}

// Helper: run a query and return all results as plain objects
function all(sql, params = []) {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const results = [];
  while (stmt.step()) {
    results.push(stmt.getAsObject());
  }
  stmt.free();
  return results;
}

// Helper: run a query and return the first result
function get(sql, params = []) {
  const results = all(sql, params);
  return results.length > 0 ? results[0] : null;
}

// Helper: run an insert/update/delete and return lastInsertRowid
function run(sql, params = []) {
  db.run(sql, params);
  const info = db.exec("SELECT last_insert_rowid() as id, changes() as changes");
  saveDatabase();
  return {
    lastInsertRowid: info[0]?.values[0]?.[0] ?? 0,
    changes: info[0]?.values[0]?.[1] ?? 0
  };
}

module.exports = { initDatabase, getDb, all, get, run, saveDatabase };
