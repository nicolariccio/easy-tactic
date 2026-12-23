import { z } from "zod";

export const Fact = z.strictObject({
  id: z.string().min(1),
  type: z.string().min(1),
  /** 1-4 play, 5 shoot-out, 0 = aggregate over the whole match (shoot-out excluded). */
  period: z.number().int().min(0).max(5),
  /** Elapsed minute as in the source data (values.clock holds the displayed one). */
  minute: z.number().int().nonnegative(),
  teamId: z.number(),
  playerIds: z.array(z.number()),
  values: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])),
  sourceEventIds: z.array(z.string()),
});

const Team = z.strictObject({ id: z.number(), name: z.string() });

export const MatchFacts = z.strictObject({
  matchId: z.number(),
  competition: z.string(),
  date: z.string(),
  homeTeam: Team,
  awayTeam: Team,
  facts: z.array(Fact),
});

export type Fact = z.infer<typeof Fact>;
export type MatchFacts = z.infer<typeof MatchFacts>;

const Position = z.strictObject({ x: z.number(), y: z.number() });

/** One instant. All coordinates are in the match view (see pitch/coordinates.ts). */
export const Frame = z.strictObject({
  timeMs: z.number().nonnegative(),
  ball: Position,
  players: z.array(
    z.strictObject({
      /** Absent when the source does not identify the player. */
      playerId: z.number().optional(),
      teamId: z.number(),
      x: z.number(),
      y: z.number(),
      estimated: z.boolean(),
      keeper: z.boolean().optional(),
    }),
  ),
  action: z.strictObject({ type: z.string(), playerId: z.number().optional() }),
  /** Part of the pitch covered by the camera; absent when there is no 360 data. */
  visibleArea: z.array(Position).optional(),
});

export const GoalSequence = z.strictObject({
  factId: z.string(),
  clock: z.string(),
  teamId: z.number(),
  scorerId: z.number(),
  score: z.strictObject({ home: z.number(), away: z.number() }),
  frames: z.array(Frame).min(2),
});

export const Board = z.strictObject({
  matchId: z.number(),
  competition: z.string(),
  date: z.string(),
  homeTeam: Team,
  awayTeam: Team,
  players: z.array(z.strictObject({ id: z.number(), name: z.string(), number: z.number() })),
  goals: z.array(GoalSequence),
});

export const MatchIndex = z.array(
  Board.pick({ matchId: true, competition: true, date: true, homeTeam: true, awayTeam: true }),
);

export type Frame = z.infer<typeof Frame>;
export type GoalSequence = z.infer<typeof GoalSequence>;
export type Board = z.infer<typeof Board>;
