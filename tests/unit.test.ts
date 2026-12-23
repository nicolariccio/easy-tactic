// Synthetic inputs: nothing here is real match data.
import { describe, expect, it } from "vitest";
import { channel, third, toMatchView } from "../src/pitch/coordinates";
import { Fact } from "../src/schema/model";
import type { Event, Lineups, Match } from "../src/schema/raw";
import { clock, computeFacts, isProgressivePass } from "../scripts/lib/facts";

const match = {
  match_id: 1,
  match_date: "2000-01-01",
  competition: { competition_name: "Test" },
  season: { season_name: "2000" },
  competition_stage: { id: 1, name: "Final" },
  home_team: { home_team_id: 1, home_team_name: "Home" },
  away_team: { away_team_id: 2, away_team_name: "Away" },
  home_score: 1,
  away_score: 0,
} as Match;
const lineups = [
  { team_id: 1, team_name: "Home", lineup: [{ player_id: 10, player_name: "A", player_nickname: null }] },
  { team_id: 2, team_name: "Away", lineup: [{ player_id: 20, player_name: "B", player_nickname: null }] },
] as unknown as Lineups;

const event = (index: number, extra: object) =>
  ({
    id: `e${index}`,
    index,
    period: 1,
    minute: 10,
    second: 0,
    type: { id: 1, name: "Shot" },
    team: { id: 1, name: "Home" },
    player: { id: 10, name: "A" },
    ...extra,
  }) as unknown as Event;
const goalShot = { statsbomb_xg: 0.5, outcome: { id: 97, name: "Goal" }, type: { id: 87, name: "Open Play" } };

describe("coordinates", () => {
  it("mirrors only the away team", () => {
    expect(toMatchView([100, 10], true)).toEqual({ x: 100, y: 10 });
    expect(toMatchView([100, 10], false)).toEqual({ x: 20, y: 70 });
  });
  it("splits the pitch into thirds and channels", () => {
    expect([third(39.9), third(40), third(80)]).toEqual(["defensive", "middle", "attacking"]);
    expect([channel(0), channel(40), channel(80)]).toEqual(["left", "centre", "right"]);
  });
});

describe("clock", () => {
  it("shows the running minute and added time", () => {
    expect([clock(1, 22), clock(1, 45), clock(2, 45), clock(2, 97), clock(4, 117), clock(5, 120)]).toEqual(
      ["23'", "45+1'", "46'", "90+8'", "118'", "rigori"],
    );
  });
});

describe("computeFacts", () => {
  it("keeps shoot-out kicks out of the score and the totals", () => {
    const result = computeFacts(match, [event(1, { shot: goalShot }), event(2, { period: 5, shot: goalShot })], lineups);
    expect(result.facts.filter((f) => f.type === "goal")).toHaveLength(1);
    expect(result.facts.find((f) => f.type === "shootout-kick")?.values.shootoutHome).toBe(1);
    expect(result.facts.find((f) => f.id === "shot-summary-1-p0")?.values.shots).toBe(1);
    for (const fact of result.facts) Fact.parse(fact);
  });
  it("counts an own goal for the team that receives it", () => {
    const own = event(1, { type: { id: 25, name: "Own Goal For" }, player: undefined });
    const goal = computeFacts(match, [own], lineups).facts.find((f) => f.type === "goal");
    expect(goal?.values).toMatchObject({ ownGoal: true, scoreHome: 1, scoreAway: 0 });
  });
  it("stops when the events disagree with the final score", () => {
    expect(() => computeFacts(match, [], lineups)).toThrow(/differ from match score/);
  });
  it("recognises progressive passes", () => {
    const pass = (end: number[], extra = {}) => event(1, { location: [40, 40], pass: { end_location: end, ...extra } });
    expect(isProgressivePass(pass([80, 40]))).toBe(true);
    expect(isProgressivePass(pass([50, 40]))).toBe(false);
    expect(isProgressivePass(pass([80, 40], { outcome: { id: 9, name: "Incomplete" } }))).toBe(false);
  });
});
