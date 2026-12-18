import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiFetch } from "../api";
import { matchesSearch, QUESTION_TYPE_CHIPS } from "../search-utils";

const filters = [["ALL", "All questions"], ["TO_REVIEW", "To review"], ["MASTERED", "Mastered"], ["NEW", "New"]];

export default function QuizAnalysis() {
  const [analysis, setAnalysis] = useState(null);
  const [filter, setFilter] = useState("ALL");
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  useEffect(() => {
    apiFetch("/api/student/analysis")
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Unable to load analysis.");
        setAnalysis(data);
      })
      .catch((fetchError) => setError(fetchError.message));
  }, []);

  if (error) return <p className="empty-state" role="alert">{error}</p>;
  if (!analysis) return <p className="empty-state">Calculating your progress...</p>;
  const visibleItems = analysis.items.filter((item) => (filter === "ALL" || item.status === filter) && matchesSearch(item, search, [item.quiz?.subject, item.quiz?.category]));

  return <section className="dashboard-content analysis-content" aria-labelledby="analysis-title">
    <div className="dashboard-heading"><div><p className="eyebrow"><span className="eyebrow-dot" /> YOUR LEARNING</p><h1 id="analysis-title">Quiz analysis</h1><p className="intro-copy">Accuracy and question-level progress across published quizzes.</p></div><Link className="button button-primary" to="/custom-quiz">Build a custom quiz <span aria-hidden="true">↗</span></Link></div>
    <section className="analysis-metrics" aria-label="Learning metrics">
      <article><span>Accuracy</span><strong>{analysis.metrics.accuracy}%</strong></article>
      <article><span>Mastered</span><strong>{analysis.metrics.mastered}</strong></article>
      <article><span>To review</span><strong>{analysis.metrics.toReview}</strong></article>
      <article><span>New</span><strong>{analysis.metrics.new}</strong></article>
    </section>
    <div className="question-search-row"><label className="question-search"><span>Search questions</span><span className="search-input-wrap"><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search question text or type" />{search && <button type="button" className="search-clear" aria-label="Clear search" onClick={() => setSearch("")}>×</button>}</span></label><nav className="search-chip-row" aria-label="Search question types">{QUESTION_TYPE_CHIPS.map((chip) => <button type="button" className={search.toLocaleLowerCase() === chip.query ? "search-chip search-chip-active" : "search-chip"} aria-pressed={search.toLocaleLowerCase() === chip.query} onClick={() => setSearch(chip.query)} key={chip.label}>{chip.label}</button>)}</nav></div>
    <nav className="analysis-filters" aria-label="Filter questions">{filters.map(([key, label]) => <button className={filter === key ? "analysis-filter-active" : ""} type="button" aria-pressed={filter === key} onClick={() => setFilter(key)} key={key}>{label}</button>)}</nav>
    {visibleItems.length ? <div className="analysis-question-list">{visibleItems.map((item) => <article className="analysis-question" key={item.id}><div><span className={`status-label status-${item.status.toLowerCase()}`}>{item.status.replace("_", " ")}</span><h2>{item.prompt}</h2><p>{item.quiz.title} · {item.quiz.subject} · {item.attempts ? `${item.accuracy}% accuracy` : "Not attempted"}{item.bookmarked ? " · Bookmarked" : ""}</p></div><span className="analysis-type">{item.type.replaceAll("_", " ")}</span></article>)}</div> : <p className="empty-state">No questions in this group yet.</p>}
  </section>;
}
