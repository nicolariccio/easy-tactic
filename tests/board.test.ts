import { beforeAll, describe, expect, it } from "vitest";
import { nextKeyTime, sample } from "../src/pitch/animate";
import { toMatchView, toScreen } from "../src/pitch/coordinates";
import { MatchAnalysis, type Frame } from "../src/schema/model";
import { buildAnalysis } from "../scripts/lib/analysis";
import { computeFacts } from "../scripts/lib/facts";
import { matchesEvent } from "../scripts/lib/frames";
import { loadRawMatch } from "../scripts/lib/raw";

// Synthetic frames, not match data.
const frames: Frame[] = [
  {
    timeMs: 0,
    ball: { x: 0, y: 0 },
    action: { type: "Pass" },
    players: [
      { playerId: 1, teamId: 1, x: 10, y: 10, estimated: false },
      { teamId: 2, x: 50, y: 50, estimated: false },
    ],
  },
  {
    timeMs: 1000,
    ball: { x: 10, y: 20 },
    action: { type: "Carry" },
    players: [{ playerId: 1, teamId: 1, x: 20, y: 10, estimated: false }],
  },
];

describe("sample", () => {
  it("returns recorded data on key frames", () => {
    expect(sample(frames, 0)).toBe(frames[0]);
    expect(sample(frames, 1000)).toBe(frames[1]);
  });
  it("marks everything between key frames as estimated", () => {
    const middle = sample(frames, 500);
    expect(middle.ball).toEqual({ x: 5, y: 10 });
    expect(middle.players).toEqual([
      { playerId: 1, teamId: 1, x: 15, y: 10, estimated: true },
      { teamId: 2, x: 50, y: 50, estimated: true },
    ]);
  });
  it("steps to the next key frame and stops at the last", () => {
    expect([nextKeyTime(frames, 0), nextKeyTime(frames, 1000)]).toEqual([1000, 1000]);
  });
});

describe("screen view", () => {
  it("shows the home team attacking up and the away team down", () => {
    const goalmouth = [120, 40];
    expect(toScreen(toMatchView(goalmouth, true))).toEqual({ x: 40, y: 0 });
    expect(toScreen(toMatchView(goalmouth, false))).toEqual({ x: 40, y: 120 });
  });
});

describe("goal animations of the 2022 final", () => {
  let raw: Awaited<ReturnType<typeof loadRawMatch>>;
  let match: MatchAnalysis;
  const goals = () =>
    match.moments.filter((m) => m.kind === "goal").map((m) => ({ ...m, teamId: m.teamId! }));
  beforeAll(async () => {
    raw = await loadRawMatch();
    const facts = computeFacts(raw.match, raw.events, raw.lineups);
    match = MatchAnalysis.parse(buildAnalysis(facts, raw.events, raw.lineups, raw.threeSixty));
  });

  it("animates all six goals, penalties as a single kick", () => {
    expect(goals().map((g) => [g.clock, g.frames.length === 2])).toEqual([
      ["23'", true], ["36'", false], ["80'", true], ["81'", false], ["108'", false], ["118'", true],
    ]);
  });

  it("ends in the right goal for both directions of attack", () => {
    for (const goal of goals()) {
      const ball = goal.frames.at(-1)!.ball;
      expect(ball.x).toBe(goal.teamId === match.homeTeam.id ? 120 : 0);
      expect(ball.y).toBeGreaterThan(36);
      expect(ball.y).toBeLessThan(44);
      // The goalkeeper drawn in the last frame is next to that goal.
      const keeper = goal.frames.at(-1)!.players.find((p) => p.keeper && p.teamId !== goal.teamId)!;
      expect(Math.abs(keeper.x - ball.x)).toBeLessThan(20);
    }
  });

  it("stores only recorded positions, in increasing time", () => {
    for (const goal of goals()) {
      expect(goal.frames.flatMap((f) => f.players).every((p) => !p.estimated)).toBe(true);
      goal.frames.slice(1).forEach((f, i) => expect(f.timeMs).toBeGreaterThan(goal.frames[i]!.timeMs));
    }
  });

  it("never draws a team with more than 11 players", () => {
    for (const frame of goals().flatMap((g) => g.frames)) {
      for (const team of [match.homeTeam.id, match.awayTeam.id]) {
        expect(frame.players.filter((p) => p.teamId === team).length).toBeLessThanOrEqual(11);
      }
    }
  });

  it("rejects 360 frames whose actor is somewhere else", () => {
    const events = new Map(raw.events.map((e) => [e.id, e]));
    const wrong = raw.threeSixty!.filter((s) => !matchesEvent(s, events.get(s.event_uuid)!));
    expect(wrong.length).toBeGreaterThan(0);
    expect(wrong.length / raw.threeSixty!.length).toBeLessThan(0.2);
  });
});
