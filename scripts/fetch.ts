// Downloads the target match from StatsBomb Open Data into data/raw/.
import { mkdir, writeFile } from "node:fs/promises";
import { Competitions, Events, Lineups, Matches, ThreeSixty } from "../src/schema/raw";
import { RAW_DIR, TARGET, parse } from "./lib/raw";

const BASE = "https://raw.githubusercontent.com/statsbomb/open-data/master/data";

async function get(path: string): Promise<unknown> {
  const response = await fetch(`${BASE}/${path}`);
  if (!response.ok) throw new Error(`${response.status} while downloading ${path}`);
  return response.json();
}

async function save(name: string, data: unknown) {
  await writeFile(`${RAW_DIR}/${name}`, JSON.stringify(data));
  console.log(`  data/raw/${name}`);
}

function only<T>(items: T[], what: string): T {
  if (items.length !== 1) throw new Error(`Expected one ${what}, found ${items.length}`);
  return items[0]!;
}

await mkdir(RAW_DIR, { recursive: true });

const season = only(
  parse(Competitions, await get("competitions.json"), "competitions.json").filter(
    (c) =>
      c.competition_name === TARGET.competition &&
      c.season_name === TARGET.season &&
      c.competition_gender === TARGET.gender,
  ),
  "competition season",
);

const matches = parse(
  Matches,
  await get(`matches/${season.competition_id}/${season.season_id}.json`),
  "matches",
);
const match = only(
  matches.filter((m) => {
    const names = [m.home_team.home_team_name, m.away_team.away_team_name];
    return m.competition_stage.name === TARGET.stage && TARGET.teams.every((t) => names.includes(t));
  }),
  "match",
);
console.log(`Match ${match.match_id}, 360: ${match.match_status_360 ?? "not available"}`);

await save("match.json", match);
const id = match.match_id;
await save("events.json", parse(Events, await get(`events/${id}.json`), "events"));
await save("lineups.json", parse(Lineups, await get(`lineups/${id}.json`), "lineups"));
if (match.match_status_360 === "available") {
  await save("three-sixty.json", parse(ThreeSixty, await get(`three-sixty/${id}.json`), "360"));
}
