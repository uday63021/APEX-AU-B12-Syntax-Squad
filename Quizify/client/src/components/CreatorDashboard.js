"use client";

import { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
import { apiFetch, SOCKET_URL } from "../api";

const emptyQuestion = () => ({ type: "MCQ", prompt: "", options: ["", "", "", ""], acceptedAnswers: [], correctIndex: 0, marks: 1, difficulty: "MEDIUM" });
const emptyQuiz = () => ({ title: "", subject: "", category: "", difficulty: "MEDIUM", timeLimitSec: 15, attemptLimit: 0, isPublic: true, questions: [emptyQuestion()] });

export default function CreatorDashboard({ user }) {
  const [quizzes, setQuizzes] = useState([]);
  const [draft, setDraft] = useState(emptyQuiz);
  const [editingId, setEditingId] = useState(null);
  const [message, setMessage] = useState("");
  const [inviteMessage, setInviteMessage] = useState("");
  const [liveRoom, setLiveRoom] = useState(null);
  const socketRef = useRef(null);

  async function loadQuizzes() {
    const response = await apiFetch("/api/quizzes?mine=true");
    const data = await response.json();
    if (response.ok) setQuizzes(data.quizzes);
    else setMessage(data.error || "Unable to load your quizzes.");
  }

  useEffect(() => {
    loadQuizzes();
    const socket = io(SOCKET_URL, { withCredentials: true, autoConnect: false });
    socketRef.current = socket;
    socket.on("live:state", setLiveRoom);
    socket.on("live:question", (question) => setLiveRoom((room) => ({ ...room, phase: "QUESTION", question })));
    socket.on("live:question-result", (result) => setLiveRoom((room) => ({ ...room, phase: "REVEAL", result, leaderboard: result.leaderboard })));
    socket.on("live:leaderboard", (leaderboard) => setLiveRoom((room) => ({ ...room, leaderboard })));
    socket.on("live:finished", (result) => setLiveRoom((room) => ({ ...room, phase: "COMPLETE", leaderboard: result.leaderboard })));
    return () => socket.disconnect();
  }, []);

  function updateQuestion(index, key, value) {
    setDraft((current) => ({ ...current, questions: current.questions.map((question, itemIndex) => itemIndex === index ? { ...question, [key]: value } : question) }));
  }

  function updateOption(questionIndex, optionIndex, value) {
    setDraft((current) => ({ ...current, questions: current.questions.map((question, index) => index === questionIndex ? { ...question, options: question.options.map((option, position) => position === optionIndex ? value : option) } : question) }));
  }

  async function saveQuiz(event) {
    event.preventDefault();
    setMessage("");
    const response = await apiFetch(editingId ? `/api/quizzes/${editingId}` : "/api/quizzes", {
      method: editingId ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...draft, timeLimitSec: Number(draft.timeLimitSec), attemptLimit: Number(draft.attemptLimit), isPublic: Boolean(draft.isPublic), questions: draft.questions.map((question) => ({ ...question, correctIndex: Number(question.correctIndex), marks: Number(question.marks), acceptedAnswers: question.acceptedAnswers || [] })) }),
    });
    const data = await response.json();
    if (!response.ok) { setMessage(data.error || "Unable to save quiz."); return; }
    setMessage(editingId ? "Quiz updated and returned for review." : "Quiz created and sent for administrator approval.");
    setDraft(emptyQuiz());
    setEditingId(null);
    await loadQuizzes();
  }

  async function editQuiz(id) {
    const response = await apiFetch(`/api/quizzes/${id}`);
    const data = await response.json();
    if (!response.ok) { setMessage(data.error || "Unable to edit quiz."); return; }
    setEditingId(id);
    setDraft({ ...data.quiz, questions: data.quiz.questions.map((question) => ({ type: question.type || "MCQ", prompt: question.prompt, options: question.options, acceptedAnswers: question.acceptedAnswers || [], studyNotes: question.studyData?.notes || "", correctIndex: question.correctIndex, marks: question.marks, difficulty: question.difficulty })) });
    document.getElementById("quiz-builder")?.scrollIntoView({ behavior: "smooth" });
  }

  async function deleteQuiz(id) {
    if (!window.confirm("Delete this quiz? This cannot be undone.")) return;
    const response = await apiFetch(`/api/quizzes/${id}`, { method: "DELETE" });
    const data = await response.json();
    setMessage(response.ok ? "Quiz deleted." : data.error || "Unable to delete quiz.");
    if (response.ok) await loadQuizzes();
  }

  function createLiveRoom(quizId) {
    const socket = socketRef.current;
    if (!socket.connected) socket.connect();
    socket.emit("host:create", { quizId }, (response) => {
      if (!response?.ok) { setMessage(response?.error || "Unable to create a live room."); return; }
      setLiveRoom(response.room);
      setMessage("");
    });
  }

  function startLiveRoom() {
    socketRef.current?.emit("host:start", { pin: liveRoom.pin }, (response) => {
      if (!response?.ok) setMessage(response?.error || "Unable to start the quiz.");
    });
  }

  async function copyInviteLink() {
    try {
      const inviteLink = new URL(`/live/join?pin=${liveRoom.pin}`, window.location.origin).href;
      await navigator.clipboard.writeText(inviteLink);
      setInviteMessage("Invite link copied.");
    } catch {
      setInviteMessage("Copy unavailable. Share the PIN instead.");
    }
  }

  return (
    <section className="dashboard-content" aria-labelledby="creator-title">
      <div className="dashboard-heading"><div><p className="eyebrow"><span className="eyebrow-dot" /> CREATOR DESK</p><h1 id="creator-title">Build a good question.</h1><p className="intro-copy">Create a quiz, submit it for review, or host it live for your group.</p></div><span className="role-label">{user.role === "ADMIN" ? "ADMINISTRATOR" : "QUIZ CREATOR"}</span></div>
      <section className="dashboard-panel builder-panel" id="quiz-builder" aria-labelledby="builder-title"><div className="panel-heading"><div><p className="eyebrow">QUIZ EDITOR</p><h2 id="builder-title">{editingId ? "Edit quiz" : "Create a quiz"}</h2></div>{editingId && <button className="button button-secondary" type="button" onClick={() => { setEditingId(null); setDraft(emptyQuiz()); }}>Cancel edit</button>}</div>
        <form className="builder-form" onSubmit={saveQuiz}>
          <div className="builder-fields"><label>Quiz title<input value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} minLength={3} maxLength={120} required /></label><label>Subject<input value={draft.subject} onChange={(event) => setDraft({ ...draft, subject: event.target.value })} required /></label><label>Category<input value={draft.category} onChange={(event) => setDraft({ ...draft, category: event.target.value })} required /></label><label>Difficulty<select value={draft.difficulty} onChange={(event) => setDraft({ ...draft, difficulty: event.target.value })}><option value="EASY">Easy</option><option value="MEDIUM">Medium</option><option value="HARD">Hard</option></select></label><label>Seconds per question<input type="number" min="5" max="180" value={draft.timeLimitSec} onChange={(event) => setDraft({ ...draft, timeLimitSec: event.target.value })} required /></label><label>Attempt limit (0 = unlimited)<input type="number" min="0" max="100" value={draft.attemptLimit} onChange={(event) => setDraft({ ...draft, attemptLimit: event.target.value })} required /></label><label className="visibility-toggle"><input type="checkbox" checked={draft.isPublic} onChange={(event) => setDraft({ ...draft, isPublic: event.target.checked })} />Publish to Community after approval</label></div>
          {draft.questions.map((question, index) => <fieldset className="question-editor" key={index}>
            <legend>Question {index + 1}</legend>
            <label>Question format<select value={question.type} onChange={(event) => setDraft((current) => ({ ...current, questions: current.questions.map((item, itemIndex) => itemIndex === index ? { ...item, type: event.target.value, correctIndex: 0 } : item) }))}><option value="MCQ">Multiple choice</option><option value="TRUE_FALSE">True / False</option><option value="FILL_BLANK">Fill in the blank</option><option value="SHORT_ANSWER">Short answer</option></select></label>
            <label>Question text<textarea value={question.prompt} onChange={(event) => updateQuestion(index, "prompt", event.target.value)} minLength={8} maxLength={500} required /></label>
            <label>Study note (optional)<textarea value={question.studyNotes || ""} onChange={(event) => updateQuestion(index, "studyNotes", event.target.value)} maxLength={800} placeholder="Add context, a key point, or an example" /></label>
            {question.type === "MCQ" && <div className="option-editor-grid">{question.options.map((option, optionIndex) => <label key={optionIndex}>Option {String.fromCharCode(65 + optionIndex)}<input value={option} onChange={(event) => updateOption(index, optionIndex, event.target.value)} required /></label>)}</div>}
            {question.type === "TRUE_FALSE" && <label>Correct answer<select value={question.correctIndex} onChange={(event) => updateQuestion(index, "correctIndex", Number(event.target.value))}><option value={0}>True</option><option value={1}>False</option></select></label>}
            {["FILL_BLANK", "SHORT_ANSWER"].includes(question.type) && <label>Accepted answers, one per line<textarea value={(question.acceptedAnswers || []).join("\n")} onChange={(event) => updateQuestion(index, "acceptedAnswers", event.target.value.split("\n").map((answer) => answer.trim()).filter(Boolean))} minLength={1} required /></label>}
            <div className="question-meta-fields"><label>Marks<input type="number" min="1" max="100" value={question.marks} onChange={(event) => updateQuestion(index, "marks", Number(event.target.value))} /></label><label>Difficulty<select value={question.difficulty} onChange={(event) => updateQuestion(index, "difficulty", event.target.value)}><option value="EASY">Easy</option><option value="MEDIUM">Medium</option><option value="HARD">Hard</option></select></label>{question.type === "MCQ" && <label>Correct option<select value={question.correctIndex} onChange={(event) => updateQuestion(index, "correctIndex", Number(event.target.value))}>{question.options.map((_, optionIndex) => <option value={optionIndex} key={optionIndex}>{String.fromCharCode(65 + optionIndex)}</option>)}</select></label>}{draft.questions.length > 1 && <button className="text-button danger-text" type="button" onClick={() => setDraft((current) => ({ ...current, questions: current.questions.filter((_, itemIndex) => itemIndex !== index) }))}>Remove question</button>}</div>
          </fieldset>)}
          <div className="builder-actions"><button className="button button-secondary" type="button" disabled={draft.questions.length >= 80} onClick={() => setDraft((current) => ({ ...current, questions: [...current.questions, emptyQuestion()] }))}>+ Add question</button><button className="button button-primary" type="submit">{editingId ? "Save changes" : "Submit for approval"}<span aria-hidden="true">↗</span></button></div>
        </form>
        {message && <p className="form-message" role="status">{message}</p>}
      </section>

      <section className="dashboard-panel" aria-labelledby="your-quizzes-title"><div className="panel-heading"><div><p className="eyebrow">YOUR LIBRARY</p><h2 id="your-quizzes-title">Your quizzes</h2></div></div>{quizzes.length ? <div className="host-quiz-list">{quizzes.map((quiz) => <article className="host-quiz-row" key={quiz.id}><div><h3>{quiz.title}</h3><p>{quiz.subject} · {quiz.category} · {quiz.questionCount} questions</p></div><span className={`status-label ${quiz.approved ? "status-approved" : "status-pending"}`}>{quiz.approved ? "Approved" : "Pending review"}</span><div className="row-actions"><button className="text-button" type="button" onClick={() => editQuiz(quiz.id)}>Edit</button><button className="text-button danger-text" type="button" onClick={() => deleteQuiz(quiz.id)}>Delete</button><button className="text-button" type="button" disabled={!quiz.approved} onClick={() => createLiveRoom(quiz.id)}>Host live</button></div></article>)}</div> : <p className="muted-copy">Your quizzes will appear here after you create one.</p>}</section>

      {liveRoom && <section className="dashboard-panel live-host-panel" aria-labelledby="live-host-title"><div className="panel-heading"><div><p className="eyebrow">LIVE ROOM · {liveRoom.phase || "LOBBY"}</p><h2 id="live-host-title">{liveRoom.quizTitle}</h2></div><div className="pin-display" aria-label={`Game PIN ${liveRoom.pin}`}>{liveRoom.pin}</div></div><p className="muted-copy">Share this six-digit PIN or send students the invite link.</p><div className="live-invite-actions"><button className="text-button" type="button" onClick={copyInviteLink}>Copy invite link</button><a className="text-link" href={`/live/join?pin=${liveRoom.pin}`}>Open join screen <span aria-hidden="true">↗</span></a></div>{inviteMessage && <p className="form-message" role="status">{inviteMessage}</p>}{liveRoom.phase === "LOBBY" && <><p className="muted-copy">{liveRoom.participants?.length || 0} {liveRoom.participants?.length === 1 ? "student" : "students"} joined</p>{liveRoom.participants?.length > 0 && <ul className="live-lobby-list">{liveRoom.participants.map((participant) => <li key={participant.userId}>{participant.name}</li>)}</ul>}<button className="button button-primary" type="button" onClick={startLiveRoom}>Start quiz <span aria-hidden="true">↗</span></button></>}{liveRoom.question && <div className="live-host-question"><p>Question {liveRoom.question.position + 1} · {liveRoom.question.secondsLeft}s</p><h3>{liveRoom.question.prompt}</h3></div>}{liveRoom.result && <p className="muted-copy">{liveRoom.result.acceptedAnswers?.length ? `Accepted answer: ${liveRoom.result.acceptedAnswers.join(" / ")}` : liveRoom.result.correctIndex !== undefined ? `Correct answer: ${liveRoom.result.correctIndex === 0 ? "A / True" : liveRoom.result.correctIndex === 1 ? "B / False" : String.fromCharCode(65 + liveRoom.result.correctIndex)}` : "Result revealed"}</p>}{liveRoom.leaderboard?.length > 0 && <ol className="live-ranks">{liveRoom.leaderboard.map((row) => <li key={row.userId}>{row.name}<strong>{row.score}</strong></li>)}</ol>}{liveRoom.phase === "COMPLETE" && <p className="form-message">Live quiz complete. Final results have been saved.</p>}</section>}
    </section>
  );
}