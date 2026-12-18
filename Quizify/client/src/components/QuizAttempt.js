"use client";

import { Link } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import { apiFetch } from "../api";

export default function QuizAttempt({ quizId }) {
  const [quiz, setQuiz] = useState(null);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [selectedIndex, setSelectedIndex] = useState(null);
  const [inputAnswer, setInputAnswer] = useState("");
  const [answers, setAnswers] = useState([]);
  const [secondsLeft, setSecondsLeft] = useState(15);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [bookmarkedIds, setBookmarkedIds] = useState([]);
  const [bookmarkMessage, setBookmarkMessage] = useState("");
  const advancing = useRef(false);

  useEffect(() => {
    let active = true;
    apiFetch(`/api/quizzes/${quizId}`)
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Quiz not found.");
        if (active) {
          setQuiz(data.quiz);
          setSecondsLeft(data.quiz.timeLimitSec);
        }
      })
      .catch((fetchError) => { if (active) setError(fetchError.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [quizId]);

  useEffect(() => {
    let active = true;
    apiFetch("/api/student/bookmarks")
      .then((response) => response.ok ? response.json() : null)
      .then((data) => { if (active && data) setBookmarkedIds(data.bookmarks.map((item) => item.question.id)); })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!quiz || result || submitting || secondsLeft <= 0) return;
    const timer = window.setInterval(() => setSecondsLeft((remaining) => Math.max(remaining - 1, 0)), 1000);
    return () => window.clearInterval(timer);
  }, [quiz, result, submitting, selectedIndex, questionIndex, secondsLeft]);

  async function submitAttempt(nextAnswers) {
    setSubmitting(true);
    try {
      const response = await apiFetch(`/api/quizzes/${quizId}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers: nextAnswers }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to save this attempt.");
      setResult(data.attempt);
    } catch (submitError) {
      advancing.current = false;
      setError(submitError.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleBookmark(questionId) {
    const saved = bookmarkedIds.includes(questionId);
    const response = await apiFetch("/api/student/bookmarks", {
      method: saved ? "DELETE" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ questionId }),
    });
    const data = await response.json();
    if (!response.ok) {
      setBookmarkMessage(data.error || "Sign in as a student to save questions.");
      return;
    }
    setBookmarkedIds((previous) => saved ? previous.filter((id) => id !== questionId) : [...previous, questionId]);
    setBookmarkMessage(saved ? "Removed from bookmarks." : "Saved to bookmarks.");
  }

  function advance(answer) {
    if (advancing.current || !quiz) return;
    advancing.current = true;
    const nextAnswers = [...answers, answer];
    setAnswers(nextAnswers);

    if (questionIndex === quiz.questions.length - 1) {
      submitAttempt(nextAnswers);
      return;
    }

    setQuestionIndex((index) => index + 1);
    setSelectedIndex(null);
    setInputAnswer("");
    setSecondsLeft(quiz.timeLimitSec);
    advancing.current = false;
  }

  useEffect(() => {
    const currentQuestion = quiz?.questions[questionIndex];
    if (secondsLeft === 0 && quiz && currentQuestion && !result && !submitting) {
      const expectsText = ["FILL_BLANK", "SHORT_ANSWER"].includes(currentQuestion.type);
      advance(expectsText ? (inputAnswer.trim() ? inputAnswer : null) : (selectedIndex ?? null));
    }
  }, [secondsLeft, quiz, result, submitting, selectedIndex, inputAnswer]);

  if (loading) return <section className="quiz-view" aria-label="Loading quiz"><div className="quiz-skeleton heading-skeleton" /><div className="quiz-skeleton progress-skeleton" /><div className="quiz-skeleton card-skeleton" /></section>;
  if (error && !quiz) return <p className="empty-state" role="alert">{error}</p>;
  if (!quiz) return null;

  if (result) {
    return (
      <section className="result-detail" aria-labelledby="attempt-result-title">
        <p className="eyebrow"><span className="eyebrow-dot" /> QUIZ COMPLETE</p>
        <div className="results-heading"><div><h1 id="attempt-result-title">{result.score} <span>/ {result.totalMarks}</span></h1><p className="intro-copy">{quiz.title} · {result.correctCount} correct · {result.incorrectCount} incorrect</p></div><div className="score-stamp"><strong>{result.percentage}<small>%</small></strong><span>YOUR SCORE</span></div></div>
        {bookmarkMessage && <p className="form-message" role="status">{bookmarkMessage}</p>}
        <div className="review-list">{result.review.map((item, index) => <article className="review-item" key={item.questionId}>
          <div className="review-heading"><span>Question {index + 1}</span><strong>{item.earnedMarks !== undefined ? `${item.earnedMarks} / ${item.marks} marks` : item.correct ? `+${item.marks} marks` : "No marks"}</strong></div>
          <h2>{item.prompt}</h2>
          <p>{item.selectedIndex === null ? "No answer selected" : `Your answer: ${answerLabel(item)}`}</p>
          {!item.correct && <p className="correct-answer">Accepted answer: {correctAnswerLabel(item)}</p>}
          {item.explanation && <p className="answer-explanation"><strong>Explanation:</strong> {item.explanation}</p>}
          <button className={`bookmark-toggle${bookmarkedIds.includes(item.questionId) ? " is-bookmarked" : ""}`} type="button" aria-pressed={bookmarkedIds.includes(item.questionId)} onClick={() => toggleBookmark(item.questionId)}><span aria-hidden="true">{bookmarkedIds.includes(item.questionId) ? "★" : "☆"}</span>{bookmarkedIds.includes(item.questionId) ? "Saved for revision" : "Save question"}</button>
        </article>)}</div>
        <div className="results-bottom"><Link className="button button-primary" to="/history">View history <span aria-hidden="true">↗</span></Link><Link className="text-link" to={`/study/${quizId}/flashcards`}>Study this quiz <span aria-hidden="true">↗</span></Link><Link className="text-link" to="/">Back to quizzes</Link></div>
      </section>
    );
  }

  const currentQuestion = quiz.questions[questionIndex];
  if (!currentQuestion) return <p className="empty-state">This quiz has no questions.</p>;
  const expectsText = ["FILL_BLANK", "SHORT_ANSWER"].includes(currentQuestion.type);

  return (
    <section className="quiz-view online-quiz" aria-labelledby="online-question-title">
      <div className="quiz-heading"><div><p className="eyebrow"><span className="eyebrow-dot" /> {quiz.subject.toUpperCase()} · {quiz.difficulty}</p><p className="question-count">Question {questionIndex + 1} <span>of {quiz.questions.length}</span></p></div><div className={`timer ${secondsLeft <= 5 ? "timer-urgent" : ""}`} aria-label={`${secondsLeft} seconds remaining`}><span className="timer-number">{String(secondsLeft).padStart(2, "0")}</span><span className="timer-unit">SEC</span></div></div>
      <progress className="quiz-progress" value={questionIndex + 1} max={quiz.questions.length} aria-label={`Question ${questionIndex + 1} of ${quiz.questions.length}`} />
      <article className="question-card"><p className="question-kicker">{quiz.title} · {currentQuestion.marks} {currentQuestion.marks === 1 ? "MARK" : "MARKS"}</p><h1 id="online-question-title">{currentQuestion.prompt}</h1>
        <button className={`bookmark-toggle${bookmarkedIds.includes(currentQuestion.id) ? " is-bookmarked" : ""}`} type="button" aria-pressed={bookmarkedIds.includes(currentQuestion.id)} onClick={() => toggleBookmark(currentQuestion.id)}><span aria-hidden="true">{bookmarkedIds.includes(currentQuestion.id) ? "★" : "☆"}</span>{bookmarkedIds.includes(currentQuestion.id) ? "Saved for revision" : "Save this question"}</button>
        {bookmarkMessage && <p className="form-message" role="status">{bookmarkMessage}</p>}
        {expectsText ? <label className="answer-text-field">Your answer{currentQuestion.type === "SHORT_ANSWER" ? <textarea value={inputAnswer} maxLength={500} rows={3} onChange={(event) => setInputAnswer(event.target.value)} /> : <input value={inputAnswer} maxLength={500} onChange={(event) => setInputAnswer(event.target.value)} />}</label> : <div className="answer-list" aria-label="Answer options">{currentQuestion.options.map((option, index) => <button className={`answer-option${selectedIndex === index ? " answer-selected" : ""}`} key={`${option}-${index}`} type="button" onClick={() => setSelectedIndex(index)} aria-pressed={selectedIndex === index}><span className="answer-letter">{String.fromCharCode(65 + index)}</span><span>{option}</span></button>)}</div>}
        {error && <p className="form-message" role="alert">{error}</p>}
        <div className="question-actions"><p className="answer-feedback">{expectsText ? "Type your answer before the timer ends." : selectedIndex === null ? "Choose one answer. A missed timer counts as incorrect." : "Answer selected."}</p><button className="button button-primary" type="button" disabled={submitting || (expectsText ? !inputAnswer.trim() : selectedIndex === null)} onClick={() => advance(expectsText ? inputAnswer : selectedIndex)}>{submitting ? "Saving..." : questionIndex === quiz.questions.length - 1 ? "Submit quiz" : "Next question"}<span aria-hidden="true">↗</span></button></div>
      </article>
    </section>
  );
}

function answerLabel(item) {
  return typeof item.selectedIndex === "number" ? item.options?.[item.selectedIndex] ?? "No answer selected" : item.selectedIndex;
}

function correctAnswerLabel(item) {
  if (["FILL_BLANK", "SHORT_ANSWER"].includes(item.type)) return item.acceptedAnswers?.join(" / ") || "See answer key";
  return item.options?.[item.correctIndex] ?? "See answer key";
}