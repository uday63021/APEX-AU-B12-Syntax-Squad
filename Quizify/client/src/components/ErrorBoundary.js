import React from "react";

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error("QuickQuiz render error", error, info);
  }

  render() {
    if (!this.state.error) return this.props.children;

    return (
      <main className="platform-shell error-boundary" role="alert">
        <section className="dashboard-panel">
          <p className="eyebrow">QUICKQUIZ NOTICE</p>
          <h1>Something interrupted this page.</h1>
          <p className="intro-copy">Your account and saved data are intact. Reload to continue.</p>
          <button className="button button-primary" type="button" onClick={() => window.location.reload()}>Reload QuickQuiz</button>
        </section>
      </main>
    );
  }
}
