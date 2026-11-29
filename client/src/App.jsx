import { Toaster } from 'react-hot-toast';
import { BrowserRouter, Navigate, Outlet, Route, Routes, Link, useNavigate } from 'react-router-dom';
import { useSyncExternalStore } from 'react';
import Auth from './pages/Auth';
import Home from './pages/Home';
import Dashboard from './pages/Dashboard';
import Roadmap from './pages/Roadmap';
import Quiz from './pages/Quiz';
import Leaderboard from './pages/Leaderboard';
import Badges from './pages/Badges';
import Lectures from './pages/Lectures';
import Resume from './pages/Resume';
import Jobs from './pages/Jobs';
import CareerAdvisor from './pages/CareerAdvisor';
import AIQuiz from './pages/AIQuiz';
import MockInterview from './pages/MockInterview';
import Internships from './pages/Internships';
import DailyMissions from './pages/DailyMissions';
import Certificate from './pages/Certificate';

const pages = {
  dashboard: Dashboard, roadmap: Roadmap, missions: DailyMissions, lectures: Lectures,
  quiz: Quiz, leaderboard: Leaderboard, badges: Badges, certificate: Certificate,
  resume: Resume, jobs: Jobs, internships: Internships, 'career-advisor': CareerAdvisor,
  'ai-quiz': AIQuiz, 'mock-interview': MockInterview,
};

function subscribe(notify) {
  window.addEventListener('storage', notify);
  return () => window.removeEventListener('storage', notify);
}

function Workspace() {
  const token = useSyncExternalStore(subscribe, () => localStorage.getItem('token'));
  const navigate = useNavigate();
  if (!token) return <Navigate to="/login" replace />;
  function logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login', { replace: true });
  }
  return (
    <div className="workspace" key={token}>
      <header className="workspace-header">
        <div className="header-inner">
          <Link to="/dashboard" className="cq-brand"><span className="cq-mark" aria-hidden="true" />CareerQuest</Link>
          <nav aria-label="Workspace"><Link to="/dashboard">Dashboard</Link><button onClick={logout}>Sign out</button></nav>
        </div>
      </header>
      <main><Outlet /></main>
      <Toaster position="bottom-center" toastOptions={{ duration: 4200 }} />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter><Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Auth key="login" />} />
      <Route path="/register" element={<Auth key="register" register />} />
      <Route element={<Workspace />}>{Object.entries(pages).map(([path, Page]) => <Route key={path} path={path} element={<Page />} />)}</Route>
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes></BrowserRouter>
  );
}
