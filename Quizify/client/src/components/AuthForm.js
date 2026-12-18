"use client";

import { Link, useLocation, useNavigate } from "react-router-dom";
import { useState } from "react";
import { apiFetch } from "../api";
import { useAuth } from "../auth-context";

export default function AuthForm({ mode }) {
  const isRegister = mode === "register";
  const navigate = useNavigate();
  const location = useLocation();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const { setUser } = useAuth();

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const response = await apiFetch(`/api/auth/${isRegister ? "register" : "login"}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(new FormData(event.currentTarget))),
      });
      const data = await response.json().catch(() => ({ error: "The server returned an invalid response." }));
      if (!response.ok) {
        if (data.details && typeof data.details === "object") {
          const fieldMessages = Object.entries(data.details)
            .flatMap(([field, messages]) => (Array.isArray(messages) ? messages.map((message) => `${field}: ${message}`) : []));
          if (fieldMessages.length) throw new Error(fieldMessages.join(" "));
        }
        throw new Error(data.error || (isRegister ? "Unable to create your account." : "Unable to sign in."));
      }
      setUser(data.user);
      const routes = { STUDENT: "/student", CREATOR: "/creator", ADMIN: "/admin" };
      const returnTo = location.state?.from;
      const destination = returnTo?.pathname
        ? `${returnTo.pathname}${returnTo.search || ""}${returnTo.hash || ""}`
        : routes[data.user.role] || "/student";
      navigate(destination);
    } catch (error) {
      if (error instanceof TypeError) {
        setMessage("The server is unreachable. Check that the QuickQuiz backend is running and try again.");
      } else {
        setMessage(error.message || "Something went wrong. Please try again.");
      }
      setBusy(false);
    }
  }

  return (
    <section className="auth-layout" aria-labelledby="auth-title">
      <div className="auth-copy">
        <p className="eyebrow"><span className="eyebrow-dot" /> YOUR QUIZ DESK</p>
        <h1 id="auth-title">{isRegister ? "Make room for" : "Good to have"}<br /><span>{isRegister ? "curiosity." : "you back."}</span></h1>
        <p className="intro-copy">{isRegister ? "Create a student account to save results and join live quiz rooms." : "Sign in to pick up where your curiosity left off."}</p>
      </div>
      <form className="auth-form" onSubmit={submit}>
        {isRegister && <label>Your name<input autoComplete="name" name="name" minLength={2} maxLength={80} required /></label>}
        <label>Email address<input autoComplete="email" name="email" type="email" maxLength={254} required /></label>
        <label>Password<span className="auth-password-control"><input autoComplete={isRegister ? "new-password" : "current-password"} name="password" type={showPassword ? "text" : "password"} minLength={isRegister ? 10 : 1} maxLength={128} required /><button type="button" className="password-visibility" aria-label={`${showPassword ? "Hide" : "Show"} password`} aria-pressed={showPassword} onClick={() => setShowPassword((visible) => !visible)}><PasswordEye visible={showPassword} /></button></span></label>
        {message && <p className="form-message" role="alert">{message}</p>}
        <button className="button button-primary" type="submit" disabled={busy}>{busy ? "Please wait..." : isRegister ? "Create student account" : "Sign in"}<span aria-hidden="true">↗</span></button>
        <p className="auth-switch">{isRegister ? "Already have an account? " : "New to QuickQuiz? "}<Link to={isRegister ? "/auth/login" : "/auth/register"}>{isRegister ? "Sign in" : "Create an account"}</Link></p>
      </form>
    </section>
  );
}

function PasswordEye({ visible }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M2.5 12s3.2-6 9.5-6 9.5 6 9.5 6-3.2 6-9.5 6-9.5-6-9.5-6Z" /><circle cx="12" cy="12" r="2.5" />{visible && <path d="m4 4 16 16" />}</svg>;
}