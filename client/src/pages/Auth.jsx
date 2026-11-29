import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import API from '../configs/axios';

const tracks = [
  ['Full Stack Dev', 'Web applications'],
  ['AI/ML Engineer', 'Machine learning'],
  ['UI/UX Designer', 'Product design'],
  ['Data Analyst', 'Data and insights'],
  ['DevOps Engineer', 'Cloud infrastructure'],
  ['Cybersecurity', 'Systems security'],
];

export default function Auth({ register = false }) {
  const { state } = useLocation();
  const [details, setDetails] = useState(() => ({
    name: '', email: '', password: '', career: tracks.some(([name]) => name === state?.career) ? state.career : '',
  }));
  const [selectingTrack, setSelectingTrack] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  function update(event) {
    setDetails({ ...details, [event.target.name]: event.target.value });
  }

  async function submit(event) {
    event.preventDefault();
    if (pending) return;
    setError('');
    if (register && !selectingTrack) {
      setSelectingTrack(true);
      return;
    }
    setPending(true);
    try {
      const payload = register ? details : { email: details.email, password: details.password };
      const { data } = await API.post(register ? '/auth/register' : '/auth/login', payload);
      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
      navigate('/dashboard', { replace: true });
    } catch (failure) {
      const status = failure.response?.status;
      setError(failure.response?.data?.msg || (status === 405
        ? 'The sign-in service is incorrectly routed. Please contact the site administrator.'
        : status >= 500 ? 'The account service is temporarily unavailable. Please try again shortly.'
        : failure.message || 'Unable to connect. Please try again.'));
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-cover" aria-label="About CareerQuest">
        <Link to="/" className="cq-brand"><span className="cq-mark" aria-hidden="true" />CareerQuest</Link>
        <div className="cover-intro">
          <h2>Your career<br />field guide<span>.</span></h2>
          <p>Choose a career track, build skills through daily practice, and see how far you’ve come.</p>
        </div>
        <div className="cover-landscape" aria-hidden="true">
          <div className="cover-sun" /><div className="peak peak-distant" /><div className="peak peak-mid" /><div className="peak peak-near" />
        </div>
        <div className="cover-caption"><span>6 career tracks</span><span>7 learning levels</span></div>
      </section>
      <section className="auth-body">
        <div className="auth-form-wrap">
          <Link to="/" className="mobile-brand cq-brand"><span className="cq-mark" aria-hidden="true" />CareerQuest</Link>
          <p className="eyebrow">{register ? 'Registration · Step ' + (selectingTrack ? '2' : '1') + ' of 2' : 'Student workspace'}</p>
          <h1>{register ? selectingTrack ? 'Pick your track' : 'Create an account' : 'Welcome back'}</h1>
          <p className="muted">{register ? selectingTrack ? 'Choose the roadmap you want to follow.' : 'Set up your profile to choose a career track.' : 'Sign in to continue your learning journey.'}</p>
          <form onSubmit={submit}>
            {error && <p className="form-error" role="alert">{error}</p>}
            {selectingTrack ? (
              <fieldset className="track-choices" disabled={pending}>
                <legend className="sr-only">Career track</legend>
                {tracks.map(([name, description]) => (
                  <label key={name}><input type="radio" required name="career" value={name} checked={details.career === name} onChange={update} /><span><strong>{name}</strong><small>{description}</small></span></label>
                ))}
              </fieldset>
            ) : (
              <div className="form-fields">
                {register && <label>Full name<input required name="name" autoComplete="name" placeholder="Your full name" value={details.name} onChange={update} /></label>}
                <label>Email address<input type="email" required name="email" autoComplete="email" placeholder="you@college.edu" value={details.email} onChange={update} /></label>
                <label>Password<input type="password" required name="password" autoComplete={register ? 'new-password' : 'current-password'} placeholder={register ? 'Create a password' : 'Enter your password'} value={details.password} onChange={update} /></label>
              </div>
            )}
            <button className="action-button" disabled={pending}>{pending ? 'Please wait…' : register ? selectingTrack ? 'Create account' : 'Choose career track' : 'Sign in'}<span aria-hidden="true">→</span></button>
            {selectingTrack && <button className="text-button" type="button" disabled={pending} onClick={() => { setError(''); setSelectingTrack(false); }}>← Back to details</button>}
          </form>
          <p className="auth-switch">{register ? 'Already have an account?' : 'New to CareerQuest?'} <Link to={register ? '/login' : '/register'}>{register ? 'Sign in' : 'Create an account'}</Link></p>
        </div>
      </section>
    </main>
  );
}
