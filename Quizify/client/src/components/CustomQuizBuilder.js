import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiFetch } from "../api";

export default function CustomQuizBuilder() {
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [filter, setFilter] = useState("TO_REVIEW");
  const [sourceSubject, setSourceSubject] = useState("");
  const [sourceCategory, setSourceCategory] = useState("");
  const [sourceDifficulty, setSourceDifficulty] = useState("");
  const [form, setForm] = useState({ title: "My review quiz", subject: "General", category: "Review", difficulty: "MEDIUM", timeLimitSec: 15 });
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiFetch("/api/student/analysis")
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Unable to load review questions.");
        setItems(data.items.filter((item) => item.status !== "NEW"));
      })
      .catch((error) => setMessage(error.message))
      .finally(() => setLoading(false));
  }, []);

  const subjects = useMemo(() => [...new Set(items.map((item) => item.quiz.subject))].sort(), [items]);
  const categories = useMemo(() => [...new Set(items.filter((item) => !sourceSubject || item.quiz.subject === sourceSubject).map((item) => item.quiz.category))].sort(), [items, sourceSubject]);
  const visibleItems = useMemo(() => items.filter((item) => (filter === "ALL" || (filter === "BOOKMARKED" ? item.bookmarked : item.status === filter)) && (!sourceSubject || item.quiz.subject === sourceSubject) && (!sourceCategory || item.quiz.category === sourceCategory) && (!sourceDifficulty || item.difficulty === sourceDifficulty)), [items, filter, sourceSubject, sourceCategory, sourceDifficulty]);
  const selectedQuestions = useMemo(() => items.filter((item) => selectedIds.includes(item.id)), [items, selectedIds]);

  function toggleQuestion(id) {
    setSelectedIds((previous) => previous.includes(id) ? previous.filter((itemId) => itemId !== id) : [...previous, id]);
  }

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    try {
      const response = await apiFetch("/api/student/custom-quizzes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, timeLimitSec: Number(form.timeLimitSec), questionIds: selectedIds }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to create your custom quiz.");
      navigate(`/quiz/${data.quiz.id}`);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setSaving(false);
    }
  }

  return <section className="dashboard-content custom-quiz-content" aria-labelledby="custom-quiz-title">
    <div className="dashboard-heading"><div><p className="eyebrow"><span className="eyebrow-dot" /> PERSONAL PRACTICE</p><h1 id="custom-quiz-title">Build a custom quiz</h1><p className="intro-copy">Pull together questions you missed or bookmarked.</p></div><Link className="text-link" to="/analysis">View analysis <span aria-hidden="true">↗</span></Link></div>
    <form className="custom-quiz-form" onSubmit={submit}>
      <div className="builder-fields"><label>Quiz title<input value={form.title} maxLength={120} minLength={3} onChange={(event) => setForm({ ...form, title: event.target.value })} required /></label><label>Subject<input value={form.subject} maxLength={80} onChange={(event) => setForm({ ...form, subject: event.target.value })} required /></label><label>Category<input value={form.category} maxLength={80} onChange={(event) => setForm({ ...form, category: event.target.value })} required /></label><label>Difficulty<select value={form.difficulty} onChange={(event) => setForm({ ...form, difficulty: event.target.value })}><option value="EASY">Easy</option><option value="MEDIUM">Medium</option><option value="HARD">Hard</option></select></label><label>Seconds per question<input type="number" min="5" max="180" value={form.timeLimitSec} onChange={(event) => setForm({ ...form, timeLimitSec: event.target.value })} required /></label></div>
      <div className="panel-heading"><div><p className="eyebrow">QUESTION BANK</p><h2>Choose questions</h2></div><span>{selectedIds.length} selected</span></div>
      <nav className="analysis-filters" aria-label="Question source">{[["TO_REVIEW", "To review"], ["BOOKMARKED", "Bookmarked"], ["ALL", "All eligible"]].map(([key, label]) => <button className={filter === key ? "analysis-filter-active" : ""} type="button" aria-pressed={filter === key} onClick={() => setFilter(key)} key={key}>{label}</button>)}</nav>
      <div className="builder-fields source-filters"><label>Topic<select value={sourceSubject} onChange={(event) => { setSourceSubject(event.target.value); setSourceCategory(""); }}><option value="">All topics</option>{subjects.map((subject) => <option key={subject}>{subject}</option>)}</select></label><label>Category<select value={sourceCategory} onChange={(event) => setSourceCategory(event.target.value)}><option value="">All categories</option>{categories.map((category) => <option key={category}>{category}</option>)}</select></label><label>Question difficulty<select value={sourceDifficulty} onChange={(event) => setSourceDifficulty(event.target.value)}><option value="">Any difficulty</option><option value="EASY">Easy</option><option value="MEDIUM">Medium</option><option value="HARD">Hard</option></select></label></div>
      {loading ? <p className="empty-state">Loading eligible questions...</p> : visibleItems.length ? <div className="custom-question-list">{visibleItems.map((item) => <label className="custom-question-choice" key={item.id}><input type="checkbox" checked={selectedIds.includes(item.id)} onChange={() => toggleQuestion(item.id)} /><span><strong>{item.prompt}</strong><small>{item.quiz.title} · {item.status.replace("_", " ")}{item.bookmarked ? " · Bookmarked" : ""}</small></span><span className="analysis-type">{item.type.replaceAll("_", " ")}</span></label>)}</div> : <p className="empty-state">No eligible questions yet. Attempt a quiz or bookmark questions first.</p>}
      {message && <p className="form-message" role="status">{message}</p>}
      <button className="button button-primary" type="submit" disabled={saving || selectedQuestions.length === 0}>{saving ? "Creating..." : `Create and play ${selectedIds.length || ""} questions`}<span aria-hidden="true">↗</span></button>
    </form>
  </section>;
}
