// Zod schemas for the StatsBomb Open Data files. Only the fields we read are
// declared; unknown fields are kept (loose objects).
import { z } from "zod";

const Ref = z.looseObject({ id: z.number(), name: z.string() });
const Point = z.array(z.number()).min(2);

export const Competitions = z.array(
  z.looseObject({
    competition_id: z.number(),
    season_id: z.number(),
    competition_name: z.string(),
    season_name: z.string(),
    competition_gender: z.string(),
  }),
);

export const Match = z.looseObject({
  match_id: z.number(),
  match_date: z.string(),
  competition: z.looseObject({ competition_name: z.string() }),
  season: z.looseObject({ season_name: z.string() }),
  competition_stage: Ref,
  home_team: z.looseObject({ home_team_id: z.number(), home_team_name: z.string() }),
  away_team: z.looseObject({ away_team_id: z.number(), away_team_name: z.string() }),
  home_score: z.number(),
  away_score: z.number(),
  match_status_360: z.string().nullish(),
});
export const Matches = z.array(Match);

export const Event = z.looseObject({
  id: z.string(),
  index: z.number(),
  period: z.number().int().min(1).max(5),
  minute: z.number().int().nonnegative(),
  second: z.number().int().nonnegative(),
  timestamp: z.string(),
  type: Ref,
  team: Ref,
  possession: z.number().optional(),
  duration: z.number().optional(),
  player: Ref.optional(),
  location: Point.optional(),
  tactics: z
    .looseObject({
      formation: z.number(),
      lineup: z.array(z.looseObject({ player: Ref, position: Ref, jersey_number: z.number() })),
    })
    .optional(),
  substitution: z.looseObject({ replacement: Ref, outcome: Ref }).optional(),
  shot: z
    .looseObject({
      statsbomb_xg: z.number(),
      outcome: Ref,
      type: Ref,
      end_location: Point.optional(),
      freeze_frame: z
        .array(z.looseObject({ location: Point, player: Ref, position: Ref, teammate: z.boolean() }))
        .optional(),
    })
    .optional(),
  pass: z
    .looseObject({ end_location: Point, outcome: Ref.optional(), type: Ref.optional() })
    .optional(),
  interception: z.looseObject({ outcome: Ref }).optional(),
  ball_recovery: z.looseObject({ recovery_failure: z.boolean().optional() }).optional(),
  foul_committed: z.looseObject({ card: Ref.optional() }).optional(),
  bad_behaviour: z.looseObject({ card: Ref.optional() }).optional(),
});
export const Events = z.array(Event).min(1);

export const Lineups = z
  .array(
    z.looseObject({
      team_id: z.number(),
      team_name: z.string(),
      lineup: z.array(
        z.looseObject({
          player_id: z.number(),
          player_name: z.string(),
          player_nickname: z.string().nullable(),
          jersey_number: z.number(),
          cards: z.array(z.looseObject({ card_type: z.string() })).optional(),
          positions: z.array(z.looseObject({ start_reason: z.string() })),
        }),
      ),
    }),
  )
  .length(2);

export const ThreeSixty = z.array(
  z.looseObject({
    event_uuid: z.string(),
    visible_area: z.array(z.number()),
    freeze_frame: z.array(
      z.looseObject({
        teammate: z.boolean(),
        actor: z.boolean(),
        keeper: z.boolean(),
        location: Point,
      }),
    ),
  }),
);

export type Match = z.infer<typeof Match>;
export type Event = z.infer<typeof Event>;
export type Lineups = z.infer<typeof Lineups>;
export type ThreeSixty = z.infer<typeof ThreeSixty>;
