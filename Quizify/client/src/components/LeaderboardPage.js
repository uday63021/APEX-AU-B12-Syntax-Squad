"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "../api";

export default function LeaderboardPage() {
  const [leaderboard, setLeaderboard] = useState([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    apiFetch("/api/leaderboards").then((response) => response.json()).then((data) => setLeaderboard(data.leaderboard || [])).finally(() => setLoading(false));
  }, []);

  return <section className="dashboard-content" aria-labelledby="leaderboard-title"><p className="eyebrow"><span className="eyebrow-dot" /> FRIENDLY COMPETITION</p><h1 id="leaderboard-title">Leaderboard</h1><p className="intro-copy">Each student appears with their best score across published quizzes.</p><article className="dashboard-panel">{loading ? <p className="muted-copy">Loading rankings...</p> : leaderboard.length ? <div className="table-wrap"><table><thead><tr><th>Rank</th><th>Student</th><th>Best quiz</th><th>Score</th><th>Percent</th></tr></thead><tbody>{leaderboard.map((entry) => <tr key={entry.userId}><td>{entry.rank}</td><td>{entry.name}</td><td>{entry.quiz.title}</td><td>{entry.score}/{entry.totalMarks}</td><td>{entry.percentage}%</td></tr>)}</tbody></table></div> : <p className="muted-copy">The leaderboard will fill in as students complete quizzes.</p>}</article></section>;
}