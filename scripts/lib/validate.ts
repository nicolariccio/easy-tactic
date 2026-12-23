// Blocks texts that cite missing facts, or state minutes, players, numbers or
// formations that are not in the facts they cite. It checks what is written,
// not what it means: a person still has to review every text.
import { teamName } from "../../src/names";
import type { Fact, Statement } from "../../src/schema/model";

export interface Context {
  facts: Fact[];
  /** Every known spelling of each player's name. */
  players: { id: number; names: string[] }[];
  /** Team and competition names as they appear in the data. */
  properNouns: string[];
}

const plain = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
const words = (s: string) => plain(s).match(/\p{L}+/gu) ?? [];

const PARTICLES = new Set(["de", "di", "da", "del", "la", "le", "van", "von", "dos"]);
const COMMON = ["argentina", "francia", "mondiali", "mondiale", "var", "xg"];
const NUMBER_WORD =
  /^(due|tre|quattro|cinque|sette|otto|nove|dieci|undici|dodici|tredici|quattordici|quindici|sedici|diciassette|diciotto|diciannove|(venti|trent|quarant|cinquant|sessant|settant|ottant|novant)\p{L}*|cento\p{L}*)$/u;
const INTENTION =
  /\b(vuole|vogliono|voleva|volevano|cerca di|cercano di|prova a|provano a|decide|decidono|decisione|intenzione|strategia|punta a|puntano a|allenatore|per (evitare|bloccare|aprire|sorprendere))\b/;

/** Returns the reasons to reject the statement; empty when it passes. */
export function validateStatement(statement: Statement, context: Context): string[] {
  const errors: string[] = [];
  const byId = new Map(context.facts.map((f) => [f.id, f]));
  const cited: Fact[] = [];
  if (statement.factIds.length === 0) errors.push("nessun fatto citato");
  for (const id of statement.factIds) {
    const fact = byId.get(id);
    if (fact) cited.push(fact);
    else errors.push(`fatto inesistente: ${id}`);
  }

  let text = statement.text;
  if (statement.kind === "fact" && INTENTION.test(plain(text))) {
    errors.push("un'intenzione va marcata come interpretazione");
  }

  // Each check removes what it has verified, so numbers are not counted twice.
  const check = (pattern: RegExp, test: (m: RegExpExecArray) => boolean, label: string) => {
    text = text.replace(pattern, (...args) => {
      const m = args.slice(0, -2) as unknown as RegExpExecArray;
      if (!test(m)) errors.push(`${label}: ${m[0].trim()}`);
      return " ";
    });
  };
  const values = cited.flatMap((f) => Object.entries(f.values));
  const clocks = new Set(cited.map((f) => f.values.clock).filter(Boolean));
  const clockOk = (m: RegExpExecArray) => clocks.has(m[2] ? `${m[1]}+${m[2]}'` : `${m[1]}'`);

  check(/(\d+)(?:\+(\d+))?\s*['’′]/g, clockOk, "minuto non presente nei fatti citati");
  check(/minuto\s+(\d+)(?:\+(\d+))?/gi, clockOk, "minuto non presente nei fatti citati");
  check(/(\d+)()\s*[°º](?:\s*minuto)?/g, clockOk, "minuto non presente nei fatti citati");
  check(
    /\b\d(?:-\d){2,4}\b/g,
    (m) => values.some(([k, v]) => k === "formation" && v === m[0]),
    "modulo non presente nei fatti citati",
  );
  // Scores are always written home-away.
  check(
    /\b(\d+)\s*[-–]\s*(\d+)\b/g,
    (m) =>
      cited.some(({ values: v }) =>
        [
          [v.scoreHome, v.scoreAway],
          [v.shootoutHome, v.shootoutAway],
        ].some(([h, a]) => h === Number(m[1]) && a === Number(m[2])),
      ),
    "punteggio non presente nei fatti citati",
  );
  const ids = new Set(cited.flatMap((f) => f.playerIds));
  check(
    /(?:numero|n\.|#)\s*(\d+)/gi,
    (m) => values.some(([k]) => k === `player_${m[1]}`),
    "numero di maglia non presente nei fatti citati",
  );
  const numbers = new Set(values.filter(([k, v]) => typeof v === "number" && k !== "opponentTeamId").map(([, v]) => v));
  const changes = cited.filter((f) => f.type === "substitution").length;
  if (changes) check(new RegExp(`\\b${changes}(?=\\s+(cambi|sostituzioni))`, "g"), () => true, "");
  check(/\d+(?:[.,]\d+)?/g, (m) => numbers.has(Number(m[0].replace(",", "."))), "numero non presente nei fatti citati");

  for (const word of words(statement.text)) {
    if (NUMBER_WORD.test(word)) errors.push(`numero scritto in lettere: ${word}`);
  }

  const holders = new Map<string, Set<number>>();
  for (const player of context.players) {
    for (const word of player.names.flatMap(words)) {
      if (word.length < 3 || PARTICLES.has(word)) continue;
      holders.set(word, (holders.get(word) ?? new Set()).add(player.id));
    }
  }
  const known = new Set([...COMMON, ...context.properNouns.flatMap((n) => [...words(n), ...words(teamName(n))])]);
  for (const match of statement.text.matchAll(/\p{Lu}\p{L}+/gu)) {
    const word = plain(match[0]);
    if (word.length < 3 || PARTICLES.has(word) || known.has(word)) continue;
    const players = holders.get(word);
    const sentenceStart = /(^|[.!?]\s+)$/.test(statement.text.slice(0, match.index));
    if (players) {
      if (![...players].some((id) => ids.has(id))) errors.push(`giocatore non presente nei fatti citati: ${match[0]}`);
    } else if (!sentenceStart) {
      errors.push(`nome sconosciuto: ${match[0]}`);
    }
  }

  return errors;
}

export function validateBlock(statements: Statement[], context: Context): string[] {
  return statements.flatMap((s) => validateStatement(s, context).map((e) => `"${s.text}" -> ${e}`));
}
