import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { Events, Lineups, Match, ThreeSixty } from "../../src/schema/raw";

export const ROOT = fileURLToPath(new URL("../..", import.meta.url));
export const RAW_DIR = `${ROOT}data/raw`;

/** The match of the first version, described by names: IDs are looked up. */
export const TARGET = {
  competition: "FIFA World Cup",
  season: "2022",
  gender: "male",
  stage: "Final",
  teams: ["Argentina", "France"],
};

export function parse<T extends z.ZodType>(schema: T, data: unknown, label: string): z.infer<T> {
  const result = schema.safeParse(data);
  if (!result.success) {
    throw new Error(`Invalid ${label}:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}

async function load<T extends z.ZodType>(schema: T, name: string): Promise<z.infer<T>> {
  let text: string;
  try {
    text = await readFile(`${RAW_DIR}/${name}`, "utf8");
  } catch {
    throw new Error(`Missing data/raw/${name}. Run: npm run data:fetch`);
  }
  return parse(schema, JSON.parse(text), name);
}

export async function loadRawMatch() {
  const match = await load(Match, "match.json");
  const [events, lineups] = await Promise.all([
    load(Events, "events.json"),
    load(Lineups, "lineups.json"),
  ]);
  const threeSixty =
    match.match_status_360 === "available" ? await load(ThreeSixty, "three-sixty.json") : null;
  return { match, events, lineups, threeSixty };
}
