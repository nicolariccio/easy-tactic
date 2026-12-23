import { useState } from "react";
import { Header } from "../components/Header";
import { loadIndex, useLoad } from "../data";
import { competitionName, teamName } from "../names";
import { href } from "../router";

const normalize = (text: string) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

export function MatchList() {
  const index = useLoad(loadIndex, "index");
  const [query, setQuery] = useState("");
  if (index.state === "loading") return <p>Carico le partite…</p>;
  if (index.state === "error") return <p>Elenco delle partite non disponibile.</p>;

  const words = normalize(query).split(/\s+/);
  const matches = index.data
    .map((m) => ({
      ...m,
      title: `${teamName(m.homeTeam.name)} – ${teamName(m.awayTeam.name)}`,
      detail: `${competitionName(m.competition)} · ${new Date(m.date).toLocaleDateString("it-IT", { day: "numeric", month: "long", year: "numeric" })}`,
    }))
    .filter((m) => words.every((w) => normalize(`${m.title} ${m.detail}`).includes(w)));

  return (
    <>
      <Header title="Lavagna" detail="Scegli una partita" />
      <input
        type="search"
        aria-label="Cerca una partita"
        placeholder="Cerca squadra o torneo"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {matches.length === 0 && <p>Nessuna partita trovata.</p>}
      <ul className="cards">
        {matches.map((m) => (
          <li key={m.matchId}>
            <a className="card" href={href({ screen: "teams", matchId: m.matchId })}>
              <strong>{m.title}</strong>
              <span>{m.detail}</span>
            </a>
          </li>
        ))}
      </ul>
    </>
  );
}
