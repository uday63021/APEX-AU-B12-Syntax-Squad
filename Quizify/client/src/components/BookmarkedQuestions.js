"use client";

import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { apiFetch } from "../api";
import { matchesSearch } from "../search-utils";

export default function BookmarkedQuestions() {
  const [bookmarks, setBookmarks] = useState([]);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  async function loadBookmarks() {
    const response = await apiFetch("/api/student/bookmarks");
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Unable to load bookmarks.");
    setBookmarks(data.bookmarks);
  }

  useEffect(() => {
    loadBookmarks().catch((error) => setMessage(error.message)).finally(() => setLoading(false));
  }, []);

  async function removeBookmark(questionId) {
    const response = await apiFetch("/api/student/bookmarks", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ questionId }),
    });
    const data = await response.json();
    if (!response.ok) {
      setMessage(data.error || "Unable to remove bookmark.");
      return;
    }
    setBookmarks((previous) => previous.filter((item) => item.question.id !== questionId));
    setMessage("Question removed from bookmarks.");
  }

  const visibleBookmarks = bookmarks.filter(({ question }) => matchesSearch(question, search, [question.quiz?.title, question.quiz?.subject, question.quiz?.category]));

  return <section className="dashboard-content" aria-labelledby="bookmarks-title"><div className="dashboard-heading"><div><p className="eyebrow"><span className="eyebrow-dot" /> YOUR REVISION LIST</p><h1 id="bookmarks-title">Bookmarked questions</h1><p className="intro-copy">Questions you saved to revisit and remember.</p></div><Link className="text-link" to="/">Find a quiz <span aria-hidden="true">↗</span></Link></div><div className="question-search-row"><label className="question-search"><span>Search bookmarked questions</span><span className="search-input-wrap"><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search question text or type" />{search && <button type="button" className="search-clear" aria-label="Clear search" onClick={() => setSearch("")}>×</button>}</span></label></div>{message && <p className="form-message" role="status">{message}</p>}{loading ? <p className="empty-state">Loading bookmarks...</p> : visibleBookmarks.length ? <div className="saved-question-list">{visibleBookmarks.map(({ id, createdAt, question }) => <article className="saved-question" key={id}><div className="saved-question-meta"><span>{question.quiz.subject} · {question.quiz.category}</span><span>{question.type.replaceAll("_", " ")} · {question.difficulty.toLowerCase()} · {question.marks} {question.marks === 1 ? "mark" : "marks"}</span></div><h2>{question.prompt}</h2>{question.options.length ? <ol className="saved-options" type="A">{question.options.map((option, index) => <li className={question.reviewed && index === question.correctIndex ? "saved-correct" : ""} key={`${option}-${index}`}>{option}{question.reviewed && index === question.correctIndex && <span>Correct answer</span>}</li>)}</ol> : question.reviewed && <p className="correct-answer">Accepted answers: {question.acceptedAnswers.join(" / ")}</p>}{question.studyData?.notes && <p className="muted-copy">{question.studyData.notes}</p>}{!question.reviewed && <p className="muted-copy">Complete this quiz to reveal the correct answer here.</p>}<div className="saved-question-footer"><span>{question.quiz.title} · Saved {new Date(createdAt).toLocaleDateString()}</span><div><Link className="text-link" to={`/quiz/${question.quiz.id}`}>Open quiz <span aria-hidden="true">↗</span></Link><button className="text-button danger-text" type="button" onClick={() => removeBookmark(question.id)}>Remove</button></div></div></article>)}</div> : <div className="empty-state"><h3>No saved questions yet</h3><p>Use the star beside a quiz question or review item to save it here.</p><Link className="text-link" to="/">Browse quizzes <span aria-hidden="true">↗</span></Link></div>}</section>;
}