// A person approves the texts, block by block: npm run data:review -- [--only x]
import { createInterface } from "node:readline/promises";
import { applyTexts, blocksOf, loadProject, saveTexts, writeApp, type TextBlock } from "./lib/texts";
import { validateBlock } from "./lib/validate";

const args = process.argv.slice(2);
const only = args.includes("--only") ? (args[args.indexOf("--only") + 1] ?? "") : "";

const { analysis, texts, context } = await loadProject();
const stored = new Map(texts.blocks.map((b) => [b.id, b]));
const todo = blocksOf(analysis).filter((ref) => ref.id.includes(only) && !stored.get(ref.id)?.reviewed);
const facts = new Map(analysis.facts.map((f) => [f.id, f]));
const input = createInterface({ input: process.stdin, output: process.stdout });

let approved = 0;
for (const [i, ref] of todo.entries()) {
  const draft: TextBlock = stored.get(ref.id) ?? {
    id: ref.id,
    source: "template",
    reviewed: false,
    statements: ref.statements,
  };
  console.log(`\n[${i + 1}/${todo.length}] ${ref.id} (${draft.source})`);
  for (const s of draft.statements) {
    console.log(`  ${s.kind === "fact" ? "Dato" : "Interpretazione"}: ${s.text}`);
    for (const id of s.factIds) {
      const { period: _, ...values } = { period: 0, ...facts.get(id)?.values };
      console.log(`      ${id} ${JSON.stringify(values)}`);
    }
  }
  const errors = validateBlock(draft.statements, context);
  for (const e of errors) console.log(`  BLOCKED ${e}`);
  const answer = await input.question(errors.length ? "[s]kip, [q]uit: " : "[a]pprove, [s]kip, [q]uit: ");
  if (answer === "q") break;
  if (answer !== "a" || errors.length) continue;
  stored.set(ref.id, { ...draft, reviewed: true });
  texts.blocks = [...stored.values()];
  await saveTexts(texts);
  approved++;
}
input.close();
await writeApp(applyTexts(analysis, texts, false), "public");
console.log(`${approved} blocks approved.`);
