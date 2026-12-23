// Validates data/raw/, writes the facts to data/facts/<matchId>.json and the
// files used by the app to public/matches/.
import { mkdir, writeFile } from "node:fs/promises";
import { MatchAnalysis, MatchFacts, MatchIndex } from "../src/schema/model";
import { buildAnalysis } from "./lib/analysis";
import { computeFacts } from "./lib/facts";
import { ROOT, loadRawMatch, parse } from "./lib/raw";

const { match, events, lineups, threeSixty } = await loadRawMatch();
const facts = parse(MatchFacts, computeFacts(match, events, lineups), "facts");
await mkdir(`${ROOT}data/facts`, { recursive: true });
await writeFile(`${ROOT}data/facts/${facts.matchId}.json`, JSON.stringify(facts, null, 2));

const analysis = parse(MatchAnalysis, buildAnalysis(facts, events, lineups, threeSixty), "analysis");
await mkdir(`${ROOT}public/matches`, { recursive: true });
await writeFile(`${ROOT}public/matches/${analysis.matchId}.json`, JSON.stringify(analysis));
const { matchId, competition, date, homeTeam, awayTeam } = analysis;
const index = parse(MatchIndex, [{ matchId, competition, date, homeTeam, awayTeam }], "index");
await writeFile(`${ROOT}public/matches/index.json`, JSON.stringify(index));

console.log(`${homeTeam.name} ${match.home_score}-${match.away_score} ${awayTeam.name}`);
console.log(`${facts.facts.length} facts, ${threeSixty?.length ?? 0} 360 frames`);
for (const m of analysis.moments) {
  console.log(`  ${m.clock} ${m.title} (${m.score.home}-${m.score.away}), ${m.frames.length} frames`);
}
