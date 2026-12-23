// Checks the stored texts and the templates against the facts.
import { blocksOf, checkTexts, loadProject } from "./lib/texts";
import { validateBlock } from "./lib/validate";

const { analysis, texts, context } = await loadProject();
const stored = new Set(texts.blocks.map((b) => b.id));
const problems = [
  ...checkTexts(texts, context),
  ...blocksOf(analysis)
    .filter((ref) => !stored.has(ref.id))
    .map((ref) => ({ id: ref.id, errors: validateBlock(ref.statements, context) }))
    .filter((r) => r.errors.length > 0),
];
for (const p of problems) console.log(`${p.id}\n  ${p.errors.join("\n  ")}`);
const total = blocksOf(analysis).length;
const reviewed = texts.blocks.filter((b) => b.reviewed).length;
console.log(`${total} blocks, ${reviewed} reviewed, ${problems.length} rejected`);
if (problems.length) process.exitCode = 1;
