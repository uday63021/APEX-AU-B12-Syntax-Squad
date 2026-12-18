"use client";

import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { apiFetch } from "../api";

export default function StudentProfile() {
  const [profile, setProfile] = useState(null);
  const [stats, setStats] = useState(null);
  const [badges, setBadges] = useState([]);
  const [editing, setEditing] = useState(false);
  const [profileMessage, setProfileMessage] = useState("");
  const [passwordMessage, setPasswordMessage] = useState("");
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch("/api/profile")
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Unable to load your profile.");
        setProfile(data.profile);
        setStats(data.stats);
        setBadges(data.badges);
      })
      .catch((error) => setProfileMessage(error.message))
      .finally(() => setLoading(false));
  }, []);

  async function saveProfile(event) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const response = await apiFetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(Object.fromEntries(formData)),
    });
    const data = await response.json();
    if (!response.ok) {
      setProfileMessage(data.error || "Unable to save profile.");
      return;
    }
    setProfile(data.profile);
    setProfileMessage("Profile updated.");
    setEditing(false);
  }

  async function changePassword(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const response = await apiFetch("/api/auth/change-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(Object.fromEntries(formData)),
    });
    const data = await response.json();
    setPasswordMessage(response.ok ? "Password updated. Other active sessions have been signed out." : data.error || "Unable to change password.");
    if (response.ok) form.reset();
  }

  if (loading) return <p className="empty-state">Loading profile...</p>;
  if (!profile) return <p className="empty-state" role="alert">{profileMessage || "Unable to load your profile."}</p>;

  const initials = profile.name.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase();

  return (
    <section className="dashboard-content profile-content" aria-labelledby="profile-title">
      <div className="dashboard-heading">
        <div><p className="eyebrow"><span className="eyebrow-dot" /> YOUR ACCOUNT</p><h1 id="profile-title">My profile</h1><p className="intro-copy">Your details and a snapshot of your quiz progress.</p></div>
        <button className="button button-secondary" type="button" onClick={() => { setEditing((value) => !value); setProfileMessage(""); }}>{editing ? "Cancel edit" : "Edit profile"}</button>
      </div>

      <section className="profile-overview" aria-label="Account details">
        <div className="profile-identity"><div className="profile-avatar" aria-hidden="true">{initials}</div><div><h2>{profile.name}</h2><p>{profile.email}</p><span className={`role-label role-${profile.role.toLowerCase()}`}>{profile.role}</span></div></div>
        {editing ? <form className="profile-edit-form" onSubmit={saveProfile}>
          <label>Full name<input name="name" defaultValue={profile.name} minLength={2} maxLength={80} required /></label>
          <label>Student ID / Roll Number<input name="studentNumber" defaultValue={profile.studentNumber || ""} maxLength={40} placeholder="Optional" /></label>
          <label className="profile-bio-field">About you<textarea name="bio" defaultValue={profile.bio || ""} maxLength={240} placeholder="A few words about what you like to learn" /></label>
          {profileMessage && <p className="form-message" role="status">{profileMessage}</p>}
          <button className="button button-primary" type="submit">Save profile <span aria-hidden="true">↗</span></button>
        </form> : <dl className="profile-details">
          <div><dt>Full name</dt><dd>{profile.name}</dd></div>
          <div><dt>Email</dt><dd>{profile.email}</dd></div>
          <div><dt>Student ID / Roll Number</dt><dd>{profile.studentNumber || profile.id}</dd></div>
          <div><dt>Role</dt><dd><span className={`role-label role-${profile.role.toLowerCase()}`}>{profile.role}</span></dd></div>
          {profile.bio && <div className="profile-bio-row"><dt>About</dt><dd>{profile.bio}</dd></div>}
          {profileMessage && <p className="form-message" role="status">{profileMessage}</p>}
        </dl>}
      </section>

      <section className="profile-stats" aria-labelledby="profile-stats-title">
        <div className="panel-heading"><div><p className="eyebrow">YOUR PROGRESS</p><h2 id="profile-stats-title">Performance stats</h2></div><Link className="text-link" to="/history">View history <span aria-hidden="true">↗</span></Link></div>
        <div className="profile-stat-grid">
          <article><span>Total quizzes attempted</span><strong>{stats.totalQuizzesAttempted}</strong></article>
          <article><span>Average percentage</span><strong>{stats.averagePercentage}%</strong></article>
          <article><span>Highest score</span><strong>{stats.highestScore ? `${stats.highestScore.percentage}%` : "—"}</strong><small>{stats.highestScore ? `${stats.highestScore.score} / ${stats.highestScore.totalMarks} marks` : "No quiz results yet"}</small></article>
          <article><span>Current quiz streak</span><strong>{stats.currentStreak} {stats.currentStreak === 1 ? "day" : "days"}</strong></article>
        </div>
      </section>

      <section className="profile-badges" aria-labelledby="badges-title"><div className="panel-heading"><div><p className="eyebrow">MILESTONES</p><h2 id="badges-title">Achievement badges</h2></div></div><div className="badge-grid">{badges.map((badge) => <article className={`achievement-badge${badge.earned ? " badge-earned" : " badge-locked"}`} key={badge.id}><span className="badge-mark" aria-hidden="true">{badge.earned ? "✦" : "·"}</span><div><h3>{badge.title}</h3><p>{badge.description}</p></div><span className="badge-state">{badge.earned ? "Earned" : "Locked"}</span></article>)}</div></section>

      <section className="dashboard-panel password-panel" aria-labelledby="password-title"><div className="panel-heading"><div><p className="eyebrow">ACCOUNT SECURITY</p><h2 id="password-title">Change password</h2></div></div><form className="password-form" onSubmit={changePassword}>
        <label>Current password<span className="password-control"><input name="currentPassword" type={showCurrentPassword ? "text" : "password"} autoComplete="current-password" required /><button type="button" className="password-visibility" aria-label={`${showCurrentPassword ? "Hide" : "Show"} current password`} aria-pressed={showCurrentPassword} onClick={() => setShowCurrentPassword((visible) => !visible)}><PasswordEye visible={showCurrentPassword} /></button></span></label>
        <label>New password<span className="password-control"><input name="newPassword" type={showNewPassword ? "text" : "password"} minLength={10} maxLength={128} autoComplete="new-password" required /><button type="button" className="password-visibility" aria-label={`${showNewPassword ? "Hide" : "Show"} new password`} aria-pressed={showNewPassword} onClick={() => setShowNewPassword((visible) => !visible)}><PasswordEye visible={showNewPassword} /></button></span></label>
        <button className="button button-secondary" type="submit">Update password</button>
      </form>{passwordMessage && <p className="form-message" role="status">{passwordMessage}</p>}</section>
    </section>
  );
}

function PasswordEye({ visible }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M2.5 12s3.2-6 9.5-6 9.5 6 9.5 6-3.2 6-9.5 6-9.5-6-9.5-6Z" /><circle cx="12" cy="12" r="2.5" />{visible && <path d="m4 4 16 16" />}</svg>;
}