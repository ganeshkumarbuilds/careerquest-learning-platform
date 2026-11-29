import toast from 'react-hot-toast';
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import API from "../configs/axios";

export default function AIQuiz() {
  const navigate = useNavigate();

  const [topic, setTopic] = useState("");
  const [loading, setLoading] = useState(false);

  const [questions, setQuestions] = useState([]);

  const [ticket, setTicket] = useState("");
  const [quizTopic, setQuizTopic] = useState("");
  const [answers, setAnswers] = useState({});

  const [submitted, setSubmitted] = useState(false);

  const [score, setScore] = useState(0);

  const generateQuiz = async () => {
    if (!topic) return;

    try {
      setLoading(true);

      const { data } = await API.post(
        "/ai/generate-quiz",
        { topic }
      );

      setTicket(data.ticket);
      setQuizTopic(topic);
      setQuestions(data.questions || []);
      setSubmitted(false);
      setAnswers({});
      setScore(0);
    } catch (error) {
      toast.error(error.response?.data?.msg || "Failed to generate quiz");
    }

    setLoading(false);
  };

  const submitQuiz = async () => {
    setLoading(true);
    try {
      const { data } = await API.post("/ai/submit-quiz", {
        ticket, answers: questions.map((_, i) => answers[i]),
      });
      setScore(data.score);
      setSubmitted(true);
    } catch (error) {
      toast.error(error.response?.data?.msg || "Unable to submit quiz");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-500 to-indigo-600">

      <div className="bg-white shadow-sm">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center gap-4">

          <button
            onClick={() => navigate("/dashboard")}
            className="bg-gray-100 px-4 py-2 cursor-pointer rounded-xl"
          >
            ← Back
          </button>

          <h1 className="text-2xl font-black">
            🧠 AI Quiz Generator
          </h1>
        </div>
      </div>

      <div className="max-w-4xl mx-auto p-6">

        <div className="bg-white rounded-3xl p-6 shadow-lg mb-6">

          <h2 className="text-xl font-bold mb-4">
            Generate Quiz Using AI
          </h2>

          <div className="flex flex-col sm:flex-row gap-3">

            <input
              value={topic}
              onChange={(e) =>
                setTopic(e.target.value)
              }
              placeholder="React Hooks"
              className="min-w-0 flex-1 border rounded-xl px-4 py-3"
            />

            <button
              onClick={generateQuiz}
              disabled={loading}
              className="bg-purple-600 text-white px-6 py-3 cursor-pointer rounded-xl font-bold"
            >
              {loading
                ? "Generating..."
                : "Generate"}
            </button>

          </div>
        </div>

        {questions.length > 0 && (

          <div className="bg-white rounded-3xl p-6 shadow-lg">

            <h2 className="text-xl font-bold mb-6">
              Quiz on {quizTopic}
            </h2>

            {questions.map((q, index) => (

              <div
                key={index}
                className="mb-8"
              >

                <h3 className="font-bold mb-3">
                  {index + 1}. {q.question}
                </h3>

                <div className="space-y-2">

                  {q.options.map(
                    (option, optionIndex) => (

                      <button
                        key={optionIndex}
                        onClick={() =>
                          !loading && !submitted &&
                          setAnswers({
                            ...answers,
                            [index]: optionIndex,
                          })
                        }
                        className={`block w-full text-left px-4 py-3 cursor-pointer rounded-xl border ${
                          answers[index] === optionIndex
                            ? "bg-purple-100 border-purple-500"
                            : "bg-gray-50"
                        }`}
                      >
                        {option}
                      </button>

                    )
                  )}

                </div>
              </div>

            ))}

            {!submitted ? (
              <button
                onClick={submitQuiz}
                disabled={loading || Object.keys(answers).length !== questions.length}
                className="w-full bg-green-600 text-white cursor-pointer py-4 rounded-xl font-bold"
              >
                Submit Quiz
              </button>
            ) : (
              <div className="text-center bg-green-100 rounded-2xl p-6">

                <h2 className="text-3xl font-bold">
                  🎉 Score
                </h2>

                <p className="text-xl mt-3">
                  {score} / {questions.length}
                </p>

              </div>
            )}
          </div>

        )}
      </div>
    </div>
  );
}
