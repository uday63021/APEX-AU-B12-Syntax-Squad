"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { io } from "socket.io-client";
import { apiFetch, SOCKET_URL } from "../api";

const sampleBulkTemplate = JSON.stringify({
  title: "My Subject Quiz",
  subject: "Python Programming",
  category: "Programming",
  difficulty: "MEDIUM",
  timeLimitSec: 15,
  attemptLimit: 0,
  isPublic: true,
  questions: [
    { type: "MCQ", prompt: "Which keyword defines a Python function?", options: ["function", "def", "fun", "define"], correctIndex: 1, marks: 1, difficulty: "EASY", explanation: "def begins a Python function definition." },
    { type: "TRUE_FALSE", prompt: "Python lists are mutable.", correctIndex: 0, marks: 1, difficulty: "EASY", explanation: "Lists can be changed after creation." },
    { type: "FILL_BLANK", prompt: "Complete: Python uses _____ for a function definition.", acceptedAnswers: ["def"], marks: 1, difficulty: "EASY", explanation: "The def keyword defines a function." },
    { type: "SHORT_ANSWER", prompt: "Explain why Python is called an interpreted language.", acceptedAnswers: ["executes source code line by line", "interpreter executes code"], marks: 2, difficulty: "MEDIUM", explanation: "Python source is executed by an interpreter." },
  ],
}, null, 2);

export default function LiveHostRoom({ user }) {
  const [searchParams] = useSearchParams();
  const [quizzes, setQuizzes] = useState([]);
  const [quizId, setQuizId] = useState(() => searchParams.get("quiz") || "");
  const [timeLimitSec, setTimeLimitSec] = useState(15);
  const [liveRoom, setLiveRoom] = useState(null);
  const [message, setMessage] = useState("");
  const [inviteMessage, setInviteMessage] = useState("");
  const [importMode, setImportMode] = useState("room");
  const [bulkJson, setBulkJson] = useState("");
  const [importing, setImporting] = useState(false);
  const socketRef = useRef(null);
  const liveRoomRef = useRef(null);

  useEffect(() => {
    liveRoomRef.current = liveRoom;
  }, [liveRoom]);

  useEffect(() => {
    Promise.all([
      apiFetch("/api/quizzes"),
      user.role === "STUDENT" ? apiFetch("/api/student/custom-quizzes") : Promise.resolve(null),
    ]).then(async ([publicResponse, customResponse]) => {
      const publicData = await publicResponse.json();
      const publicQuizzes = publicResponse.ok ? publicData.quizzes || [] : [];
      const customData = customResponse ? await customResponse.json() : { quizzes: [] };
      const customQuizzes = customResponse?.ok ? customData.quizzes || [] : [];
      const merged = [...publicQuizzes, ...customQuizzes].filter((quiz, index, items) => items.findIndex((item) => item.id === quiz.id) === index);
      setQuizzes(merged);
      if (!quizId && merged.length) setQuizId(merged[0].id);
    }).catch(() => setMessage("Unable to load quizzes for live hosting."));

    const socket = io(SOCKET_URL, { withCredentials: true, autoConnect: false });
    socketRef.current = socket;
    socket.on("live:state", setLiveRoom);
    socket.on("live:question", (question) => setLiveRoom((room) => ({ ...room, phase: "QUESTION", question })));
    socket.on("live:question-result", (result) => setLiveRoom((room) => ({ ...room, phase: "REVEAL", result, leaderboard: result.leaderboard })));
    socket.on("live:leaderboard", (leaderboard) => setLiveRoom((room) => ({ ...room, leaderboard })));
    socket.on("live:finished", (result) => setLiveRoom((room) => ({ ...room, phase: "COMPLETE", leaderboard: result.leaderboard })));
    socket.on("disconnect", () => setMessage("Connection interrupted. Reconnect to continue hosting this room."));
    socket.on("connect", () => {
      const room = liveRoomRef.current;
      if (!room?.pin) return;
      socket.emit("host:rejoin", { pin: room.pin }, (response) => {
        if (response?.ok) setLiveRoom(response.room);
        else setMessage(response?.error || "Unable to rejoin the host room.");
      });
    });
    socket.on("live:error", ({ error }) => setMessage(error));

    return () => socket.disconnect();
  }, []);

  function createRoom(event) {
    event.preventDefault();
    setMessage("");
    setInviteMessage("");
    if (!quizId) {
      setMessage("Select a quiz first.");
      return;
    }
    const socket = socketRef.current;
    if (!socket.connected) socket.connect();
    socket.emit("host:create", { quizId, timeLimitSec: Number(timeLimitSec) }, (response) => {
      if (!response?.ok) {
        setMessage(response?.error || "Unable to create the live room.");
        return;
      }
      setLiveRoom(response.room);
      setMessage("Room created. Share the PIN or invite link.");
    });
  }

  function socketControl(eventName, successMessage) {
    if (!liveRoom) return;
    socketRef.current?.emit(eventName, { pin: liveRoom.pin }, (response) => {
      if (!response?.ok) setMessage(response?.error || "Unable to update the live room.");
      else setMessage(successMessage);
    });
  }

  async function bulkImport(event) {
    event.preventDefault();
    setImporting(true);
    setMessage("");
    try {
      const payload = JSON.parse(bulkJson);
      const response = await apiFetch("/api/quizzes/bulk-import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) {
        const fieldDetails = data.details && typeof data.details === "object"
          ? Object.entries(data.details).flatMap(([field, messages]) => Array.isArray(messages) ? messages.map((item) => `${field}: ${item}`) : []).join(" ")
          : "";
        throw new Error(fieldDetails || data.error || "Bulk import failed.");
      }
      setMessage(`Imported ${data.imported} questions into ${data.quiz.title}.`);
      setQuizId(data.quiz.id);
      setBulkJson("");
      setImportMode("room");
      setQuizzes((current) => [{ id: data.quiz.id, title: data.quiz.title }, ...current.filter((quiz) => quiz.id !== data.quiz.id)]);
    } catch (error) {
      setMessage(error instanceof SyntaxError ? "The JSON is invalid. Use the sample template and try again." : error.message);
    } finally {
      setImporting(false);
    }
  }

  async function copyInviteLink() {
    if (!liveRoom) return;
    const inviteLink = new URL(`/live/join?pin=${liveRoom.pin}`, window.location.origin).href;
    try {
      await navigator.clipboard.writeText(inviteLink);
      setInviteMessage("Invite link copied.");
    } catch {
      setInviteMessage("Copy unavailable. Share the PIN instead.");
    }
  }

  function FinalPodium({ leaderboard = [] }) {
  if (!leaderboard.length) return null;
  return <section className="live-final" aria-label="Final leaderboard"><p className="eyebrow">FINAL RESULTS</p><h2>Winner podium</h2><ol className="winner-podium">{leaderboard.slice(0, 3).map((row, index) => <li className={`podium-place podium-place-${index + 1}`} key={row.userId}><span>{index + 1}</span><strong>{row.name}</strong><small>{row.score} pts</small></li>)}</ol></section>;
}

const isCreator = liveRoom?.hostId === user.id;

  return (
    <section className="dashboard-content" aria-labelledby="live-host-title">
      <div className="dashboard-heading">
        <div><p className="eyebrow"><span className="eyebrow-dot" /> LIVE ROOM</p><h1 id="live-host-title">Host a live quiz.</h1><p className="intro-copy">Choose a quiz, create a PIN, and invite players from any account type.</p></div>
        <span className="role-label">{user.role === "ADMIN" ? "ADMINISTRATOR" : user.role === "CREATOR" ? "QUIZ CREATOR" : "STUDENT HOST"}</span>
      </div>

      <section className="dashboard-panel live-host-panel">
        {!liveRoom && <nav className="bulk-import-tabs" aria-label="Live host setup"><button type="button" className={importMode === "room" ? "analysis-filter-active" : ""} aria-pressed={importMode === "room"} onClick={() => setImportMode("room")}>Create Room</button><button type="button" className={importMode === "import" ? "analysis-filter-active" : ""} aria-pressed={importMode === "import"} onClick={() => setImportMode("import")}>Bulk Import (JSON)</button></nav>}
        {!liveRoom && importMode === "import" ? (
          <form className="bulk-import-form" onSubmit={bulkImport}>
            <div className="bulk-import-heading"><div><p className="eyebrow">JSON QUESTION BANK</p><h2>Import multiple questions</h2></div><button className="button button-secondary" type="button" onClick={() => setBulkJson(sampleBulkTemplate)}>Load sample JSON</button></div>
            <label>Quiz JSON<textarea value={bulkJson} onChange={(event) => setBulkJson(event.target.value)} rows={16} spellCheck="false" placeholder="Paste bulk-import JSON here" required /></label>
            <button className="button button-primary" type="submit" disabled={importing}>{importing ? "Importing..." : "Import quiz and questions"}</button>
          </form>
        ) : !liveRoom ? (
          <form className="live-host-form" onSubmit={createRoom}>
            <label>Quiz<select value={quizId} onChange={(event) => setQuizId(event.target.value)} required><option value="">Select a quiz</option>{quizzes.map((quiz) => <option value={quiz.id} key={quiz.id}>{quiz.title}</option>)}</select></label>
            <label>Seconds per question<input type="number" min="5" max="180" value={timeLimitSec} onChange={(event) => setTimeLimitSec(event.target.value)} required /></label>
            <button className="button button-primary" type="submit">Create room <span aria-hidden="true">＋</span></button>
          </form>
        ) : (
          <div className="live-host-room">
            <div className="live-room-heading"><div><p className="eyebrow">ROOM PIN</p><strong className="live-room-pin">{liveRoom.pin}</strong></div><button className="button button-secondary" type="button" onClick={copyInviteLink}>Copy invite link</button></div>
            {inviteMessage && <p className="form-message" role="status">{inviteMessage}</p>}
            <p className="muted-copy">Invite link: <strong>{window.location.origin}/live/join?pin={liveRoom.pin}</strong></p>

            {isCreator && (
              <div className="live-host-controls">
                {liveRoom.phase === "LOBBY" && <button className="button button-primary" type="button" onClick={() => socketControl("host:start", "Quiz started.")} disabled={!liveRoom.participants?.length}>Start quiz</button>}
                {(liveRoom.phase === "QUESTION" || liveRoom.phase === "REVEAL") && <button className="button button-secondary" type="button" onClick={() => socketControl("host:next", "Advanced to the next phase.")}>Next question</button>}
                {liveRoom.phase !== "COMPLETE" && <button className="button button-secondary" type="button" onClick={() => socketControl("host:end", "Room ended.")}>End room</button>}
              </div>
            )}

            {liveRoom.participants && <p className="muted-copy">Players joined: {liveRoom.participants.length}</p>}
            {liveRoom.question && <article className="live-host-question"><p>Question {liveRoom.question.position + 1}</p><h3>{liveRoom.question.prompt}</h3></article>}
            {liveRoom.phase === "COMPLETE" && liveRoom.leaderboard && <FinalPodium leaderboard={liveRoom.leaderboard} />}
            {liveRoom.leaderboard && liveRoom.phase !== "COMPLETE" && <ol className="live-ranks">{liveRoom.leaderboard.map((row) => <li key={row.userId}>{row.name}<strong>{row.score}</strong></li>)}</ol>}
          </div>
        )}
        {message && <p className="form-message" role="status">{message}</p>}
      </section>
    </section>
  );
}
