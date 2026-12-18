"use client";

import { Link, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { useAuth } from "../auth-context";

const dashboardForRole = { STUDENT: "/student", CREATOR: "/creator", ADMIN: "/admin" };

const roleLinks = {
  STUDENT: [
    { label: "Student Dashboard", href: "/student", icon: "⌂" },
    { label: "Host Live Quiz", href: "/live/host", icon: "＋" },
    { label: "All Quizzes", href: "/", icon: "▤" },
    { label: "Practice Quiz", href: "/practice", icon: "✎" },
    { label: "Join Live Quiz · Enter PIN", href: "/live/join", icon: "◉" },
    { label: "My Profile", href: "/profile", icon: "◎" },
    { label: "My Quiz History & Scores", href: "/history", icon: "▤" },
    { label: "Quiz Analysis", href: "/analysis", icon: "◫" },
    { label: "Custom Quiz", href: "/custom-quiz", icon: "＋" },
    { label: "Community Quizzes", href: "/community", icon: "◎" },
    { label: "Leaderboard", href: "/leaderboards", icon: "↗" },
    { label: "Bookmarked Questions", href: "/bookmarks", icon: "☆" },
  ],
  CREATOR: [
    { label: "Quiz Creator Dashboard", href: "/creator", icon: "⌂" },
    { label: "All Quizzes", href: "/", icon: "▤" },
    { label: "Practice Quiz", href: "/practice", icon: "✎" },
    { label: "Host Live Quiz", href: "/live/host", icon: "＋" },
    { label: "Community Quizzes", href: "/community", icon: "◎" },
    { label: "My Profile", href: "/profile", icon: "◎" },
    { label: "Leaderboard", href: "/leaderboards", icon: "↗" },
  ],
  ADMIN: [
    { label: "Administrator Dashboard", href: "/admin", icon: "⌂" },
    { label: "All Quizzes", href: "/", icon: "▤" },
    { label: "Practice Quiz", href: "/practice", icon: "✎" },
    { label: "Host Live Quiz", href: "/live/host", icon: "＋" },
    { label: "Quiz Moderation", href: "/admin#moderation", icon: "✓" },
    { label: "Manage Users", href: "/admin#users", icon: "♙" },
    { label: "Community Quizzes", href: "/community", icon: "◎" },
    { label: "My Profile", href: "/profile", icon: "◎" },
    { label: "Leaderboard", href: "/leaderboards", icon: "↗" },
  ],
};

export default function SiteHeader() {
  const navigate = useNavigate();
  const { user, signOut: signOutUser } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [theme, setTheme] = useState("light");

  useEffect(() => {
    const savedTheme = window.localStorage.getItem("quickquiz-theme") === "dark" ? "dark" : "light";
    setTheme(savedTheme);
    document.documentElement.dataset.theme = savedTheme;
  }, []);

  async function signOut() {
    await signOutUser();
    setMenuOpen(false);
    navigate("/");
  }

  function changeTheme() {
    const nextTheme = theme === "dark" ? "light" : "dark";
    setTheme(nextTheme);
    document.documentElement.dataset.theme = nextTheme;
    window.localStorage.setItem("quickquiz-theme", nextTheme);
  }

  useEffect(() => {
    if (!menuOpen) return undefined;
    function onKeyDown(event) {
      if (event.key === "Escape") setMenuOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  const menuItems = user ? roleLinks[user.role] || [] : [
    { label: "All Quizzes", href: "/", icon: "▤" },
    { label: "Practice Quiz", href: "/practice", icon: "✎" },
    { label: "Community Quizzes", href: "/community", icon: "◎" },
    { label: "Leaderboard", href: "/leaderboards", icon: "↗" },
  ];

  return (
    <header className="topbar">
      <nav className="nav-inner" aria-label="Main navigation">
        <Link className="wordmark" to="/"><span className="wordmark-icon" aria-hidden="true">q</span>QuickQuiz</Link>
        <div className="nav-links">
          <Link className="nav-link" to="/">Browse</Link>
          <Link className="nav-link" to="/leaderboards">Leaderboards</Link>
          {user ? <>
            <Link className="nav-link" to={dashboardForRole[user.role] || "/student"}>Dashboard</Link>
            <Link className="nav-link" to="/live/host">Host Live Quiz</Link>
            <Link className="nav-link" to="/profile">My Profile</Link>
            <button className="nav-link nav-button" type="button" onClick={signOut}>Sign out</button>
          </> : <>
            <Link className="nav-link" to="/auth/login">Sign in</Link>
            <Link className="nav-join" to="/auth/register">Join</Link>
          </>}
        </div>
        <button className={`menu-toggle${menuOpen ? " menu-toggle-open" : ""}`} type="button" aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"} aria-expanded={menuOpen} aria-controls="site-drawer" onClick={() => setMenuOpen((open) => !open)}>
          <span aria-hidden="true">☰</span>
        </button>
      </nav>
      {menuOpen && <button className="drawer-backdrop" type="button" aria-label="Close navigation menu" onClick={() => setMenuOpen(false)} />}
      <aside className={`nav-drawer${menuOpen ? " nav-drawer-open" : ""}`} id="site-drawer" aria-label="QuickQuiz menu" aria-hidden={!menuOpen} inert={!menuOpen}>
        <div className="drawer-heading"><div><p className="eyebrow"><span className="eyebrow-dot" /> QUICK LINKS</p><h2>Your quiz desk</h2></div><button className="drawer-close" type="button" aria-label="Close menu" onClick={() => setMenuOpen(false)}>×</button></div>
        {user && <div className="drawer-user"><span className="drawer-avatar" aria-hidden="true">{user.name.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase()}</span><div><strong>{user.name}</strong><span>{user.role.toLowerCase()}</span></div></div>}
        <nav className="drawer-links" aria-label="Quick links">{menuItems.map((item) => <Link className="drawer-link" to={item.href} key={item.label} onClick={() => setMenuOpen(false)}><span className="drawer-link-icon" aria-hidden="true">{item.icon}</span><span>{item.label}</span><span className="drawer-chevron" aria-hidden="true">↗</span></Link>)}</nav>
        <div className="drawer-preferences"><button className="drawer-action" type="button" onClick={changeTheme}><span className="drawer-link-icon" aria-hidden="true">{theme === "dark" ? "☼" : "◐"}</span><span>{theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}</span><span className={`theme-switch${theme === "dark" ? " theme-switch-on" : ""}`} aria-hidden="true"><i /></span></button><Link className="drawer-link" to="/help" onClick={() => setMenuOpen(false)}><span className="drawer-link-icon" aria-hidden="true">?</span><span>Quiz Rules & Help</span><span className="drawer-chevron" aria-hidden="true">↗</span></Link></div>
        <div className="drawer-footer">{user ? <button className="drawer-action drawer-logout" type="button" onClick={signOut}><span className="drawer-link-icon" aria-hidden="true">↪</span><span>Sign out</span></button> : <div className="drawer-auth-links"><Link className="button button-secondary" to="/auth/login" onClick={() => setMenuOpen(false)}>Sign in</Link><Link className="button button-primary" to="/auth/register" onClick={() => setMenuOpen(false)}>Create account <span aria-hidden="true">↗</span></Link></div>}</div>
      </aside>
    </header>
  );
}