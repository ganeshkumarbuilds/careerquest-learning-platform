import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import API from '../configs/axios';

export default function Quiz() {
  const [levelIdx, setLevelIdx] = useState(0);
  const [answers, setAnswers] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [result, setResult] = useState(null);
  const [toast, setToast] = useState(null);
  const navigate = useNavigate();

  const [quizzes, setQuizzes] = useState([]);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    API.get('/quiz').then(({ data }) => setQuizzes(data)).catch(() => setFailed(true));
  }, []);
  if (failed) return <p role="alert">Unable to load quizzes. Refresh to retry.</p>;
  if (!quizzes.length) return <p>Loading quizzes...</p>;
  const quiz = quizzes[levelIdx];

  const showToast = (msg, color) => {
    setToast({ msg, color });
    setTimeout(() => setToast(null), 3000);
  };

  const handleSubmit = async () => {
    setSaving(true);
    try {
      const { data } = await API.post('/quiz/submit', {
        quizKey: `quiz-level-${quiz.level}`,
        answers: quiz.questions.map((_, i) => answers[i]),
      });
      setResult(data);
      setSubmitted(true);
    } catch (error) {
      showToast(error.response?.data?.msg || 'Unable to submit quiz. Try again.', 'bg-red-500');
    } finally {
      setSaving(false);
    }
  };

  const reset = () => {
    setAnswers({});
    setSubmitted(false);
    setResult(null);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-rose-50 via-orange-50 to-teal-50">
      {toast && (
        <div className={`fixed top-6 left-1/2 -translate-x-1/2 ${toast.color} text-white px-6 py-3 rounded-2xl font-bold text-sm z-50 shadow-lg`}>
          {toast.msg}
        </div>
      )}

      <nav className="bg-white/80 backdrop-blur border-b border-gray-200 sticky top-0 z-40">
        <div className="max-w-3xl mx-auto px-6 py-4 flex items-center gap-3">
          <button onClick={() => navigate('/roadmap')} className="text-gray-400 hover:text-gray-600 cursor-pointer">←</button>
          <span className="text-xl font-black text-gray-800">🧠 Quiz</span>
        </div>
      </nav>

      <div className="max-w-3xl mx-auto px-6 py-8">

        {/* Level Selector */}
        <div className="flex gap-2 overflow-x-auto pb-2 mb-8">
          {quizzes.map((q, i) => (
            <button key={i} disabled={saving} onClick={() => { setLevelIdx(i); reset(); }}
              className={`flex-shrink-0 px-4 py-2 rounded-xl text-sm font-bold transition cursor-pointer
                ${levelIdx === i ? 'bg-pink-500 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:border-pink-300'}`}>
              Level {q.level}
            </button>
          ))}
        </div>

        {/* Quiz Card */}
        <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-8">
          <h2 className="text-2xl font-black text-gray-800 mb-2">{quiz.title}</h2>
          <p className="text-gray-400 text-sm mb-8">Answer all 3 questions. Score 2/3 to earn +150 XP!</p>

          <div className="flex flex-col gap-8">
            {quiz.questions.map((q, qi) => (
              <div key={qi}>
                <p className="font-bold text-gray-800 mb-3">Q{qi + 1}. {q.q}</p>
                <div className="flex flex-col gap-2">
                  {q.options.map((opt, oi) => {
                    let style = 'bg-gray-50 border border-gray-200 text-gray-700 hover:border-pink-300';
                    if (submitted) {
                      if (oi === result.correct[qi]) style = 'bg-green-50 border border-green-400 text-green-700';
                      else if (answers[qi] === oi) style = 'bg-red-50 border border-red-400 text-red-700';
                    } else if (answers[qi] === oi) {
                      style = 'bg-pink-50 border border-pink-400 text-pink-700';
                    }
                    return (
                      <button key={oi} disabled={saving} onClick={() => !submitted && setAnswers({ ...answers, [qi]: oi })}
                        className={`text-left px-4 py-3 rounded-xl text-sm font-medium transition cursor-pointer ${style}`}>
                        {opt}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Result */}
          {submitted && (
            <div className={`mt-8 p-5 rounded-2xl text-center ${result.score >= 2 ? 'bg-green-50 border border-green-200' : 'bg-red-50 border border-red-200'}`}>
              <p className="text-3xl font-black mb-2">{result.score >= 2 ? '🎉 Passed!' : '😢 Failed'}</p>
              <p className="font-bold text-gray-700">Score: {result.score}/3</p>
              <p className="text-sm text-gray-500 mt-1">{result.score >= 2 ? (result.earned ? `+${result.earned} XP earned!` : 'Previously completed') : 'Need 2/3 to pass. Try again!'}</p>
              {result.score < 2 && (
                <button onClick={reset}
                  className="mt-4 bg-orange-400 text-white px-6 py-2 rounded-xl font-bold text-sm cursor-pointer hover:bg-pink-400 transition">
                  Try Again
                </button>
              )}
            </div>
          )}

          {!submitted && (
            <button onClick={handleSubmit}
              disabled={saving || Object.keys(answers).length < 3}
              className="w-full mt-8 bg-blue-500 hover:bg-blue-600 text-white font-bold rounded-xl py-4 text-sm transition cursor-pointer disabled:opacity-40">
              Submit Quiz →
            </button>
          )}
        </div>
      </div>
    </div>
  );
}