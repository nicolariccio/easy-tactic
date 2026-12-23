// Generates the texts with the Anthropic API, block by block. Reviewed blocks
// are never overwritten unless --force is given.
//   npm run data:explain -- [--only <part of block id>] [--force] [--dry-run]
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { SYSTEM, generateBlock, promptFor, type Complete } from "./lib/explain";
import { ROOT } from "./lib/raw";
import { applyTexts, blocksOf, loadProject, saveTexts, writeApp, type TextBlock } from "./lib/texts";

try {
  process.loadEnvFile(`${ROOT}.env`);
} catch {
  // Without .env the variables must come from the environment.
}

const args = process.argv.slice(2);
const only = args.includes("--only") ? (args[args.indexOf("--only") + 1] ?? "") : "";
const force = args.includes("--force");

const { analysis, texts, context } = await loadProject();
const stored = new Map(texts.blocks.map((b) => [b.id, b]));
const todo = blocksOf(analysis).filter((ref) => ref.id.includes(only) && (force || !stored.get(ref.id)?.reviewed));

if (args.includes("--dry-run")) {
  if (todo[0]) console.log(`${SYSTEM}\n\n---\n\n${promptFor(analysis, todo[0])}\n\n---`);
  console.log(`${todo.length} blocks to generate. Nothing was sent.`);
  process.exit(0);
}

const model = process.env.ANTHROPIC_MODEL;
if (!model) throw new Error("Set ANTHROPIC_MODEL in .env (see .env.example)");
const client = new Anthropic();
// Server-side fallback on a refusal, for the models that accept "default".
const fallback = /^claude-(opus-5|sonnet-5-[56]|fable-5-[12])/.test(model)
  ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }
  : {};

const complete: Complete = async (system, prompt, schema) => {
  const response = await client.beta.messages.parse({
    model,
    max_tokens: 16000,
    system,
    messages: [{ role: "user", content: prompt }],
    output_config: { format: betaZodOutputFormat(schema) },
    ...fallback,
  });
  if (response.stop_reason !== "end_turn" || !response.parsed_output) {
    throw new Error(`No usable answer: ${response.stop_reason}`);
  }
  return response.parsed_output;
};

let failed = 0;
for (const ref of todo) {
  const result = await generateBlock(analysis, ref, context, complete);
  if ("errors" in result) {
    failed++;
    console.log(`REJECTED ${ref.id}\n  ${result.errors.join("\n  ")}`);
    continue;
  }
  const block: TextBlock = { id: ref.id, source: "ai", model, reviewed: false, statements: result.statements };
  stored.set(ref.id, block);
  // Saved after every block, so an interrupted run loses nothing.
  texts.blocks = [...stored.values()];
  await saveTexts(texts);
  console.log(`ok ${ref.id}`);
}
await writeApp(applyTexts(analysis, texts, false), "public");
console.log(`${todo.length - failed} blocks written, ${failed} rejected. Next: npm run data:review`);
if (failed) process.exitCode = 1;
