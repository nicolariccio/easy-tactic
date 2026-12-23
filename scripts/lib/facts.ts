// Pure functions: StatsBomb events -> facts. No numbers are estimated here.
import { channel, distanceToGoal, third, type Channel, type Third } from "../../src/pitch/coordinates";
import type { Fact, MatchFacts } from "../../src/schema/model";
import type { Event, Lineups, Match } from "../../src/schema/raw";

export const SHOOTOUT = 5;
const REGULAR_END: Record<number, number> = { 1: 45, 2: 90, 3: 105, 4: 120 };

/** Minute as shown on screen: elapsed 22 -> 23', added time -> 45+2'. */
export function clock(period: number, minute: number): string {
  const end = REGULAR_END[period];
  if (end === undefined) return "rigori";
  return minute >= end ? `${end}+${minute - end + 1}'` : `${minute + 1}'`;
}

/** Progressive pass: completed, open play, ends at least 25% closer to goal. */
export function isProgressivePass(e: Event): boolean {
  const pass = e.pass;
  if (!pass || !e.location || pass.outcome) return false;
  if (["Corner", "Free Kick", "Goal Kick", "Kick Off", "Throw-in"].includes(pass.type?.name ?? ""))
    return false;
  return distanceToGoal(pass.end_location) <= 0.75 * distanceToGoal(e.location);
}

/** Ball regained: successful ball recovery or won interception. */
export function isRecovery(e: Event): boolean {
  if (e.type.name === "Ball Recovery") return !e.ball_recovery?.recovery_failure;
  if (e.type.name === "Interception")
    return ["Won", "Success", "Success In Play", "Success Out"].includes(
      e.interception?.outcome.name ?? "",
    );
  return false;
}

export function computeFacts(match: Match, events: Event[], lineups: Lineups): MatchFacts {
  const home = { id: match.home_team.home_team_id, name: match.home_team.home_team_name };
  const away = { id: match.away_team.away_team_id, name: match.away_team.away_team_name };
  const opponent = (teamId: number) => (teamId === home.id ? away.id : home.id);

  const names = new Map(
    lineups.flatMap((t) =>
      t.lineup.map((p) => [p.player_id, p.player_nickname ?? p.player_name] as const),
    ),
  );
  const nameOf = (id: number) => {
    const name = names.get(id);
    if (!name) throw new Error(`Player ${id} is not in the lineups`);
    return name;
  };

  const sorted = [...events].sort((a, b) => a.index - b.index);
  const facts: Fact[] = [];
  const counters = new Map<string, number>();
  const add = (type: string, e: Event, teamId: number, playerIds: number[], values: Fact["values"]) => {
    const n = (counters.get(type) ?? 0) + 1;
    counters.set(type, n);
    facts.push({
      id: `${type}-${n}`,
      type,
      period: e.period,
      minute: e.minute,
      teamId,
      playerIds,
      values: { clock: clock(e.period, e.minute), ...values },
      sourceEventIds: [e.id],
    });
  };

  const score = { [home.id]: 0, [away.id]: 0 };
  const shootout = { [home.id]: 0, [away.id]: 0 };

  for (const e of sorted) {
    const teamId = e.team.id;
    const playerId = e.player?.id;
    const player: Fact["values"] = playerId === undefined ? {} : { player: nameOf(playerId) };
    const ids = playerId === undefined ? [] : [playerId];

    if (e.tactics) {
      const formation = String(e.tactics.formation).split("").join("-");
      const type = e.type.name === "Starting XI" ? "starting-lineup" : "tactical-shift";
      const lineup = e.tactics.lineup;
      const values: Fact["values"] = { formation };
      for (const p of lineup) values[`player_${p.jersey_number}`] = `${nameOf(p.player.id)} (${p.position.name})`;
      add(type, e, teamId, lineup.map((p) => p.player.id), values);
    }

    if (e.substitution) {
      if (playerId === undefined) throw new Error(`Substitution without player: ${e.id}`);
      add("substitution", e, teamId, [playerId, e.substitution.replacement.id], {
        playerOut: nameOf(playerId),
        playerIn: nameOf(e.substitution.replacement.id),
        reason: e.substitution.outcome.name,
      });
    }

    const card = e.foul_committed?.card ?? e.bad_behaviour?.card;
    if (card) add("card", e, teamId, ids, { ...player, card: card.name });

    if (e.shot) {
      const scored = e.shot.outcome.name === "Goal";
      const details = { ...player, shotType: e.shot.type.name, xg: round(e.shot.statsbomb_xg) };
      if (e.period === SHOOTOUT) {
        if (scored) shootout[teamId]!++;
        add("shootout-kick", e, teamId, ids, {
          ...details,
          outcome: e.shot.outcome.name,
          shootoutHome: shootout[home.id]!,
          shootoutAway: shootout[away.id]!,
        });
      } else {
        add("shot", e, teamId, ids, { ...details, outcome: e.shot.outcome.name });
        if (scored) {
          score[teamId]!++;
          add("goal", e, teamId, ids, {
            ...details,
            ownGoal: false,
            scoreHome: score[home.id]!,
            scoreAway: score[away.id]!,
          });
        }
      }
    }

    // "Own Goal For" belongs to the team that receives the goal.
    if (e.type.name === "Own Goal For" && e.period !== SHOOTOUT) {
      score[teamId]!++;
      add("goal", e, teamId, ids, {
        ...player,
        ownGoal: true,
        scoreHome: score[home.id]!,
        scoreAway: score[away.id]!,
      });
    }
  }

  if (score[home.id] !== match.home_score || score[away.id] !== match.away_score) {
    throw new Error(
      `Goals in events (${score[home.id]}-${score[away.id]}) differ from match score ` +
        `(${match.home_score}-${match.away_score})`,
    );
  }

  // Aggregates per period and for the whole match, shoot-out excluded.
  const played = sorted.filter((e) => e.period !== SHOOTOUT);
  const periods = [...new Set(played.map((e) => e.period))].sort();
  for (const teamId of [home.id, away.id]) {
    for (const period of [...periods, 0]) {
      const inPeriod = played.filter((e) => period === 0 || e.period === period);
      const own = inPeriod.filter((e) => e.team.id === teamId);
      const minute = Math.max(...inPeriod.map((e) => e.minute));
      const aggregate = (type: string, source: Event[], values: Fact["values"]) =>
        facts.push({
          id: `${type}-${teamId}-p${period}`,
          type,
          period,
          minute,
          teamId,
          playerIds: [],
          values,
          sourceEventIds: source.map((e) => e.id),
        });

      const shots = own.filter((e) => e.shot);
      aggregate("shot-summary", shots, {
        shots: shots.length,
        goals: shots.filter((e) => e.shot!.outcome.name === "Goal").length,
        xg: round(shots.reduce((sum, e) => sum + e.shot!.statsbomb_xg, 0)),
        opponentTeamId: opponent(teamId),
      });

      const recoveries = own.filter((e) => e.location && isRecovery(e));
      const byThird: Record<Third, number> = { defensive: 0, middle: 0, attacking: 0 };
      for (const e of recoveries) byThird[third(e.location![0]!)]++;
      aggregate("recovery-zones", recoveries, { total: recoveries.length, ...byThird });

      const progressive = own.filter(isProgressivePass);
      const byChannel: Record<Channel, number> = { left: 0, centre: 0, right: 0 };
      for (const e of progressive) byChannel[channel(e.pass!.end_location[1]!)]++;
      aggregate("progressive-passes", progressive, { total: progressive.length, ...byChannel });
    }
  }

  return {
    matchId: match.match_id,
    competition: `${match.competition.competition_name} ${match.season.season_name}`,
    date: match.match_date,
    homeTeam: home,
    awayTeam: away,
    facts,
  };
}

function round(n: number): number {
  return Math.round(n * 100) / 100;
}
