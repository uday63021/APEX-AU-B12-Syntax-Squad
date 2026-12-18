import { useEffect, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { apiFetch } from "../api";
import { matchesSearch } from "../search-utils";

const modes = [
  ["flashcards", "Flashcards"],
  ["timeline", "Timeline"],
  ["summary", "Summary"],
  ["vocabulary", "Vocabulary"],
];

export default function StudyModes() {
  const { quizId, mode } = useParams();
  const [quiz, setQuiz] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [reviewed, setReviewed] = useState({});
  const [search, setSearch] = useState("");

  useEffect(() => {
    let active = true;
    apiFetch(`/api/quizzes/${quizId}/study`)
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Unable to load study material.");
        if (active) setQuiz(data.quiz);
      })
      .catch((fetchError) => { if (active) setError(fetchError.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [quizId]);

  if (!modes.some(([slug]) => slug === mode)) return <Navigate to={`/study/${quizId}/flashcards`} replace />;
  if (loading) return <p className="empty-state">Loading study material...</p>;
  if (error) return <p className="empty-state" role="alert">{error}</p>;
  if (!quiz) return null;

  const questions = (quiz.questions || []).filter((item) => matchesSearch(item, search, [quiz.title, quiz.subject, quiz.category]));
  const question = questions[index];
  const answerFor = (item) => {
    if (["FILL_BLANK", "SHORT_ANSWER"].includes(item.type)) return item.acceptedAnswers?.join(" / ") || "No accepted answer";
    return item.options?.[item.correctIndex] || "No answer";
  };
  const advance = (status) => {
    setReviewed((previous) => ({ ...previous, [question.id]: status }));
    setFlipped(false);
    setIndex((previous) => (previous + 1) % questions.length);
  };

  return <section className="dashboard-content study-content" aria-labelledby="study-title">
    <div className="dashboard-heading"><div><p className="eyebrow"><span className="eyebrow-dot" /> STUDY DESK</p><h1 id="study-title">{quiz.title}</h1><p className="intro-copy">Study from your quiz questions and answer key.</p></div><Link className="text-link" to={`/quiz/${quizId}`}>Take quiz again <span aria-hidden="true">↗</span></Link></div>
    <div className="question-search-row"><label className="question-search"><span>Search study questions</span><span className="search-input-wrap"><input value={search} onChange={(event) => { setSearch(event.target.value); setIndex(0); setFlipped(false); }} placeholder="Search question text or type" />{search && <button type="button" className="search-clear" aria-label="Clear search" onClick={() => setSearch("")}>×</button>}</span></label></div>
    <nav className="study-mode-tabs" aria-label="Study modes">{modes.map(([slug, label]) => <Link className={slug === mode ? "study-mode-active" : ""} aria-current={slug === mode ? "page" : undefined} to={`/study/${quizId}/${slug}`} key={slug}>{label}</Link>)}</nav>
    {search && questions.length === 0 && <p className="empty-state" role="status">No study questions match “{search}”. Clear the search to show all questions.</p>}
    {mode === "flashcards" && question && <section className="study-panel" aria-label="Flashcards"><p className="eyebrow">CARD {index + 1} OF {questions.length}</p><button className={`flashcard${flipped ? " flashcard-flipped" : ""}`} type="button" onClick={() => setFlipped((value) => !value)}><span className="flashcard-label">{flipped ? "ANSWER" : "QUESTION"}</span><strong>{flipped ? answerFor(question) : question.prompt}</strong><span className="flashcard-hint">{flipped ? "Select how well you knew it" : "Reveal answer"}</span></button><div className="study-card-actions"><button className="button button-secondary" type="button" onClick={() => advance("REVIEW")}>Review again</button><button className="button button-primary" type="button" onClick={() => advance("KNOWN")}>Know it <span aria-hidden="true">↗</span></button></div><p className="muted-copy">Known: {Object.values(reviewed).filter((value) => value === "KNOWN").length} · Review again: {Object.values(reviewed).filter((value) => value === "REVIEW").length}</p></section>}
    {mode === "timeline" && <section className="study-timeline" aria-label="Question sequence">{questions.map((item, itemIndex) => <article className="timeline-step" key={item.id}><span className="timeline-index">{String(itemIndex + 1).padStart(2, "0")}</span><div><h2>{item.prompt}</h2><p>{answerFor(item)}</p>{item.studyData?.notes && <p className="muted-copy">{item.studyData.notes}</p>}</div></article>)}</section>}
    {mode === "summary" && <section className="study-summary" aria-label="Quiz key points"><p className="eyebrow">KEY POINTS · {questions.length}</p>{questions.map((item, itemIndex) => <article className="summary-point" key={item.id}><span>{String(itemIndex + 1).padStart(2, "0")}</span><div><h2>{item.prompt}</h2><p><strong>Remember:</strong> {answerFor(item)}</p>{item.studyData?.notes && <p className="muted-copy">{item.studyData.notes}</p>}</div></article>)}</section>}
    {mode === "vocabulary" && <section className="vocabulary-grid" aria-label="Vocabulary terms">{questions.map((item) => <article className="vocabulary-entry" key={item.id}><p className="eyebrow">{item.type.replaceAll("_", " ")}</p><h2>{answerFor(item)}</h2><p><strong>Meaning:</strong> {item.prompt}</p><p className="muted-copy"><strong>Example:</strong> {item.studyData?.notes || item.prompt}</p></article>)}</section>}
  </section>;
}
