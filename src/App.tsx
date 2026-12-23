import { useEffect, useState } from "react";
import { Player } from "./components/Player";
import { teamName } from "./components/teamName";
import { Token } from "./pitch/Pitch";
import { Board, MatchIndex } from "./schema/model";

async function getJson(name: string): Promise<unknown> {
  const response = await fetch(`${import.meta.env.BASE_URL}matches/${name}`);
  if (!response.ok) throw new Error(`${response.status} ${name}`);
  return response.json();
}

async function loadBoard(): Promise<Board> {
  const [first] = MatchIndex.parse(await getJson("index.json"));
  if (!first) throw new Error("empty index");
  return Board.parse(await getJson(`${first.matchId}.json`));
}

function Legend({ board }: { board: Board }) {
  const item = (label: string, home: boolean, estimated: boolean, identified: boolean) => (
    <li>
      <svg viewBox="-3 -3 6 6" aria-hidden="true">
        <Token home={home} estimated={estimated} identified={identified} />
      </svg>
      {label}
    </li>
  );
  return (
    <details className="legend" open>
      <summary>Legenda</summary>
      <ul>
        {item(`${teamName(board.homeTeam.name)} (attacca verso l'alto)`, true, false, true)}
        {item(`${teamName(board.awayTeam.name)} (attacca verso il basso)`, false, false, true)}
        {item("Con numero: giocatore identificato", true, false, true)}
        {item("Senza numero: inquadrato, non identificato", true, false, false)}
        {item("Tratteggiato: posizione stimata", true, true, true)}
      </ul>
      <p>
        L'area chiara è la parte di campo inquadrata. Chi è fuori non è disegnato. Tra un istante
        registrato e il successivo, palla e giocatori sono stimati.
      </p>
    </details>
  );
}

export function App() {
  const [board, setBoard] = useState<Board>();
  const [error, setError] = useState(false);
  const [selected, setSelected] = useState(0);

  useEffect(() => {
    loadBoard().then(setBoard, () => setError(true));
  }, []);

  if (error) return <main><p>Dati della partita non disponibili.</p></main>;
  if (!board) return <main><p>Carico la partita…</p></main>;
  const goal = board.goals[selected];
  if (!goal) return <main><p>Dato non disponibile: nessun gol da animare.</p></main>;
  const name = (id: number) => board.players.find((p) => p.id === id)?.name ?? "dato non disponibile";

  return (
    <main>
      <h1>
        {teamName(board.homeTeam.name)} – {teamName(board.awayTeam.name)}
      </h1>
      <nav aria-label="Gol da rivedere">
        {board.goals.map((g, i) => (
          <button key={g.factId} type="button" aria-pressed={i === selected} onClick={() => setSelected(i)}>
            {g.clock} {name(g.scorerId)}
          </button>
        ))}
      </nav>
      <p className="score">
        {goal.clock} · {teamName(board.homeTeam.name)} {goal.score.home}-{goal.score.away} {teamName(board.awayTeam.name)}
      </p>
      <Player key={goal.factId} board={board} goal={goal} />
      <Legend board={board} />
      <footer>Dati: StatsBomb Open Data</footer>
    </main>
  );
}
