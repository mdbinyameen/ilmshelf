import React from "react";
import { noteProblem } from "./problem-log.js";

export function Recovery({ home, reset }) {
  const [failed, setFailed] = React.useState(false);
  async function startFresh() {
    if (!window.confirm("Start with empty data? Bookmarks, prayer history and settings will no longer show. You can restore them from a backup in Profiles.")) return;
    try {
      await reset();
      location.reload();
    } catch {
      setFailed(true);
    }
  }
  return (
    <main className="library appRecovery" role="alert">
      <h1>{reset ? "IlmShelf couldn’t read its saved data" : "IlmShelf couldn’t open this screen"}</h1>
      <p>{reset
        ? "The data on this device is damaged. Try reloading first. If that doesn’t help, start fresh and restore a backup."
        : "Your saved readings and prayer history stay on this device."}</p>
      <div className="profileActions">
        {home && <button onClick={home}>Return to Today</button>}
        <button onClick={() => location.reload()}>Reload IlmShelf</button>
        {reset && <button onClick={startFresh}>Start fresh</button>}
      </div>
      {failed && <p>Could not start fresh. Check that this device has free space, then try again.</p>}
    </main>
  );
}

export default class AppRecovery extends React.Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    noteProblem("Screen", error);
  }

  render() {
    return this.state.failed ? <Recovery home={this.props.home} /> : this.props.children;
  }
}
