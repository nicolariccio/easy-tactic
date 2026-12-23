// What the model receives and how its answer is filtered. The API call itself
// is injected, so this can be tested without a key.
import { z } from "zod";
import { teamName } from "../../src/names";
import { Section, type Fact, type MatchAnalysis, type Statement } from "../../src/schema/model";
import type { BlockRef } from "./texts";
import { validateBlock, type Context } from "./validate";

export const SYSTEM = `Scrivi brevi spiegazioni tattiche di una partita di calcio, in italiano.
Ricevi solo un elenco di fatti, ciascuno con un ID. Non conosci altro della partita: non usare ricordi o conoscenze tue.

Regole:
- Ogni frase cita in factIds gli ID di tutti i fatti che usa, almeno uno.
- kind "fact": la frase riporta ciò che i fatti dicono. kind "interpretation": la frase legge o spiega i fatti. Le intenzioni dell'allenatore o di un giocatore sono sempre "interpretation".
- Minuti: copia values.clock del fatto citato, per esempio 36' o 45+1'.
- Numeri sempre in cifre, mai in lettere. Non fare somme, percentuali o conti: usa solo numeri presenti nei fatti citati.
- Punteggi sempre nell'ordine squadra di casa - squadra ospite.
- Nomina solo giocatori dei fatti citati, con il nome scritto come nei fatti.
- Nessuna citazione o dichiarazione.
- Se i fatti non bastano per dire qualcosa, il testo è esattamente "dato non disponibile".
- Frasi brevi, una sola idea per frase.

Livello "Tifoso": parole semplici, niente gergo, niente xG, da 2 a 4 frasi.
Livello "Mister": dettagli che un allenatore può riusare, da 3 a 6 frasi.

Glossario dei fatti: clock minuto mostrato; period 0 totale partita senza rigori finali; recovery-zones: defensive, middle, attacking sono i terzi di campo dal punto di vista della squadra; progressive-passes: left, centre, right dicono dove arrivano i passaggi che avvicinano alla porta, dal punto di vista della squadra.`;

const fields = { text: z.string(), kind: z.enum(["fact", "interpretation"]), factIds: z.array(z.string()) };
export const PlanAnswer = z.object({ statements: z.array(z.object({ ...fields, section: Section })) });
export const MomentAnswer = z.object({ statements: z.array(z.object(fields)) });

export type Complete = (
  system: string,
  prompt: string,
  schema: typeof PlanAnswer | typeof MomentAnswer,
) => Promise<{ statements: Statement[] }>;

/** The facts relevant to one block. */
export function factsFor(match: MatchAnalysis, ref: BlockRef): Fact[] {
  if (!ref.momentId) {
    return match.facts.filter((f) => {
      if (["starting-lineup", "tactical-shift", "goal"].includes(f.type)) return f.type === "goal" || f.teamId === ref.teamId;
      if (f.type === "shot-summary") return true; // both teams: what was conceded
      return ["recovery-zones", "progressive-passes"].includes(f.type) && f.teamId === ref.teamId;
    });
  }
  const moment = match.moments.find((m) => m.id === ref.momentId)!;
  if (moment.kind === "shootout") return match.facts.filter((f) => f.type === "shootout-kick");
  // The facts the template cites, plus formation changes around that minute.
  const cited = new Set(Object.values(moment.explanations).flatMap((e) => [...e.fan, ...e.coach]).flatMap((s) => s.factIds));
  return match.facts.filter(
    (f) =>
      cited.has(f.id) ||
      (moment.kind === "changes" && f.type === "tactical-shift" && f.period === moment.period && Math.abs(f.minute - moment.minute) <= 2),
  );
}

export function promptFor(match: MatchAnalysis, ref: BlockRef): string {
  const name = (id: number) => teamName(id === match.homeTeam.id ? match.homeTeam.name : match.awayTeam.name);
  const facts = factsFor(match, ref).map(({ sourceEventIds: _, teamId, values, ...f }) => {
    const { opponentTeamId: __, ...rest } = values;
    return { ...f, team: name(teamId), values: rest };
  });
  const moment = match.moments.find((m) => m.id === ref.momentId);
  const task = moment
    ? `Spiega questo momento: "${moment.title}", ${moment.clock}.`
    : `Scrivi il piano gara. section: formation (modulo), possession (con la palla), defence (senza palla), zones (zone attaccate), weakness (un punto debole, di solito una interpretation).`;
  return [
    `Partita: ${name(match.homeTeam.id)} (casa) - ${name(match.awayTeam.id)} (ospite).`,
    `Punto di vista: ${name(ref.teamId)}. Livello: ${ref.level === "fan" ? "Tifoso" : "Mister"}.`,
    task,
    `Fatti:\n${JSON.stringify(facts)}`,
  ].join("\n\n");
}

/** Asks for a block, sends the validator's objections back once, then gives up. */
export async function generateBlock(
  match: MatchAnalysis,
  ref: BlockRef,
  context: Context,
  complete: Complete,
): Promise<{ statements: Statement[] } | { errors: string[] }> {
  const schema = ref.momentId ? MomentAnswer : PlanAnswer;
  const allowed = new Set(factsFor(match, ref).map((f) => f.id));
  // Only the facts that were sent can be cited.
  const scope: Context = { ...context, facts: context.facts.filter((f) => allowed.has(f.id)) };
  let prompt = promptFor(match, ref);
  let errors: string[] = [];
  for (let attempt = 0; attempt < 2; attempt++) {
    const answer = await complete(SYSTEM, prompt, schema);
    const statements = answer.statements.filter((s) => !/^dato non disponibile\.?$/i.test(s.text.trim()));
    errors = validateBlock(statements, scope);
    if (errors.length === 0) return { statements };
    prompt = `${promptFor(match, ref)}\n\nLa risposta precedente è stata respinta:\n${errors.join("\n")}\nRiscrivila rispettando le regole.`;
  }
  return { errors };
}
