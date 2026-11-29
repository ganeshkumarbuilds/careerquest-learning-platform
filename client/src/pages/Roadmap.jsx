import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import API from '../configs/axios';
import { learningResource } from '../data/learningResources';

export default function Roadmap() {
  const [user, setUser] = useState(null);
  const [levels, setLevels] = useState([]);
  const [failed, setFailed] = useState(false);
  const [expanded, setExpanded] = useState(null);
  const submitting = useRef(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchUser = async () => {
      try {
        const { data } = await API.get('/xp/dashboard');
        const response = await API.get(`/roadmaps/${encodeURIComponent(data.career)}`);
        setLevels(response.data.levels);
        setUser(data);
      } catch {
        setFailed(true);
      }
    };
    fetchUser();
  }, []);

  const showToast = (msg, color) => {
    setToast({ msg, color });
    setTimeout(() => setToast(null), 2500);
  };

  const toggleTask = async (levelIdx, taskIdx) => {
    const key = `level-${levelIdx}-task-${taskIdx}`;
    if (submitting.current || user.completedTasks.includes(key)) return;
    submitting.current = true;
    setSaving(true);
    try {
      const { data } = await API.post('/xp/complete-task', { taskKey: key });
      setUser(prev => ({ ...prev, ...data }));
      showToast(`+${data.earned} XP earned!`, 'bg-green-500');
    } catch (error) {
      if (error.response?.status === 401) return;
      // Another tab, or a request whose response was lost, may have earned the award.
      try {
        const { data } = await API.get('/xp/dashboard');
        setUser(data);
        showToast(data.completedTasks.includes(key) ? 'Task already completed.' :
          error.response?.data?.msg || 'Unable to save this task. Try again.', 'bg-gray-500');
      } catch {
        setFailed(true);
      }
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  };

  const isDone = (li, ti) => user.completedTasks.includes(`level-${li}-task-${ti}`);

  const career = user?.career || 'Full Stack Dev';
  if (failed) return <p role='alert'>Unable to load your roadmap. Refresh to retry.</p>;
  if (!user) return <p>Loading roadmap...</p>;

  const thresholds = [0, 400, 900, 1800, 3000, 4500, 6500];
  const userLevel = user?.level || 1;
  const userXP = user?.xp || 0;
  const nextXP = thresholds[userLevel] ?? thresholds.at(-1);
  const prevXP = thresholds[userLevel - 1] || 0;
  const progress = nextXP > prevXP ? Math.round(((userXP - prevXP) / (nextXP - prevXP)) * 100) : 100;

  return (
    <div className="min-h-screen bg-teal-200">

      {toast && (
        <div className={`fixed top-6 left-1/2 -translate-x-1/2 ${toast.color} text-white px-6 py-3 rounded-2xl font-bold text-sm z-50 shadow-lg`}>
          {toast.msg}
        </div>
      )}

      <nav className="bg-white/50 backdrop-blur border-b border-gray-200 sticky top-0 z-40">
        <div className="max-w-4xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={() => navigate('/dashboard')} className="text-gray-400 hover:text-gray-600 cursor-pointer">←</button>
            <span className="text-xl font-black text-gray-800">🗺️ {career} Roadmap</span>
          </div>
          <div className="flex items-center gap-3">
            <div className="bg-yellow-50 border border-yellow-200 rounded-full px-4 py-1.5 text-yellow-600 font-bold text-sm">⚡ {userXP} XP</div>
            <div className="bg-pink-50 border border-pink-200 rounded-full px-4 py-1.5 text-pink-600 font-bold text-sm">Level {userLevel}</div>
          </div>
        </div>
      </nav>

      <div className="max-w-4xl mx-auto px-6 py-8">

        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 mb-8">
          <div className="flex justify-between mb-2">
            <span className="text-sm font-bold text-gray-600">Level {userLevel} Progress</span>
            <span className="text-sm font-bold text-gray-600">{userXP} / {nextXP} XP</span>
          </div>
          <div className="w-full bg-gray-100 rounded-full h-3 overflow-hidden">
            <div className="h-full bg-gradient-to-r from-pink-400 to-teal-400 rounded-full transition-all duration-700"
              style={{ width: `${progress}%` }} />
          </div>
          <p className="text-xs text-gray-400 mt-2">{userLevel >= 7 ? 'Maximum level reached' : `${progress}% to Level ${userLevel + 1}`}</p>
        </div>

        <div className="flex flex-col gap-4">
          {levels.map((lvl, idx) => {
            const unlocked = userXP >= lvl.xp;
            const isCurrent = userLevel === lvl.level;
            const isOpen = expanded === idx;
            const allDone = lvl.tasks.every((_, ti) => isDone(idx, ti));

            return (
              <div key={lvl.level} className={`bg-white rounded-2xl border shadow-sm overflow-hidden transition-all
                ${isCurrent ? 'border-emerald-400' : 'border-gray-100'}
                ${!unlocked ? 'opacity-50' : ''}`}>

                <button type="button" disabled={!unlocked} aria-expanded={isOpen && unlocked} onClick={() => setExpanded(isOpen ? null : idx)}
                  className={`w-full text-left flex items-center gap-4 p-5 ${unlocked ? 'cursor-pointer ' : 'cursor-not-allowed'} transition`}>
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center text-lg font-black flex-shrink-0
                    ${allDone ? 'bg-green-100 text-green-600' : unlocked ? 'bg-pink-100 text-pink-600' : 'bg-gray-100 text-gray-400'}`}>
                    {unlocked ? (allDone ? '✓' : lvl.level) : '🔒'}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-black text-gray-800">{lvl.title}</span>
                      {isCurrent && <span className="text-xs bg-pink-100 text-pink-600 px-2 py-0.5 rounded-full font-bold">Current</span>}
                      {allDone && <span className="text-xs bg-green-100 text-green-600 px-2 py-0.5 rounded-full font-bold">Done ✓</span>}
                    </div>
                    <p className="text-xs text-gray-800">{lvl.desc}</p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="text-xs font-bold text-pink-500">{lvl.xp} XP</p>
                    {unlocked && <p className="text-gray-800 font-semibold text-lg">{isOpen ? '▲' : '▼'}</p>}
                  </div>
                </button>

                {isOpen && unlocked && (
                  <div className="border-t border-gray-100 bg-gray-50">
                    <div className="p-5">
                      <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-3">✅ Tasks — +80 XP each</p>
                      <div className="flex flex-col gap-2">
                        {lvl.tasks.map((task, ti) => {
                          const done = isDone(idx, ti);
                          return (
                            <button type="button" key={ti} disabled={done || saving} onClick={() => toggleTask(idx, ti)}
                              className={`flex items-center text-left gap-3 p-3 rounded-xl cursor-pointer disabled:cursor-default transition
                                ${done ? 'bg-green-50 border border-green-200' : 'bg-white border border-gray-200 hover:border-pink-200'}`}>
                              <span className={`w-5 h-5 rounded-md flex-shrink-0 flex items-center justify-center text-xs font-black
                                ${done ? 'bg-green-500 text-white' : 'border-2 border-gray-200'}`}>
                                {done ? '✓' : ''}
                              </span>
                              <span className={`text-sm ${done ? 'line-through text-gray-400' : 'text-gray-700'}`}>{task}</span>
                              {done && <span className="ml-auto text-xs font-bold text-green-500">+80 XP</span>}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="px-5 pb-5">
                      <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-3">📺 YouTube Resources</p>
                      <div className="flex flex-col gap-2">
                        {lvl.resources.map(resource => learningResource(user.career, resource)).map((r, ri) => (
                          <a key={ri} href={r.url} target="_blank" rel="noopener noreferrer"
                            className="flex items-center gap-3 p-3 bg-white border border-gray-200 rounded-xl hover:border-teal-300 transition group">
                            <div className="w-8 h-8 bg-red-100 rounded-lg flex items-center justify-center flex-shrink-0">▶️</div>
                            <div className="flex-1">
                              <p className="text-sm font-semibold text-gray-700 group-hover:text-teal-600">{r.displayTitle || r.title}</p>
                              <p className="text-xs text-gray-400">📺 {r.channel}</p>
                            </div>
                            <span className="text-xs text-teal-500 font-bold">Watch →</span>
                          </a>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
