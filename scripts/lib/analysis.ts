// Proposes the key moments and writes PROVISIONAL sentences from the facts, by
// template. No interpretation is produced here: that is phase 4, with review.
import { teamName } from "../../src/names";
import type { Fact, KeyMoment, MatchAnalysis, MatchFacts, Section, Statement, TeamAnalysis } from "../../src/schema/model";
import type { Event, Lineups, ThreeSixty } from "../../src/schema/raw";
import { sequenceBuilder } from "./frames";

const MAX_MOMENTS = 8;

const SHOT_TYPES: Record<string, string> = {
  "Open Play": "su azione",
  Penalty: "su rigore",
  "Free Kick": "su punizione",
  Corner: "da calcio d'angolo",
};
const KICK_OUTCOMES: Record<string, string> = {
  Goal: "segnato",
  Saved: "parato",
  "Saved To Post": "parato sul palo",
  "Off T": "fuori",
  Post: "palo",
  Wayward: "fuori",
};

const decimal = (n: unknown) => String(n).replace(".", ",");
const say = (text: string, facts: Fact[], section?: Section): Statement => ({
  text,
  kind: "fact",
  factIds: facts.map((f) => f.id),
  section,
});
const times = (n: number) => (n === 1 ? "1 volta" : `${n} volte`);
const goalsText = (n: number) => (n === 1 ? "1 gol" : `${n} gol`);

export function gamePlan(data: MatchFacts, teamId: number): TeamAnalysis {
  const own = (type: string) => data.facts.filter((f) => f.type === type && f.teamId === teamId);
  const total = (type: string, team = teamId) => {
    const fact = data.facts.find((f) => f.id === `${type}-${team}-p0`);
    if (!fact) throw new Error(`Missing fact ${type} for team ${team}`);
    return fact;
  };
  const start = own("starting-lineup")[0]!;
  const shifts = own("tactical-shift");
  const formations = [start, ...shifts].map((f) => String(f.values.formation));
  const changed = formations.filter((f, i) => i > 0 && f !== formations[i - 1]);

  const shots = total("shot-summary");
  const progressive = total("progressive-passes");
  const recoveries = total("recovery-zones");
  const opponentId = Number(shots.values.opponentTeamId);
  const conceded = total("shot-summary", opponentId);

  const n = (fact: Fact, key: string) => Number(fact.values[key]);
  const channels = [
    ["a sinistra", n(progressive, "left")],
    ["al centro", n(progressive, "centre")],
    ["a destra", n(progressive, "right")],
  ] as const;
  const max = Math.max(...channels.map(([, v]) => v));
  const top = channels.filter(([, v]) => v === max).map(([name]) => name).join(" e ");

  const shape = [
    say(`Parte con il ${formations[0]}.`, [start], "formation"),
    changed.length
      ? say(`Durante la partita passa al ${changed.join(", poi al ")}.`, shifts, "formation")
      : say("Non cambia modulo.", [start, ...shifts], "formation"),
  ];
  const fan = [
    ...shape,
    say(`Ha tirato ${times(n(shots, "shots"))} e segnato ${goalsText(n(shots, "goals"))}.`, [shots], "possession"),
    say(`Ha recuperato la palla ${times(n(recoveries, "total"))}, di cui ${n(recoveries, "attacking")} nel terzo di campo avversario.`, [recoveries], "defence"),
    say(`Quando avanza con un passaggio, lo fa più spesso ${top}.`, [progressive], "zones"),
    say(`Ha concesso ${n(conceded, "shots")} tiri e subito ${goalsText(n(conceded, "goals"))}.`, [conceded], "weakness"),
  ];
  const coach = [
    ...shape,
    say(`${n(shots, "shots")} tiri, ${goalsText(n(shots, "goals"))}, xG ${decimal(shots.values.xg)} (rigori finali esclusi).`, [shots], "possession"),
    say(`${n(progressive, "total")} passaggi progressivi completati su azione.`, [progressive], "possession"),
    say(`${n(recoveries, "total")} recuperi: ${n(recoveries, "defensive")} nel terzo difensivo, ${n(recoveries, "middle")} in quello centrale, ${n(recoveries, "attacking")} in quello offensivo.`, [recoveries], "defence"),
    say(`Arrivo dei passaggi progressivi: ${n(progressive, "left")} a sinistra, ${n(progressive, "centre")} al centro, ${n(progressive, "right")} a destra.`, [progressive], "zones"),
    say(`Concessi ${n(conceded, "shots")} tiri, ${goalsText(n(conceded, "goals"))}, xG ${decimal(conceded.values.xg)}.`, [conceded], "weakness"),
  ];
  return { teamId, startingFormation: formations[0]!, gamePlan: { fan, coach } };
}

type Draft = Omit<KeyMoment, "explanations"> & {
  explain: (povTeamId: number) => KeyMoment["explanations"][string];
};

/** Goals and the shoot-out first; substitutions fill the remaining places. */
export function proposeMoments(
  data: MatchFacts,
  framesOf: (goalEventId: string) => KeyMoment["frames"],
): KeyMoment[] {
  const { homeTeam, awayTeam, facts } = data;
  const name = (teamId: number) => teamName(teamId === homeTeam.id ? homeTeam.name : awayTeam.name);
  const goals = facts.filter((f) => f.type === "goal");
  const scoreAt = (period: number, minute: number) => {
    const last = goals.filter((g) => g.period < period || (g.period === period && g.minute <= minute)).at(-1);
    return { home: Number(last?.values.scoreHome ?? 0), away: Number(last?.values.scoreAway ?? 0) };
  };

  const goalDrafts: Draft[] = goals.map((g) => {
    const scorer = g.values.player ? String(g.values.player) : "autore non disponibile";
    const how = g.values.ownGoal ? "autogol" : (SHOT_TYPES[String(g.values.shotType)] ?? "");
    const score = { home: Number(g.values.scoreHome), away: Number(g.values.scoreAway) };
    return {
      id: g.id,
      kind: "goal",
      period: g.period,
      minute: g.minute,
      clock: String(g.values.clock),
      teamId: g.teamId,
      title: g.values.shotType === "Penalty" ? `Rigore: gol di ${scorer}` : `Gol di ${scorer}`,
      score,
      frames: g.values.ownGoal ? [] : framesOf(g.sourceEventIds[0]!),
      explain: (pov) => {
        const ours = pov === g.teamId;
        const fan = `${ours ? `${name(pov)} segna` : `${name(pov)} subisce gol`}: ${scorer}, ${how}. Il punteggio è ${score.home}-${score.away}.`;
        const xg = g.values.xg === undefined ? "" : ` Il tiro valeva ${decimal(g.values.xg)} xG.`;
        const coach = `${ours ? "Gol fatto" : "Gol subito"} al ${g.values.clock} ${how}, ${score.home}-${score.away}.${xg}`;
        return { fan: [say(fan, [g])], coach: [say(coach, [g])] };
      },
    };
  });

  const shootout = facts.filter((f) => f.type === "shootout-kick");
  const last = shootout.at(-1);
  const shootoutDrafts: Draft[] = [];
  if (last) {
    const home = Number(last.values.shootoutHome);
    const away = Number(last.values.shootoutAway);
    const winner = home > away ? homeTeam.id : awayTeam.id;
    shootoutDrafts.push({
      id: "shootout",
      kind: "shootout",
      period: last.period,
      minute: last.minute,
      clock: "rigori",
      title: `Rigori finali: ${home}-${away}`,
      score: scoreAt(4, Number.MAX_SAFE_INTEGER),
      frames: [],
      explain: (pov) => {
        const result = say(`${name(pov)} ${pov === winner ? "vince" : "perde"} ai rigori: ${home}-${away}.`, [last]);
        const kicks = shootout.map((k) =>
          say(`${name(k.teamId)}, ${k.values.player}: ${KICK_OUTCOMES[String(k.values.outcome)] ?? k.values.outcome}.`, [k]),
        );
        return { fan: [result], coach: [result, ...kicks] };
      },
    });
  }

  // Substitutions of one team at most one minute apart are a single change.
  const groups: Fact[][] = [];
  for (const sub of facts.filter((f) => f.type === "substitution")) {
    const group = groups.find(
      ([first]) => first!.teamId === sub.teamId && first!.period === sub.period && sub.minute - first!.minute <= 1,
    );
    if (group) group.push(sub);
    else groups.push([sub]);
  }
  const places = Math.max(0, MAX_MOMENTS - goalDrafts.length - shootoutDrafts.length);
  const changeDrafts: Draft[] = [...groups]
    .sort((a, b) => b.length - a.length) // stable: earlier first among equals
    .slice(0, places)
    .map((group) => {
      const [first] = group as [Fact];
      const list = group.map((s) => `fuori ${s.values.playerOut}, dentro ${s.values.playerIn}`);
      return {
        id: first.id,
        kind: "changes",
        period: first.period,
        minute: first.minute,
        clock: String(first.values.clock),
        teamId: first.teamId,
        title: `${group.length > 1 ? `${group.length} cambi` : "Cambio"} ${name(first.teamId)}`,
        score: scoreAt(first.period, first.minute),
        frames: [],
        explain: (pov) => {
          const who = pov === first.teamId ? `${name(pov)} cambia` : `L'avversario (${name(first.teamId)}) cambia`;
          return {
            fan: [say(`${who}: ${list.join("; ")}.`, group)],
            coach: group.map((s) => say(`${s.values.clock}: fuori ${s.values.playerOut}, dentro ${s.values.playerIn}.`, [s])),
          };
        },
      };
    });

  return [...goalDrafts, ...changeDrafts, ...shootoutDrafts]
    .sort((a, b) => a.period - b.period || a.minute - b.minute)
    .slice(0, MAX_MOMENTS)
    .map(({ explain, ...moment }) => ({
      ...moment,
      explanations: {
        [homeTeam.id]: explain(homeTeam.id),
        [awayTeam.id]: explain(awayTeam.id),
      },
    }));
}

export function buildAnalysis(
  data: MatchFacts,
  events: Event[],
  lineups: Lineups,
  threeSixty: ThreeSixty | null,
): MatchAnalysis {
  const players = lineups.flatMap((t) =>
    t.lineup.map((p) => ({ id: p.player_id, name: p.player_nickname ?? p.player_name, number: p.jersey_number })),
  );
  return {
    ...data,
    players,
    teams: [data.homeTeam, data.awayTeam].map((t) => gamePlan(data, t.id)),
    moments: proposeMoments(data, sequenceBuilder(data, events, threeSixty)),
    reviewed: false,
  };
}
