// Last step of the build: dist/ only gets the reviewed texts.
import { ROOT } from "./lib/raw";
import { writeServiceWorker } from "./lib/sw";
import { applyTexts, blocksOf, checkTexts, loadProject, writeApp } from "./lib/texts";

const { analysis, texts, context } = await loadProject();
const problems = checkTexts(texts, context, true);
if (problems.length) {
  throw new Error(`Reviewed texts rejected by the validator: ${problems.map((p) => p.id).join(", ")}`);
}
await writeApp(applyTexts(analysis, texts, true), "dist");
await writeServiceWorker(`${ROOT}dist`);
const reviewed = texts.blocks.filter((b) => b.reviewed).length;
console.log(`Published ${reviewed} of ${blocksOf(analysis).length} text blocks (only reviewed ones).`);
