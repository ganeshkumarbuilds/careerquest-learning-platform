import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowRight, BookOpen, Compass, Flag, Map, Mic, Sparkles } from 'lucide-react';
import tracks from '../data/roadmap.json';
import './home.css';

const features = [
  [Map, 'Follow a roadmap', 'Work through lectures and hands-on tasks in the order your career track lays them out.'],
  [Flag, 'Build a learning streak', 'Take quizzes, complete daily missions, and earn XP toward badges and certificates.'],
  [Mic, 'Rehearse for interviews', 'Practise with an AI interviewer and get feedback on your answers and résumé.'],
  [Compass, 'Find your next role', 'Explore internships and jobs for your track, or ask the career advisor where to focus.'],
];

export default function Home() {
  const [track, setTrack] = useState('Full Stack Dev');
  const signedIn = Boolean(localStorage.getItem('token'));
  const start = signedIn ? '/dashboard' : '/register';
  const levels = tracks[track];
  return (
    <div className="home">
      <header className="field-nav">
        <Link className="cq-brand" to="/"><span className="cq-mark" aria-hidden="true" />CareerQuest</Link>
        <nav aria-label="Main navigation">
          <a href="#tracks">Career tracks</a><a href="#features">Features</a>
          <Link className="field-nav-action" to={signedIn ? '/dashboard' : '/login'}>{signedIn ? 'Dashboard' : 'Sign in'} <ArrowRight size={15} /></Link>
        </nav>
      </header>
      <main>
        <section className="field-hero">
          <div className="field-intro">
            <p className="eyebrow"><Compass size={16} /> A student’s career field guide</p>
            <h1>Find your path.<br /><em>Build your skills.</em></h1>
            <p>Choose a career track and turn it into a daily practice, from your first lesson to your next interview.</p>
            <div className="field-actions"><Link className="field-primary" to={start}>{signedIn ? 'Open dashboard' : 'Start your journey'} <ArrowRight size={18} /></Link><a href="#tracks">Explore tracks <ArrowDown size={15} /></a></div>
          </div>
          <figure className="field-poster" aria-label="Illustrated mountain landscape with a sunrise over three green ridgelines">
            <div className="poster-heading"><span>CareerQuest</span><Compass size={32} strokeWidth={1.2} /></div>
            <div className="cover-landscape" aria-hidden="true"><div className="cover-sun" /><div className="peak peak-distant" /><div className="peak peak-mid" /><div className="peak peak-near" /></div>
            <figcaption><span>The learning atlas</span><span>6 tracks · 7 levels</span></figcaption>
          </figure>
        </section>
        <section id="tracks" className="field-section">
          <p className="eyebrow"><Map size={15} /> Explore the atlas</p>
          <h2>Where do you want to go?</h2>
          <div className="field-explorer">
            <div className="field-select" role="group" aria-label="Explore a career track">
              {Object.keys(tracks).map(name => <button key={name} type="button" aria-pressed={track === name} onClick={() => setTrack(name)}>{name}<ArrowRight size={16} /></button>)}
            </div>
            <div className="field-sample" aria-live="polite">
              <p className="eyebrow"><BookOpen size={14} /> {track} · Level 1 preview</p>
              <h3>{levels[0].title}</h3><p>{levels[0].desc}</p>
              <ul>{levels[0].tasks.slice(0, 3).map(task => <li key={task}>{task}</li>)}</ul>
              <Link to={signedIn ? '/roadmap' : '/register'} state={signedIn ? undefined : { career: track }}>{signedIn ? 'Open my roadmap' : 'Choose this track'} <ArrowRight size={16} /></Link>
            </div>
          </div>
        </section>
        <section id="features" className="field-section field-features">
          <p className="eyebrow"><Sparkles size={15} /> Inside CareerQuest</p>
          <h2>Your learning toolkit.</h2>
          <div>{features.map(([Icon, title, detail]) => <article key={title}><Icon size={23} strokeWidth={1.6} /><h3>{title}</h3><p>{detail}</p></article>)}</div>
        </section>
      </main>
      <footer className="field-footer"><Link to="/" className="cq-brand"><span className="cq-mark" aria-hidden="true" />CareerQuest</Link><Link to={start}>{signedIn ? 'Open dashboard' : 'Create an account'} <ArrowRight size={16} /></Link></footer>
    </div>
  );
}
