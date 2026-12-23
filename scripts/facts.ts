// Validates data/raw/ and writes data/facts/<matchId>.json.
import { mkdir, writeFile } from "node:fs/promises";
import { MatchFacts } from "../src/schema/model";
import { computeFacts } from "./lib/facts";
import { ROOT, loadRawMatch, parse } from "./lib/raw";

const { match, events, lineups, threeSixty } = await loadRawMatch();
const result = parse(MatchFacts, computeFacts(match, events, lineups), "facts");

await mkdir(`${ROOT}data/facts`, { recursive: true });
await writeFile(`${ROOT}data/facts/${result.matchId}.json`, JSON.stringify(result, null, 2));

const { homeTeam, awayTeam } = result;
console.log(`${homeTeam.name} ${match.home_score}-${match.away_score} ${awayTeam.name}`);
for (const f of result.facts) {
  if (!["goal", "substitution"].includes(f.type)) continue;
  const team = f.teamId === homeTeam.id ? homeTeam.name : awayTeam.name;
  const what = f.type === "goal" ? f.values.player : `${f.values.playerOut} -> ${f.values.playerIn}`;
  console.log(`  ${f.values.clock} ${f.type} ${team}: ${what}`);
}
console.log(`${result.facts.length} facts, ${threeSixty?.length ?? 0} 360 frames`);
