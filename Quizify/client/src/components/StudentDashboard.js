"use client";

import { Link, useSearchParams } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
import { apiFetch, SOCKET_URL } from "../api";

export default function StudentDashboard({ user }) {
  const [searchParams] = useSearchParams();
  const [attempts, setAttempts] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [pin, setPin] = useState(() => searchParams.get("pin") || "");
  const [liveMessage, setLiveMessage] = useState("");
  const [liveState, setLiveState] = useState(null);
  const socketRef = useRef(null);

  useEffect(() => {
    apiFetch("/api/student/history").then((response) => response.json()).then((data) => setAttempts(data.attempts || []));
    apiFetch("/api/leaderboards").then((response) => response.json()).then((data) => setLeaderboard(data.leaderboard || []));
    return () => socketRef.current?.disconnect();
  }, []);

  function joinLiveRoom(event) {
    event.preventDefault();
    setLiveMessage("Connecting to live room...");
    socketRef.current?.disconnect();
    const socket = io(SOCKET_URL, { withCredentials: true });
    socketRef.current = socket;
    socket.emit("live:join", { pin }, (response) => {
      if (!response?.ok) {
        setLiveMessage(response?.error || "Unable to join that room.");
        socket.disconnect();
        return;
      }
      setLiveState(response.room);
      setLiveMessage(`Joined ${response.room.quizTitle}. Waiting for the host.`);
    });
    socket.on("live:state", setLiveState);
    socket.on("live:question", (question) => setLiveState((previous) => ({ ...previous, question })));
    socket.on("live:question-result", (result) => setLiveState((previous) => ({ ...previous, questionResult: result })));
    socket.on("live:tick", ({ secondsLeft }) => setLiveState((previous) => previous?.question ? ({ ...previous, question: { ...previous.question, secondsLeft } }) : previous));
    socket.on("live:finished", (result) => setLiveState((previous) => ({ ...previous, finished: true, leaderboard: result.leaderboard })));
    socket.on("connect_error", () => setLiveMessage("Connection interrupted. Sign in again or retry the room PIN."));
    socket.on("disconnect", () => setLiveMessage("Connection interrupted. Retry joining to re-enter the room."));
  }

  return (
    <section className="dashboard-content" aria-labelledby="student-title">
      <div className="dashboard-heading"><div><p className="eyebrow"><span className="eyebrow-dot" /> STUDENT DESK</p><h1 id="student-title">Welcome, {user.name.split(" ")[0]}.</h1><p className="intro-copy">Your recent quizzes, live rooms, and a little friendly competition.</p></div><div className="dashboard-heading-actions"><Link className="button button-secondary" to="/live/host">Host live quiz</Link><Link className="button button-primary" to="/">Browse quizzes <span aria-hidden="true">↗</span></Link></div></div>
      <div className="dashboard-grid">
        <article className="dashboard-panel live-panel" id="join-live"><p className="eyebrow">JOIN A LIVE QUIZ</p><h2>Got a game PIN?</h2><form className="pin-form" onSubmit={joinLiveRoom}><label htmlFor="live-pin">Six-digit room PIN</label><div><input id="live-pin" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={pin} onChange={(event) => setPin(event.target.value.replace(/\D/g, "").slice(0, 6))} required /><button className="button button-primary" type="submit">Join room <span aria-hidden="true">↗</span></button></div></form>{liveMessage && <p className="form-message" role="status">{liveMessage}</p>}{liveState?.finished ? <FinalLeaderboard leaderboard={liveState.leaderboard} /> : liveState?.question ? <LiveQuestion question={liveState.question} onAnswer={(answer) => socketRef.current?.emit("live:answer", Number.isInteger(answer) ? { pin, answerIndex: answer } : { pin, answer })} /> : null}{liveState?.leaderboard && !liveState?.finished && <ol className="live-ranks">{liveState.leaderboard.map((row) => <li key={row.userId}>{row.name}<strong>{row.score}</strong></li>)}</ol>}</article>
        <article className="dashboard-panel"><div className="panel-heading"><div><p className="eyebrow">RECENT ACTIVITY</p><h2>Your quiz history</h2></div><Link className="text-link" to="/history">Full history <span aria-hidden="true">↗</span></Link></div>{attempts.length ? <div className="table-wrap"><table><thead><tr><th>Quiz</th><th>Score</th><th>Date</th></tr></thead><tbody>{attempts.slice(0, 5).map((attempt) => <tr key={attempt.id}><td>{attempt.quiz.title}</td><td>{attempt.score}/{attempt.totalMarks} · {attempt.percentage}%</td><td>{new Date(attempt.createdAt).toLocaleDateString()}</td></tr>)}</tbody></table></div> : <p className="muted-copy">Your completed quizzes will show up here.</p>}</article>
      </div>
      <article className="dashboard-panel leaderboard-preview"><div className="panel-heading"><div><p className="eyebrow">THE CROWD</p><h2>Overall leaderboard</h2></div><Link className="text-link" to="/leaderboards">See everyone <span aria-hidden="true">↗</span></Link></div>{leaderboard.length ? <ol className="rank-list">{leaderboard.slice(0, 5).map((entry) => <li key={entry.userId}><span className="rank-number">{String(entry.rank).padStart(2, "0")}</span><span>{entry.name}</span><strong>{entry.percentage}%</strong></li>)}</ol> : <p className="muted-copy">Scores appear once students complete a published quiz.</p>}</article>
    </section>
  );
}

function FinalLeaderboard({ leaderboard = [] }) {
  if (!leaderboard.length) return <p className="empty-state">The quiz is complete.</p>;
  return <section className="live-final" aria-label="Final leaderboard"><p className="eyebrow">FINAL RESULTS</p><h2>Winner podium</h2><ol className="winner-podium">{leaderboard.slice(0, 3).map((row, index) => <li className={`podium-place podium-place-${index + 1}`} key={row.userId}><span>{index + 1}</span><strong>{row.name}</strong><small>{row.score} pts</small></li>)}</ol></section>;
}

function LiveQuestion({ question, onAnswer }) {
  const [answer, setAnswer] = useState(null);
  const [textAnswer, setTextAnswer] = useState("");
  useEffect(() => { setAnswer(null); setTextAnswer(""); }, [question?.position]);
  if (!question) return null;
  const expectsText = ["FILL_BLANK", "SHORT_ANSWER"].includes(question.type);
  return <article className="live-question"><p>Question {question.position + 1} · {question.secondsLeft}s</p><h3>{question.prompt}</h3>{expectsText ? <form onSubmit={(event) => { event.preventDefault(); setAnswer(textAnswer); onAnswer(textAnswer); }}><label className="answer-text-field">Your answer{question.type === "SHORT_ANSWER" ? <textarea rows={2} maxLength={500} value={textAnswer} onChange={(event) => setTextAnswer(event.target.value)} disabled={answer !== null} /> : <input maxLength={500} value={textAnswer} onChange={(event) => setTextAnswer(event.target.value)} disabled={answer !== null} />}</label><button className="button button-primary" type="submit" disabled={answer !== null || !textAnswer.trim()}>Submit answer</button></form> : <div>{question.options.map((option, index) => <button className={`answer-option${answer === index ? " answer-selected" : ""}`} type="button" key={`${option}-${index}`} disabled={answer !== null} onClick={() => { setAnswer(index); onAnswer(index); }}><span className="answer-letter">{String.fromCharCode(65 + index)}</span>{option}</button>)}</div>}</article>;
}