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

export const Level = z.enum(["fan", "coach"]);
export const Section = z.enum(["formation", "possession", "defence", "zones", "weakness"]);

export const Statement = z.strictObject({
  text: z.string().min(1),
  kind: z.enum(["fact", "interpretation"]),
  factIds: z.array(z.string()).min(1),
  /** Part of the game plan the sentence belongs to. */
  section: Section.optional(),
});

const ByLevel = z.strictObject({ fan: z.array(Statement), coach: z.array(Statement) });

export const TeamAnalysis = z.strictObject({
  teamId: z.number(),
  startingFormation: z.string(),
  gamePlan: ByLevel,
});

export const KeyMoment = z.strictObject({
  id: z.string(),
  kind: z.enum(["goal", "changes", "shootout"]),
  period: z.number(),
  minute: z.number(),
  clock: z.string(),
  teamId: z.number().optional(),
  title: z.string(),
  score: z.strictObject({ home: z.number(), away: z.number() }),
  /** Key: teamId of the point of view. */
  explanations: z.record(z.string(), ByLevel),
  /** Empty when there is no action to animate. */
  frames: z.array(Frame),
});

export const MatchAnalysis = z.strictObject({
  matchId: z.number(),
  competition: z.string(),
  date: z.string(),
  homeTeam: Team,
  awayTeam: Team,
  players: z.array(z.strictObject({ id: z.number(), name: z.string(), number: z.number() })),
  teams: z.array(TeamAnalysis).length(2),
  moments: z.array(KeyMoment).min(1).max(8),
  facts: z.array(Fact),
  reviewed: z.boolean(),
});

export const MatchIndex = z.array(
  MatchAnalysis.pick({ matchId: true, competition: true, date: true, homeTeam: true, awayTeam: true }),
);

export type Frame = z.infer<typeof Frame>;
export type Level = z.infer<typeof Level>;
export type Section = z.infer<typeof Section>;
export type Statement = z.infer<typeof Statement>;
export type TeamAnalysis = z.infer<typeof TeamAnalysis>;
export type KeyMoment = z.infer<typeof KeyMoment>;
export type MatchAnalysis = z.infer<typeof MatchAnalysis>;
export type MatchIndex = z.infer<typeof MatchIndex>;
