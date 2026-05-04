import { Routes, Route } from 'react-router-dom'
import Layout from './components/Layout'
import Dashboard from './pages/Dashboard'
import Players from './pages/Players'
import NewTournament from './pages/NewTournament'
import Tournament from './pages/Tournament'
import CastView from './pages/CastView'
import ScoreEntry from './pages/ScoreEntry'
import MonthlyLeaderboard from './pages/MonthlyLeaderboard'

function App() {
  return (
    <Routes>
      {/* Full-screen pages — no layout chrome */}
      <Route path="/cast/:tournamentId" element={<CastView />} />
      <Route path="/score/:id" element={<ScoreEntry />} />
      <Route element={<Layout />}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/players" element={<Players />} />
        <Route path="/tournament/new" element={<NewTournament />} />
        <Route path="/tournament/:id" element={<Tournament />} />
        <Route path="/leaderboard/monthly" element={<MonthlyLeaderboard />} />
      </Route>
    </Routes>
  )
}

export default App
