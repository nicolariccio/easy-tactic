import { beforeAll, describe, expect, it } from "vitest";
import type { MatchAnalysis, Statement } from "../src/schema/model";
import { factsFor, generateBlock, promptFor, type Complete } from "../scripts/lib/explain";
import { applyTexts, blocksOf, loadProject, type Texts } from "../scripts/lib/texts";
import { validateBlock, validateStatement, type Context } from "../scripts/lib/validate";

let match: MatchAnalysis;
let context: Context;
let goal: string; // Di María, 36'

beforeAll(async () => {
  ({ analysis: match, context } = await loadProject());
  goal = match.facts.find((f) => f.type === "goal" && f.values.clock === "36'")!.id;
});

const check = (text: string, factIds = [goal], kind: Statement["kind"] = "fact") =>
  validateStatement({ text, kind, factIds }, context);

describe("validator", () => {
  it("accepts a true sentence", () => {
    expect(check("Al 36' Ángel Di María segna il 2-0.")).toEqual([]);
  });

  it.each([
    ["a false minute", "Al 37' Ángel Di María segna il 2-0.", /minuto/],
    ["a false minute in words", "Al minuto 37 segna Di María.", /minuto/],
    ["a false ordinal minute", "Il gol arriva al 37° minuto.", /minuto/],
    ["a false score", "Di María segna il 3-0.", /punteggio/],
    ["a reversed score", "Di María segna lo 0-2.", /punteggio/],
    ["a player not in the facts", "Segna Lionel Messi.", /giocatore/],
    ["an unknown name", "Il cambio lo chiede Scaloni.", /sconosciuto/],
    ["a number not in the facts", "È il tiro numero uno di 14.", /numero/],
    ["a number spelled out", "Arrivano tre passaggi.", /lettere/],
    ["a false formation", "Gioca con il 4-4-2.", /modulo/],
    ["an intention stated as fact", "L'Argentina vuole attaccare a sinistra.", /interpretazione/],
  ])("blocks %s", (_, text, reason) => {
    expect(check(text).join()).toMatch(reason);
  });

  it("blocks missing and unknown fact ids", () => {
    expect(check("Gol.", [])).toContain("nessun fatto citato");
    expect(check("Gol.", ["goal-99"]).join()).toMatch(/inesistente/);
  });

  it("accepts an intention marked as interpretation", () => {
    expect(check("L'Argentina vuole attaccare a sinistra.", [goal], "interpretation")).toEqual([]);
  });

  it("accepts every template sentence", () => {
    expect(blocksOf(match).flatMap((b) => validateBlock(b.statements, context))).toEqual([]);
  });
});

describe("generation", () => {
  const ref = () => blocksOf(match).find((b) => b.id.startsWith(`moment:${goal}:`))!;

  it("sends only the facts of the block, without event ids", () => {
    const prompt = promptFor(match, ref());
    expect(factsFor(match, ref()).map((f) => f.id)).toEqual([goal]);
    expect(prompt).not.toContain("sourceEventIds");
  });

  it("retries once with the objections, then rejects", async () => {
    const prompts: string[] = [];
    const wrong: Complete = async (_, prompt) => {
      prompts.push(prompt);
      return { statements: [{ text: "Gol al 37'.", kind: "fact", factIds: [goal] }] };
    };
    const result = await generateBlock(match, ref(), context, wrong);
    expect(result).toHaveProperty("errors");
    expect(prompts).toHaveLength(2);
    expect(prompts[1]).toContain("minuto non presente");
  });

  it("drops 'dato non disponibile' and keeps the valid sentences", async () => {
    const answer: Complete = async () => ({
      statements: [
        { text: "Gol al 36'.", kind: "fact", factIds: [goal] },
        { text: "Dato non disponibile.", kind: "fact", factIds: [goal] },
      ],
    });
    expect(await generateBlock(match, ref(), context, answer)).toEqual({
      statements: [{ text: "Gol al 36'.", kind: "fact", factIds: [goal] }],
    });
  });
});

describe("publishing", () => {
  it("keeps only reviewed blocks and every sentence has its facts", () => {
    const [first, second] = blocksOf(match);
    const sentence = (text: string) => [{ text, kind: "fact" as const, factIds: [goal] }];
    const texts: Texts = {
      matchId: match.matchId,
      blocks: [
        { id: first!.id, source: "ai", reviewed: true, statements: sentence("Approvato.") },
        { id: second!.id, source: "ai", reviewed: false, statements: sentence("Bozza.") },
      ],
    };
    const published = blocksOf(applyTexts(match, texts, true)).flatMap((b) => b.statements);
    expect(published.map((s) => s.text)).toEqual(["Approvato."]);
    const preview = applyTexts(match, texts, false);
    expect(preview.reviewed).toBe(false);
    expect(blocksOf(preview)[1]!.statements[0]!.text).toBe("Bozza.");
    expect(blocksOf(preview)[2]!.statements.length).toBeGreaterThan(0);
  });
});
