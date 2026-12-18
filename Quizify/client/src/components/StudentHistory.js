"use client";

import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { apiFetch } from "../api";

export default function StudentHistory() {
  const [attempts, setAttempts] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch("/api/student/history")
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Unable to load your history.");
        setAttempts(data.attempts);
      })
      .catch((fetchError) => setError(fetchError.message))
      .finally(() => setLoading(false));
  }, []);

  return <section className="dashboard-content" aria-labelledby="history-title"><p className="eyebrow"><span className="eyebrow-dot" /> YOUR PROGRESS</p><div className="panel-heading"><div><h1 id="history-title">Quiz history</h1><p className="intro-copy">Every attempt, in one place.</p></div><Link className="text-link" to="/student">Back to dashboard <span aria-hidden="true">↗</span></Link></div><article className="dashboard-panel">{loading ? <p className="muted-copy">Loading your history...</p> : error ? <p className="form-message" role="alert">{error}</p> : attempts.length ? <div className="table-wrap"><table><thead><tr><th>Quiz</th><th>Subject</th><th>Score</th><th>Correct</th><th>Incorrect</th><th>Mode</th><th>Date</th></tr></thead><tbody>{attempts.map((attempt) => <tr key={attempt.id}><td>{attempt.quiz.title}</td><td>{attempt.quiz.subject}</td><td>{attempt.score}/{attempt.totalMarks} · {attempt.percentage}%</td><td>{attempt.correctCount}</td><td>{attempt.incorrectCount}</td><td>{attempt.isLive ? "Live" : "Standard"}</td><td>{new Date(attempt.createdAt).toLocaleString()}</td></tr>)}</tbody></table></div> : <div className="empty-state"><h3>No completed quizzes yet</h3><p>Your results will appear here after your first attempt.</p><Link className="text-link" to="/">Find a quiz <span aria-hidden="true">↗</span></Link></div>}</article></section>;
}