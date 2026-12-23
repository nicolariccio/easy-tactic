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
