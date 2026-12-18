"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "../api";

export default function AdminDashboard() {
  const [users, setUsers] = useState([]);
  const [quizzes, setQuizzes] = useState([]);
  const [activity, setActivity] = useState([]);
  const [error, setError] = useState("");

  async function loadData() {
    const [userResponse, quizResponse, activityResponse] = await Promise.all([apiFetch("/api/admin/users"), apiFetch("/api/admin/quizzes"), apiFetch("/api/admin/activity")]);
    const [userData, quizData, activityData] = await Promise.all([userResponse.json(), quizResponse.json(), activityResponse.json()]);
    if (!userResponse.ok || !quizResponse.ok || !activityResponse.ok) { setError("Unable to load administrator data."); return; }
    setUsers(userData.users);
    setQuizzes(quizData.quizzes);
    setActivity(activityData.activity);
  }

  useEffect(() => { loadData(); }, []);

  async function updateUser(id, changes) {
    const response = await apiFetch(`/api/admin/users/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(changes) });
    const data = await response.json();
    if (!response.ok) { setError(data.error || "Unable to update user."); return; }
    setError("");
    await loadData();
  }

  async function setApproval(id, approved) {
    const response = await apiFetch(`/api/admin/quizzes/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ approved }) });
    const data = await response.json();
    if (!response.ok) { setError(data.error || "Unable to update quiz."); return; }
    await loadData();
  }

  return <section className="dashboard-content" aria-labelledby="admin-title"><div className="dashboard-heading"><div><p className="eyebrow"><span className="eyebrow-dot" /> PLATFORM CONTROL</p><h1 id="admin-title">Administrator desk.</h1><p className="intro-copy">Manage access, review quizzes, and keep an eye on platform activity.</p></div><span className="role-label">ADMIN</span></div>{error && <p className="form-message" role="alert">{error}</p>}
    <section className="dashboard-panel" id="moderation" aria-labelledby="moderation-title"><div className="panel-heading"><div><p className="eyebrow">MODERATION</p><h2 id="moderation-title">Quiz review</h2></div></div>{quizzes.length ? <div className="host-quiz-list">{quizzes.map((quiz) => <article className="host-quiz-row" key={quiz.id}><div><h3>{quiz.title}</h3><p>{quiz.subject} · {quiz.category} · by {quiz.creator?.name}</p></div><span className={`status-label ${quiz.approved ? "status-approved" : "status-pending"}`}>{quiz.approved ? "Approved" : "Pending"}</span><div className="row-actions"><button className="text-button" type="button" onClick={() => setApproval(quiz.id, !quiz.approved)}>{quiz.approved ? "Unpublish" : "Approve"}</button></div></article>)}</div> : <p className="muted-copy">No quizzes to review.</p>}</section>
    <section className="dashboard-panel" id="users" aria-labelledby="users-title"><div className="panel-heading"><div><p className="eyebrow">ACCESS CONTROL</p><h2 id="users-title">Users</h2></div></div><div className="table-wrap"><table><thead><tr><th>User</th><th>Role</th><th>Joined</th><th>Access</th></tr></thead><tbody>{users.map((user) => <tr key={user.id}><td>{user.name}<small className="table-subline">{user.email}</small></td><td><select aria-label={`Role for ${user.email}`} value={user.role} onChange={(event) => updateUser(user.id, { role: event.target.value })}><option value="STUDENT">Student</option><option value="CREATOR">Quiz creator</option><option value="ADMIN">Administrator</option></select></td><td>{new Date(user.createdAt).toLocaleDateString()}</td><td><button className="text-button" type="button" onClick={() => updateUser(user.id, { isDisabled: !user.isDisabled })}>{user.isDisabled ? "Enable" : "Disable"}</button></td></tr>)}</tbody></table></div></section>
    <section className="dashboard-panel" aria-labelledby="activity-title"><div className="panel-heading"><div><p className="eyebrow">AUDIT TRAIL</p><h2 id="activity-title">Recent activity</h2></div></div>{activity.length ? <ol className="activity-list">{activity.map((item) => <li key={item.id}><div><strong>{item.action.replaceAll("_", " ")}</strong><p>{item.summary}{item.user ? ` · ${item.user.name}` : ""}</p></div><time dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleString()}</time></li>)}</ol> : <p className="muted-copy">Platform events will appear here.</p>}</section>
  </section>;
}