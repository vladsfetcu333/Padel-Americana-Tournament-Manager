const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const path = require('path');
const { initDatabase } = require('./database');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST', 'PUT', 'DELETE'] }
});

const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());

// Attach io to requests so routes can emit events
app.use((req, res, next) => {
  req.io = io;
  next();
});

// Socket.io connection handling
io.on('connection', (socket) => {
  console.log('Client conectat:', socket.id);

  socket.on('join:tournament', (tournamentId) => {
    socket.join(`tournament:${tournamentId}`);
  });

  socket.on('disconnect', () => {
    console.log('Client deconectat:', socket.id);
  });
});

// API Routes
const playersRouter = require('./routes/players');
const tournamentsRouter = require('./routes/tournaments');
const leaderboardRouter = require('./routes/leaderboard');
const networkRouter = require('./routes/network');

app.use('/api/players', playersRouter);
app.use('/api/tournaments', tournamentsRouter);
app.use('/api/leaderboard', leaderboardRouter);
app.use('/api/network', networkRouter);

// Serve static frontend in production
const clientDist = path.join(__dirname, '..', 'client', 'dist');
app.use(express.static(clientDist));
app.get('*', (req, res) => {
  if (!req.path.startsWith('/api')) {
    res.sendFile(path.join(clientDist, 'index.html'));
  }
});

// Initialize database and start server
async function start() {
  await initDatabase();
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`\n🏸 Padel Hub server pornit pe http://localhost:${PORT}`);
    console.log(`   Accesibil în rețea la http://0.0.0.0:${PORT}\n`);
  });
}

start().catch(err => {
  console.error('Eroare la pornire:', err);
  process.exit(1);
});
