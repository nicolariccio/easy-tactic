// Checks the facts of the real match against the original files in data/raw/.
import { beforeAll, describe, expect, it } from "vitest";
import type { MatchFacts } from "../src/schema/model";
import { computeFacts } from "../scripts/lib/facts";
import { loadRawMatch } from "../scripts/lib/raw";

let raw: Awaited<ReturnType<typeof loadRawMatch>>;
let data: MatchFacts;

beforeAll(async () => {
  raw = await loadRawMatch();
  data = computeFacts(raw.match, raw.events, raw.lineups);
});

const of = (type: string) => data.facts.filter((f) => f.type === type);

describe("Argentina-France, 2022 final", () => {
  it("has the scorers and minutes of the source data", () => {
    expect(of("goal").map((f) => [f.values.clock, f.values.player, f.values.scoreHome, f.values.scoreAway])).toEqual([
      ["23'", "Lionel Messi", 1, 0],
      ["36'", "Ángel Di María", 2, 0],
      ["80'", "Kylian Mbappé", 2, 1],
      ["81'", "Kylian Mbappé", 2, 2],
      ["108'", "Lionel Messi", 3, 2],
      ["118'", "Kylian Mbappé", 3, 3],
    ]);
  });

  it("ends the shoot-out 4-2 without touching the score", () => {
    const last = of("shootout-kick").at(-1)!;
    expect([last.values.shootoutHome, last.values.shootoutAway]).toEqual([4, 2]);
    expect([raw.match.home_score, raw.match.away_score]).toEqual([3, 3]);
  });

  it("has the starting formations", () => {
    expect(of("starting-lineup").map((f) => [f.values.formation, f.playerIds.length])).toEqual([
      ["4-3-3", 11],
      ["4-2-3-1", 11],
    ]);
  });

  // lineups.json records substitutions independently from the events file.
  it("has the same substitutions as the lineups file", () => {
    const fromLineups = raw.lineups
      .flatMap((t) => t.lineup)
      .filter((p) => p.positions.some((s) => s.start_reason.startsWith("Substitution - On")))
      .map((p) => p.player_id)
      .sort();
    expect(of("substitution").map((f) => f.playerIds[1]!).sort()).toEqual(fromLineups);
  });

  it("has the same cards as the lineups file", () => {
    const fromLineups = raw.lineups
      .flatMap((t) => t.lineup)
      .flatMap((p) => (p.cards ?? []).map((c) => `${p.player_id} ${c.card_type}`))
      .sort();
    expect(of("card").map((f) => `${f.playerIds[0]} ${f.values.card}`).sort()).toEqual(fromLineups);
  });

  it("uses coordinates where every team attacks towards x = 120", () => {
    for (const e of raw.events) {
      if (e.shot) expect(e.location![0]).toBeGreaterThan(60);
    }
  });

  it("maps small y to the left side (Argentina's left back)", () => {
    const starting = raw.events.find((e) => e.tactics && e.team.id === data.homeTeam.id)!;
    const leftBack = starting.tactics!.lineup.find((p) => p.position.name === "Left Back")!.player.id;
    const ys = raw.events.filter((e) => e.player?.id === leftBack && e.location).map((e) => e.location![1]!);
    expect(ys.reduce((a, b) => a + b, 0) / ys.length).toBeLessThan(80 / 3);
  });

  it("links every fact and every 360 frame to existing events", () => {
    const ids = new Set(raw.events.map((e) => e.id));
    expect(data.facts.every((f) => f.sourceEventIds.every((id) => ids.has(id)))).toBe(true);
    expect(new Set(data.facts.map((f) => f.id)).size).toBe(data.facts.length);
    expect(raw.threeSixty!.filter((f) => !ids.has(f.event_uuid))).toHaveLength(0);
  });
});
