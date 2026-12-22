import React from "react";

export function Recovery({ home }) {
  return (
    <main className="library appRecovery" role="alert">
      <h1>IlmShelf couldn’t open this screen</h1>
      <p>Your saved readings and prayer history stay on this device.</p>
      <div className="profileActions">
        {home && <button onClick={home}>Return to Today</button>}
        <button onClick={() => location.reload()}>Reload IlmShelf</button>
      </div>
    </main>
  );
}

export default class AppRecovery extends React.Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? <Recovery home={this.props.home} /> : this.props.children;
  }
}
