"use client";

import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import SiteFooter from "./SiteFooter";
import SiteHeader from "./SiteHeader";
import { apiFetch } from "../api";
import { normalizeSearch, QUESTION_TYPE_CHIPS } from "../search-utils";

export default function QuizCatalog() {
  const [quizzes, setQuizzes] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [categories, setCategories] = useState([]);
  const [subject, setSubject] = useState("");
  const [category, setCategory] = useState("");
  const [difficulty, setDifficulty] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams();
    if (subject) params.set("subject", subject);
    if (category) params.set("category", category);
    if (difficulty) params.set("difficulty", difficulty);
    if (search.trim()) params.set("search", search.trim());

    apiFetch(`/api/quizzes?${params}`, { signal: controller.signal })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Unable to load quizzes.");
        setQuizzes(data.quizzes);
        setSubjects(data.subjects);
        setCategories(data.categories);
        setError("");
      })
      .catch((fetchError) => { if (fetchError.name !== "AbortError") setError(fetchError.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });

    return () => controller.abort();
  }, [subject, category, difficulty, search]);

  return (
    <>
      <SiteHeader />
      <main className="platform-shell">
        <section className="catalog-hero" aria-labelledby="catalog-title">
          <div className="catalog-copy">
            <p className="eyebrow"><span className="eyebrow-dot" /> LEARN A LITTLE, EVERY DAY</p>
            <h1 id="catalog-title">Curiosity, <span>in good company.</span></h1>
            <p className="intro-copy">Find a quiz, test your knowledge, and compare notes with curious people everywhere.</p>
            <div className="catalog-actions"><a className="button button-primary" href="#quiz-catalog">Browse quizzes <span aria-hidden="true">↓</span></a><Link className="text-link" to="/auth/register">Create a free student account <span aria-hidden="true">↗</span></Link></div>
          </div>
          <aside className="catalog-note" aria-label="Quiz platform features"><span className="note-mark" aria-hidden="true">?</span><p>One good question can take you somewhere new.</p><span className="note-caption">YOUR NEXT QUIZ IS WAITING</span></aside>
        </section>

        <section className="catalog-section" id="quiz-catalog" aria-labelledby="catalog-heading">
          <div className="section-heading"><div><p className="eyebrow"><span className="eyebrow-dot" /> THE COLLECTION</p><h2 id="catalog-heading">Find your next quiz</h2></div><p>{quizzes.length} {quizzes.length === 1 ? "quiz" : "quizzes"} to explore</p></div>
          <form className="catalog-filters" onSubmit={(event) => event.preventDefault()} aria-label="Filter quizzes">
            <label className="search-filter"><span>Search</span><span className="search-input-wrap"><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search quizzes, topics, or question types" />{search && <button type="button" className="search-clear" aria-label="Clear search" onClick={() => setSearch("")}>×</button>}</span></label>
            <label><span>Subject</span><select value={subject} onChange={(event) => setSubject(event.target.value)}><option value="">All subjects</option>{subjects.map((item) => <option key={item}>{item}</option>)}</select></label>
            <label><span>Category</span><select value={category} onChange={(event) => setCategory(event.target.value)}><option value="">All categories</option>{categories.map((item) => <option key={item}>{item}</option>)}</select></label>
            <label><span>Difficulty</span><select value={difficulty} onChange={(event) => setDifficulty(event.target.value)}><option value="">Any level</option><option value="EASY">Easy</option><option value="MEDIUM">Medium</option><option value="HARD">Hard</option></select></label>
          </form>
          <nav className="search-chip-row" aria-label="Search question types">{QUESTION_TYPE_CHIPS.map((chip) => <button type="button" className={normalizeSearch(search) === chip.query ? "search-chip search-chip-active" : "search-chip"} aria-pressed={normalizeSearch(search) === chip.query} onClick={() => setSearch(chip.query)} key={chip.label}>{chip.label}</button>)}</nav>

          {error && <p className="empty-state" role="alert">{error}</p>}
          {loading && <p className="empty-state">Loading quizzes...</p>}
          {!loading && !error && quizzes.length === 0 && <div className="empty-state"><h3>No matching quizzes yet</h3><p>Try a different filter, or check back when a creator publishes one.</p><Link className="text-link" to="/practice">Try the quick practice quiz <span aria-hidden="true">↗</span></Link></div>}
          {!loading && quizzes.length > 0 && <div className="quiz-grid">{quizzes.map((quiz) => <article className="quiz-tile" key={quiz.id}>
            <div className="quiz-tile-top"><span>{quiz.subject}</span><span className={`difficulty difficulty-${quiz.difficulty.toLowerCase()}`}>{quiz.difficulty.toLowerCase()}</span></div>
            <h3>{quiz.title}</h3><p className="quiz-tile-category">{quiz.category}</p>
            <div className="quiz-tile-meta"><span>{quiz.questionCount} questions</span><span>{quiz.timeLimitSec}s each</span><span>{quiz.attemptLimit ? `${quiz.attemptLimit} attempts` : "Unlimited attempts"}</span></div>
            <div className="quiz-tile-bottom"><span>By {quiz.creator?.name || "QuickQuiz"}</span><div className="quiz-tile-actions"><Link to={`/live/host?quiz=${quiz.id}`}>Host live <span aria-hidden="true">＋</span></Link><Link to={`/quiz/${quiz.id}`}>Take quiz <span aria-hidden="true">↗</span></Link></div></div>
          </article>)}</div>}
        </section>
      </main>
      <SiteFooter />
    </>
  );
}