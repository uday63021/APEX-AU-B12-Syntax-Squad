"use client";

import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import questions from "../data/questions";

const QUESTION_TIME = 15;
const topics = ["All topics", ...new Set(questions.map((item) => item.category))];

export default function PracticeQuiz() {
  const [screen, setScreen] = useState("home");
  const [topic, setTopic] = useState("All topics");
  const [questionIndex, setQuestionIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState(null);
  const [secondsLeft, setSecondsLeft] = useState(QUESTION_TIME);
  const [results, setResults] = useState([]);

  const quizQuestions =
    topic === "All topics"
      ? questions
      : questions.filter((item) => item.category === topic);
  const currentQuestion = quizQuestions[questionIndex];
  const correctCount = results.filter(Boolean).length;
  const percentage = Math.round((correctCount / quizQuestions.length) * 100);

  useEffect(() => {
    if (screen !== "quiz" || selectedOption !== null) return;

    const timer = window.setInterval(() => {
      setSecondsLeft((remaining) => Math.max(remaining - 1, 0));
    }, 1000);

    return () => window.clearInterval(timer);
  }, [screen, selectedOption, questionIndex]);

  useEffect(() => {
    if (screen === "quiz" && secondsLeft === 0 && selectedOption === null) {
      setSelectedOption(-1);
      setResults((previous) => [...previous, false]);
    }
  }, [screen, secondsLeft, selectedOption]);

  useEffect(() => {
    if (screen !== "quiz" || selectedOption !== -1) return;

    const timeout = window.setTimeout(() => {
      advanceQuestion();
    }, 900);

    return () => window.clearTimeout(timeout);
  }, [screen, selectedOption, questionIndex, quizQuestions.length]);

  function startQuiz() {
    setQuestionIndex(0);
    setSelectedOption(null);
    setSecondsLeft(QUESTION_TIME);
    setResults([]);
    setScreen("quiz");
  }

  function chooseAnswer(optionIndex) {
    if (selectedOption !== null) return;

    setSelectedOption(optionIndex);
    setResults((previous) => [
      ...previous,
      optionIndex === currentQuestion.answerIndex,
    ]);
  }

  function advanceQuestion() {
    if (questionIndex === quizQuestions.length - 1) {
      setScreen("results");
      return;
    }

    setQuestionIndex((index) => index + 1);
    setSelectedOption(null);
    setSecondsLeft(QUESTION_TIME);
  }

  function retakeQuiz() {
    startQuiz();
  }

  return (
    <>
      <header className="topbar">
        <nav className="nav-inner" aria-label="Main navigation">
          <Link className="wordmark" to="/" onClick={() => setScreen("home")}>
            <span className="wordmark-icon" aria-hidden="true">q</span>
            quickquiz
          </Link>
          <div className="nav-links">
            <Link className="nav-link" to="/">Browse</Link>
            <Link className="nav-link" to="/leaderboards">Leaderboards</Link>
            <Link className="nav-link" to="/practice">Practice</Link>
          </div>
        </nav>
      </header>

      <main className="page-shell" id="home">
        {screen === "home" && (
          <section className="home-layout" aria-labelledby="home-title">
            <div className="home-copy">
              <p className="eyebrow"><span className="eyebrow-dot" /> A QUICK BRAIN BREAK</p>
              <h1 id="home-title">Curiosity<br />looks good on <span>you.</span></h1>
              <p className="intro-copy">
                Ten questions. Fifteen seconds each. Pick a subject and see what you know.
              </p>

              <form className="start-form" onSubmit={(event) => { event.preventDefault(); startQuiz(); }}>
                <label htmlFor="practice-topic">Choose your topic</label>
                <div className="form-controls">
                  <select id="practice-topic" value={topic} onChange={(event) => setTopic(event.target.value)}>
                    {topics.map((item) => <option key={item} value={item}>{item}</option>)}
                  </select>
                  <button className="button button-primary" type="submit">
                    Start quiz <span aria-hidden="true">↗</span>
                  </button>
                </div>
              </form>

              <div className="quick-facts" aria-label="Quiz details">
                <span><strong>{quizQuestions.length}</strong> questions</span>
                <span className="fact-divider" aria-hidden="true" />
                <span><strong>15</strong> sec each</span>
                <span className="fact-divider" aria-hidden="true" />
                <span>Just for fun</span>
              </div>
            </div>

            <aside className="preview-panel" aria-label="Quiz preview">
              <div className="preview-topline"><span>ON THE MENU</span><span>01 — 10</span></div>
              <div className="preview-orbit" aria-hidden="true">
                <span className="orbit-ring orbit-ring-one" />
                <span className="orbit-ring orbit-ring-two" />
                <span className="orbit-core">?</span>
                <span className="orbit-star star-one">✳</span>
                <span className="orbit-star star-two">✳</span>
              </div>
              <div className="preview-question">
                <span className="preview-label">A SAMPLE QUESTION</span>
                <h2>Which planet has the most moons?</h2>
                <div className="preview-option"><span>A</span> Jupiter</div>
                <div className="preview-option preview-option-active"><span>B</span> Saturn <b aria-hidden="true">✓</b></div>
                <div className="preview-option"><span>C</span> Neptune</div>
              </div>
              <div className="preview-footer"><span>TRUST YOUR FIRST GUESS</span><span aria-hidden="true">✦</span></div>
            </aside>
          </section>
        )}

        {screen === "quiz" && currentQuestion && (
          <section className="quiz-view" aria-labelledby="question-title">
            <div className="quiz-heading">
              <div>
                <p className="eyebrow"><span className="eyebrow-dot" /> {currentQuestion.category.toUpperCase()}</p>
                <p className="question-count">Question {questionIndex + 1} <span>of {quizQuestions.length}</span></p>
              </div>
              <div className={`timer ${secondsLeft <= 5 && selectedOption === null ? "timer-urgent" : ""}`} aria-label={`${secondsLeft} seconds remaining`}>
                <span className="timer-number">{String(secondsLeft).padStart(2, "0")}</span>
                <span className="timer-unit">SEC</span>
              </div>
            </div>

            <progress className="quiz-progress" value={questionIndex + 1} max={quizQuestions.length} aria-label={`Question ${questionIndex + 1} of ${quizQuestions.length}`} />

            <article className="question-card">
              <p className="question-kicker">TAKE A MOMENT. THEN TRUST YOUR GUT.</p>
              <h1 id="question-title">{currentQuestion.question}</h1>
              <div className="answer-list" aria-label="Answer options">
                {currentQuestion.options.map((option, index) => {
                  const isCorrect = index === currentQuestion.answerIndex;
                  const isSelected = selectedOption === index;
                  let answerClass = "";

                  if (selectedOption !== null && isCorrect) answerClass = " answer-correct";
                  if (isSelected && !isCorrect) answerClass = " answer-incorrect";

                  return (
                    <button
                      className={`answer-option${answerClass}`}
                      key={option}
                      type="button"
                      onClick={() => chooseAnswer(index)}
                      disabled={selectedOption !== null}
                      aria-pressed={isSelected}
                    >
                      <span className="answer-letter">{String.fromCharCode(65 + index)}</span>
                      <span>{option}</span>
                      {selectedOption !== null && isCorrect && <span className="answer-mark" aria-label="Correct answer">✓</span>}
                      {isSelected && !isCorrect && <span className="answer-mark" aria-label="Your answer">×</span>}
                    </button>
                  );
                })}
              </div>
              <div className="question-actions">
                <p className="answer-feedback" aria-live="polite">
                  {selectedOption === -1 && "Time's up. Here's the right answer."}
                  {selectedOption !== null && selectedOption >= 0 && selectedOption === currentQuestion.answerIndex && "That's right. Nice one."}
                  {selectedOption !== null && selectedOption >= 0 && selectedOption !== currentQuestion.answerIndex && "Not quite. The answer is highlighted."}
                </p>
                {selectedOption !== null && selectedOption >= 0 && (
                  <button className="button button-primary" type="button" onClick={advanceQuestion}>
                    {questionIndex === quizQuestions.length - 1 ? "See your score" : "Next question"}
                    <span aria-hidden="true">↗</span>
                  </button>
                )}
              </div>
            </article>
            <p className="quiz-footnote">NO PRESSURE. IT'S ONLY A QUIZ.</p>
          </section>
        )}

        {screen === "results" && (
          <section className="results-view" aria-labelledby="results-title">
            <p className="eyebrow"><span className="eyebrow-dot" /> THAT'S A WRAP</p>
            <div className="results-heading">
              <div>
                <h1 id="results-title">Well played<span>.</span></h1>
                <p className="intro-copy">You took on {topic === "All topics" ? "a little bit of everything" : topic.toLowerCase()}.</p>
              </div>
              <div className="score-stamp" aria-label={`${percentage} percent`}>
                <strong>{percentage}<small>%</small></strong>
                <span>YOUR SCORE</span>
              </div>
            </div>
            <div className="score-breakdown" aria-label="Score breakdown">
              <div><strong>{correctCount}</strong><span>Correct</span></div>
              <div><strong>{quizQuestions.length - correctCount}</strong><span>Incorrect</span></div>
              <div><strong>{quizQuestions.length}</strong><span>Total questions</span></div>
            </div>
            <div className="results-bottom">
              <p>{percentage === 100 ? "A perfect run. Keep that streak going." : percentage >= 70 ? "A lovely result. Your curiosity is paying off." : "Every good quiz leaves you knowing a little more."}</p>
              <button className="button button-primary" type="button" onClick={retakeQuiz}>
                Retake quiz <span aria-hidden="true">↻</span>
              </button>
            </div>
          </section>
        )}
      </main>
    </>
  );
}