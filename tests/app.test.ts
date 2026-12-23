import { beforeAll, describe, expect, it } from "vitest";
import { href, parseRoute, type Route } from "../src/router";
import type { MatchAnalysis, Statement } from "../src/schema/model";
import { buildAnalysis } from "../scripts/lib/analysis";
import { computeFacts } from "../scripts/lib/facts";
import { loadRawMatch } from "../scripts/lib/raw";

describe("routes", () => {
  it("round-trips every screen", () => {
    const routes: Route[] = [
      { screen: "matches" },
      { screen: "teams", matchId: 1 },
      { screen: "plan", matchId: 1, teamId: 2 },
      { screen: "timeline", matchId: 1, teamId: 2 },
      { screen: "moment", matchId: 1, teamId: 2, momentId: "goal-1" },
    ];
    for (const route of routes) expect(parseRoute(href(route))).toEqual(route);
    expect(parseRoute("#/m/abc")).toEqual({ screen: "matches" });
  });
});

describe("analysis of the 2022 final", () => {
  let match: MatchAnalysis;
  beforeAll(async () => {
    const raw = await loadRawMatch();
    const facts = computeFacts(raw.match, raw.events, raw.lineups);
    match = buildAnalysis(facts, raw.events, raw.lineups, raw.threeSixty);
  });

  const statements = (): Statement[] => [
    ...match.teams.flatMap((t) => [...t.gamePlan.fan, ...t.gamePlan.coach]),
    ...match.moments.flatMap((m) => Object.values(m.explanations).flatMap((e) => [...e.fan, ...e.coach])),
  ];

  it("proposes 8 moments in order, with the score at that time", () => {
    expect(match.moments.map((m) => `${m.clock} ${m.score.home}-${m.score.away} ${m.kind}`)).toEqual([
      "23' 1-0 goal", "36' 2-0 goal", "41' 2-0 changes", "80' 2-1 goal",
      "81' 2-2 goal", "108' 3-2 goal", "118' 3-3 goal", "rigori 3-3 shootout",
    ]);
  });

  it("explains every moment from both sides", () => {
    for (const m of match.moments) {
      expect(Object.keys(m.explanations).sort()).toEqual([match.homeTeam.id, match.awayTeam.id].map(String).sort());
    }
  });

  it("links every sentence to existing facts and claims no interpretation", () => {
    const ids = new Set(match.facts.map((f) => f.id));
    for (const s of statements()) {
      expect(s.factIds.length).toBeGreaterThan(0);
      expect(s.factIds.every((id) => ids.has(id))).toBe(true);
      expect(s.kind).toBe("fact");
    }
    expect(match.reviewed).toBe(false);
  });
});
