import { useEffect, useState } from "react";
import { Pitch } from "../pitch/Pitch";
import { nextKeyTime, sample } from "../pitch/animate";
import type { Board, GoalSequence } from "../schema/model";

const ACTIONS: Record<string, string> = {
  Pass: "Passaggio",
  Carry: "Conduzione",
  "Ball Receipt*": "Ricezione",
  Shot: "Tiro",
  "Ball Recovery": "Recupero palla",
  Interception: "Intercetto",
  Clearance: "Rinvio",
  Miscontrol: "Controllo sbagliato",
  Dribble: "Dribbling",
  Dispossessed: "Palla persa",
  Duel: "Contrasto",
  Block: "Respinta",
  "50/50": "Palla contesa",
  Goal: "Gol",
};

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Play, pause and step over one sequence. Remounted when the sequence changes. */
export function Player({ board, goal }: { board: Board; goal: GoalSequence }) {
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const { frames } = goal;
  const end = frames.at(-1)!.timeMs;

  useEffect(() => {
    if (!playing) return;
    // With reduced motion, play shows one recorded instant after another.
    if (reducedMotion()) {
      const timer = setInterval(() => setTime((t) => nextKeyTime(frames, t)), 1200);
      return () => clearInterval(timer);
    }
    let last: number | undefined;
    let id = requestAnimationFrame(function tick(now) {
      const elapsed = last === undefined ? 0 : now - last;
      last = now;
      setTime((t) => Math.min(t + elapsed, end));
      id = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(id);
  }, [playing, frames, end]);

  useEffect(() => {
    if (time >= end) setPlaying(false);
  }, [time, end]);

  const frame = sample(frames, time);
  const step = frames.filter((f) => f.timeMs <= time).length;
  const player = board.players.find((p) => p.id === frame.action.playerId)?.name;
  const caption = [ACTIONS[frame.action.type] ?? frame.action.type, player].filter(Boolean).join(" · ");

  return (
    <>
      <Pitch frame={frame} board={board} label={`Campo. ${caption}`} />
      <p className="caption" aria-live={playing ? "off" : "polite"}>
        <span className="tag">Dato</span> {caption}
        {!frame.visibleArea && <small> Nessun dato 360 in questo istante.</small>}
      </p>
      <div className="controls">
        <button
          type="button"
          onClick={() => {
            if (!playing && time >= end) setTime(0);
            setPlaying(!playing);
          }}
        >
          {playing ? "Pausa" : "Play"}
        </button>
        <button
          type="button"
          onClick={() => {
            setPlaying(false);
            setTime(time >= end ? 0 : nextKeyTime(frames, time));
          }}
        >
          {time >= end ? "Da capo" : "Passo avanti"}
        </button>
        <span className="step">
          {step}/{frames.length}
        </span>
      </div>
    </>
  );
}
