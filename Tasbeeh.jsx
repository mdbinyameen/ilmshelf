import React, { useEffect, useState } from "react";
import { RotateCcw } from "lucide-react";

const rounds = [33, 34, 99, 100];
const count = (value) => Number.isSafeInteger(value) && value >= 0 ? value : 0;

/** The whole area counts, so a pinch anywhere, a controller button or the space bar adds one. */
export default function Tasbeeh({ saved, save }) {
  const [round, setRound] = useState(rounds.includes(saved?.round) ? saved.round : 33);
  const [total, setTotal] = useState(count(saved?.total));
  useEffect(() => { if (total !== saved?.total || round !== saved?.round) save({ total, round }); }, [total, round]);
  const now = total && total % round === 0 ? round : total % round;
  const done = Math.floor(total / round);
  return (
    <main className="tasbeeh">
      <button className="tasbeehCount" style={{ "--part": now / round }} data-full={now === round || undefined}
        aria-label={`${now} of ${round}. Add one`} onClick={() => setTotal(total + 1)}>
        <b aria-hidden="true">{now}</b>
        <span aria-hidden="true">of {round}</span>
        <small aria-hidden="true">{total ? `${done} ${done === 1 ? "round" : "rounds"} complete` : "Pinch anywhere here to count"}</small>
      </button>
      <div className="tasbeehTools">
        <div role="group" aria-label="Round size">
          {rounds.map((size) => <button key={size} aria-pressed={round === size} onClick={() => { setRound(size); setTotal(0); }}>{size}</button>)}
        </div>
        <button disabled={!total} onClick={() => setTotal(0)}><RotateCcw size={20} /> Start again</button>
      </div>
    </main>
  );
}
