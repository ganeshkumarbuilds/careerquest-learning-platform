import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Award, BookOpen, BriefcaseBusiness, Compass, FileText, Flag, GraduationCap, ListChecks, Map, MessagesSquare, Mic, Sparkles, Trophy, Video } from 'lucide-react';
import API from '../configs/axios';

const thresholds = [0, 400, 900, 1800, 3000, 4500, 6500];
const ranks = ['Explorer', 'Learner', 'Achiever', 'Expert', 'Master', 'Champion', 'Legend'];
const collections = [
  ['Learning', [
    [Map, 'Roadmap', '/roadmap'], [Flag, 'Daily missions', '/missions'],
    [Video, 'Lectures', '/lectures'], [ListChecks, 'Level quizzes', '/quiz'], [Sparkles, 'AI quiz', '/ai-quiz'],
  ]],
  ['Career preparation', [
    [FileText, 'Resume review', '/resume'], [MessagesSquare, 'Career advisor', '/career-advisor'],
    [Mic, 'Mock interview', '/mock-interview'], [Compass, 'Internships', '/internships'], [BriefcaseBusiness, 'Jobs', '/jobs'],
  ]],
  ['Achievements', [
    [Trophy, 'Leaderboard', '/leaderboard'], [Award, 'Badges', '/badges'], [GraduationCap, 'Certificate', '/certificate'],
  ]],
];
const activities = [
  ['roadmap', 'Complete a roadmap task', '/roadmap'],
  ['lecture', 'Watch a lecture', '/lectures'],
  ['quiz', 'Pass a quiz', '/quiz'],
];

export default function Dashboard() {
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const abort = new AbortController();
    API.get('/xp/dashboard', { signal: abort.signal })
      .then(({ data }) => setProfile(data))
      .catch(() => { if (!abort.signal.aborted) setError(true); });
    return () => abort.abort();
  }, [attempt]);
  if (error) return <div className="page-status" role="alert"><h1>Dashboard unavailable</h1><p>Please check your connection and try again.</p><button className="action-button" onClick={() => { setError(false); setAttempt(attempt + 1); }}>Try again</button></div>;
  if (!profile) return <p className="page-status" role="status">Loading your dashboard…</p>;

  const level = profile.level || 1;
  const xp = profile.xp || 0;
  const next = thresholds[level];
  const previous = thresholds[level - 1];
  const progress = next ? Math.max(0, Math.min(100, (xp - previous) / (next - previous) * 100)) : 100;
  const done = profile.daily?.day === new Date().toISOString().slice(0, 10) ? profile.daily.activities || [] : [];
  const recentBadges = (profile.badges || []).slice(-3).reverse();
  const stats = [
    ['Total XP', xp], ['Day streak', profile.streak || 0], ['Tasks done', profile.completedTasks?.length || 0],
    ['Quizzes passed', profile.quizzesPassed?.length || 0], ['Badges earned', profile.badges?.length || 0],
  ];

  return (
    <div className="dashboard">
      <div className="dashboard-title"><div><p className="eyebrow">Learning dashboard</p><h1>Welcome back{profile.name ? ', ' + profile.name.trim().split(/\s+/)[0] : ''}.</h1></div><span className="date-label">{new Intl.DateTimeFormat(undefined, { month: 'long', day: 'numeric', weekday: 'short' }).format(new Date())}</span></div>
      <section className="journey-grid">
        <div className="track-panel">
          <div className="contours" aria-hidden="true" />
          <p className="eyebrow"><BookOpen size={15} />Your career track</p>
          <h2>{profile.career || 'Full Stack Dev'}</h2>
          <p>Level {level} of 7 · {ranks[level - 1]}</p>
          <Link className="continue-link" to="/roadmap">Continue learning <span aria-hidden="true">→</span></Link>
        </div>
        <div className="goals-panel"><p className="eyebrow">Daily practice</p><h2>Today’s goals</h2>
          <ul>{activities.map(([key, label, to]) => <li key={key}><Link to={to}><span className={'goal-check ' + (done.includes(key) ? 'done' : '')} aria-label={done.includes(key) ? 'Completed' : 'Incomplete'}>{done.includes(key) ? '✓' : ''}</span>{label}<span className="row-arrow" aria-hidden="true">↗</span></Link></li>)}</ul>
        </div>
      </section>
      <section className="progress-panel" aria-label="Learning progress">
        <div className="progress-top"><h2>Level progress</h2><span>{next ? Math.max(0, next - xp).toLocaleString() + ' XP to level ' + (level + 1) : 'Maximum level reached'}</span></div>
        <progress aria-label="Progress to next level" value={progress} max="100" />
        <dl>{stats.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value.toLocaleString()}</dd></div>)}</dl>
        {(recentBadges.length > 0 || profile.daily?.missions?.length > 0) && (
          <div className="recent-awards"><h3>Recent achievements</h3>
            {recentBadges.map(badge => <Link key={badge} to="/badges">{badge}</Link>)}
            {profile.daily?.missions?.length > 0 && <Link to="/missions">Mission complete</Link>}
          </div>
        )}
      </section>
      <section className="tools-section"><h2>Explore your workspace</h2>
        <div className="collection-grid">{collections.map(([title, items]) => <section className="collection" key={title}><h3>{title}</h3><ul>{items.map(([Icon, label, to]) => <li key={to}><Link to={to}><Icon size={18} aria-hidden="true" />{label}<ArrowUpRight size={15} className="row-arrow" aria-hidden="true" /></Link></li>)}</ul></section>)}</div>
      </section>
    </div>
  );
}
