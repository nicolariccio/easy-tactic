// Writes dist/sw.js: every built file is cached on the first visit, so the app
// then opens offline. Runs after publish, when dist/ is complete.
import { createHash } from "node:crypto";
import { readFile, readdir, writeFile } from "node:fs/promises";
import { join, relative, sep } from "node:path";

export async function writeServiceWorker(dist: string) {
  const entries = await readdir(dist, { recursive: true, withFileTypes: true });
  const files = entries
    .filter((e) => e.isFile())
    .map((e) => relative(dist, join(e.parentPath, e.name)).split(sep).join("/"))
    .filter((f) => f !== "sw.js")
    .sort();
  const hash = createHash("sha256");
  for (const file of files) hash.update(file).update(await readFile(join(dist, file)));
  const cache = `lavagna-${hash.digest("hex").slice(0, 12)}`;

  await writeFile(
    join(dist, "sw.js"),
    `const CACHE = ${JSON.stringify(cache)};
const FILES = ${JSON.stringify(["./", ...files])};

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("lavagna-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  event.respondWith(
    caches
      .open(CACHE)
      .then((c) => c.match(event.request, { ignoreSearch: true, ignoreVary: true }))
      .then((hit) => hit ?? fetch(event.request)),
  );
});
`,
  );
}
