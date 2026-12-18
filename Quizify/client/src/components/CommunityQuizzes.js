import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiFetch } from "../api";

export default function CommunityQuizzes() {
  const navigate = useNavigate();
  const [quizzes, setQuizzes] = useState([]);
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [cloningId, setCloningId] = useState(null);

  useEffect(() => {
    const params = new URLSearchParams();
    if (search.trim()) params.set("search", search.trim());
    let active = true;
    apiFetch(`/api/community/quizzes?${params}`)
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Unable to load community quizzes.");
        if (active) setQuizzes(data.quizzes);
      })
      .catch((error) => { if (active) setMessage(error.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [search]);

  async function cloneQuiz(quizId) {
    setCloningId(quizId);
    setMessage("");
    try {
      const response = await apiFetch(`/api/quizzes/${quizId}/clone`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({}) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to clone this quiz.");
      navigate(`/quiz/${data.quiz.id}`);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setCloningId(null);
    }
  }

  return <section className="dashboard-content community-content" aria-labelledby="community-title">
    <div className="dashboard-heading"><div><p className="eyebrow"><span className="eyebrow-dot" /> COMMUNITY LIBRARY</p><h1 id="community-title">Quizzes from the community</h1><p className="intro-copy">Browse public, approved quizzes and make a private copy to adapt.</p></div><Link className="button button-primary" to="/custom-quiz">Create a quiz <span aria-hidden="true">↗</span></Link></div>
    <label className="community-search">Search public quizzes<input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search titles" /></label>
    {message && <p className="form-message" role="status">{message}</p>}
    {loading ? <p className="empty-state">Loading community quizzes...</p> : quizzes.length ? <div className="quiz-grid">{quizzes.map((quiz) => <article className="quiz-tile" key={quiz.id}><div className="quiz-tile-top"><span>{quiz.subject}</span><span className={`difficulty difficulty-${quiz.difficulty.toLowerCase()}`}>{quiz.difficulty.toLowerCase()}</span></div><h2>{quiz.title}</h2><p className="quiz-tile-category">{quiz.category} · by {quiz.creator?.name || "QuickQuiz member"}</p><div className="quiz-tile-meta"><span>{quiz.questionCount} questions</span><span>{quiz.timeLimitSec}s each</span></div><div className="community-actions"><Link className="text-link" to={`/quiz/${quiz.id}`}>Play <span aria-hidden="true">↗</span></Link><button className="text-button" type="button" disabled={cloningId === quiz.id} onClick={() => cloneQuiz(quiz.id)}>{cloningId === quiz.id ? "Copying..." : "Clone to my quizzes"}</button></div></article>)}</div> : <p className="empty-state">No public quizzes found. Try another search.</p>}
  </section>;
}
