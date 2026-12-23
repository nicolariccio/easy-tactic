// The texts of a match are split in blocks, each generated and approved as one.
// data/texts/<matchId>.json keeps the generated and the approved blocks.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { z } from "zod";
import { Level, MatchAnalysis, MatchIndex, Statement } from "../../src/schema/model";
import type { Lineups } from "../../src/schema/raw";
import { buildAnalysis } from "./analysis";
import { computeFacts } from "./facts";
import { ROOT, loadRawMatch, parse } from "./raw";
import { validateBlock, type Context } from "./validate";

export const TextBlock = z.strictObject({
  id: z.string(),
  source: z.enum(["ai", "template"]),
  model: z.string().optional(),
  reviewed: z.boolean(),
  statements: z.array(Statement),
});
export const Texts = z.strictObject({ matchId: z.number(), blocks: z.array(TextBlock) });
export type TextBlock = z.infer<typeof TextBlock>;
export type Texts = z.infer<typeof Texts>;

export interface BlockRef {
  id: string;
  level: Level;
  teamId: number;
  momentId?: string;
  statements: Statement[];
}

/** Every block of a match, pointing at the statements inside `match`. */
export function blocksOf(match: MatchAnalysis): BlockRef[] {
  const levels = Level.options;
  return [
    ...match.teams.flatMap((t) =>
      levels.map((level) => ({ id: `plan:${t.teamId}:${level}`, level, teamId: t.teamId, statements: t.gamePlan[level] })),
    ),
    ...match.moments.flatMap((m) =>
      Object.entries(m.explanations).flatMap(([teamId, byLevel]) =>
        levels.map((level) => ({
          id: `moment:${m.id}:${teamId}:${level}`,
          level,
          teamId: Number(teamId),
          momentId: m.id,
          statements: byLevel[level],
        })),
      ),
    ),
  ];
}

export function contextOf(match: MatchAnalysis, lineups: Lineups): Context {
  return {
    facts: match.facts,
    players: lineups.flatMap((t) =>
      t.lineup.map((p) => ({ id: p.player_id, names: [p.player_name, p.player_nickname ?? ""] })),
    ),
    properNouns: [match.homeTeam.name, match.awayTeam.name, match.competition],
  };
}

/**
 * Puts the stored texts into the analysis. Preview: any stored block replaces
 * the template. Published: only reviewed blocks are kept, the rest stays empty.
 */
export function applyTexts(match: MatchAnalysis, texts: Texts, published: boolean): MatchAnalysis {
  const result = structuredClone(match);
  const stored = new Map(texts.blocks.map((b) => [b.id, b]));
  let allReviewed = true;
  for (const ref of blocksOf(result)) {
    const block = stored.get(ref.id);
    if (!block?.reviewed) allReviewed = false;
    const use = block && (block.reviewed || !published) ? block.statements : published ? [] : ref.statements;
    ref.statements.splice(0, ref.statements.length, ...use);
  }
  // In the published version everything on screen has been reviewed.
  result.reviewed = published || allReviewed;
  return result;
}

const textsPath = (matchId: number) => `${ROOT}data/texts/${matchId}.json`;

export async function loadTexts(matchId: number): Promise<Texts> {
  let json: string;
  try {
    json = await readFile(textsPath(matchId), "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return { matchId, blocks: [] };
    throw error;
  }
  return parse(Texts, JSON.parse(json), "texts");
}

export async function saveTexts(texts: Texts) {
  await mkdir(`${ROOT}data/texts`, { recursive: true });
  await writeFile(textsPath(texts.matchId), `${JSON.stringify(texts, null, 2)}\n`);
}

/** Template analysis of the target match, its stored texts and the validator context. */
export async function loadProject() {
  const { match, events, lineups, threeSixty } = await loadRawMatch();
  const facts = computeFacts(match, events, lineups);
  const analysis = parse(MatchAnalysis, buildAnalysis(facts, events, lineups, threeSixty), "analysis");
  return { analysis, texts: await loadTexts(analysis.matchId), context: contextOf(analysis, lineups) };
}

export async function writeApp(analysis: MatchAnalysis, folder: "public" | "dist") {
  const dir = `${ROOT}${folder}/matches`;
  await mkdir(dir, { recursive: true });
  await writeFile(`${dir}/${analysis.matchId}.json`, JSON.stringify(parse(MatchAnalysis, analysis, "analysis")));
  const { matchId, competition, date, homeTeam, awayTeam } = analysis;
  const index = parse(MatchIndex, [{ matchId, competition, date, homeTeam, awayTeam }], "index");
  await writeFile(`${dir}/index.json`, JSON.stringify(index));
}

/** Validation errors of the stored blocks, by block id. */
export function checkTexts(texts: Texts, context: Context, onlyReviewed = false) {
  return texts.blocks
    .filter((b) => b.reviewed || !onlyReviewed)
    .map((b) => ({ id: b.id, errors: validateBlock(b.statements, context) }))
    .filter((r) => r.errors.length > 0);
}
