import type { Frame } from "../schema/model";

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * State of the board at a given time. On a key frame it is the recorded data.
 * Between two key frames nothing is recorded, so every player is marked as
 * estimated: moved on a straight line if identified in both frames, otherwise
 * left in the last known position.
 */
export function sample(frames: Frame[], timeMs: number): Frame {
  let i = 0;
  while (i + 1 < frames.length && frames[i + 1]!.timeMs <= timeMs) i++;
  const from = frames[i]!;
  const to = frames[i + 1];
  if (!to || timeMs <= from.timeMs) return from;

  const t = (timeMs - from.timeMs) / (to.timeMs - from.timeMs);
  return {
    timeMs,
    ball: { x: lerp(from.ball.x, to.ball.x, t), y: lerp(from.ball.y, to.ball.y, t) },
    action: from.action,
    visibleArea: from.visibleArea,
    players: from.players.map((p) => {
      const next = p.playerId === undefined ? undefined : to.players.find((q) => q.playerId === p.playerId);
      return next
        ? { ...p, x: lerp(p.x, next.x, t), y: lerp(p.y, next.y, t), estimated: true }
        : { ...p, estimated: true };
    }),
  };
}

export function nextKeyTime(frames: Frame[], timeMs: number): number {
  return (frames.find((f) => f.timeMs > timeMs) ?? frames.at(-1)!).timeMs;
}
