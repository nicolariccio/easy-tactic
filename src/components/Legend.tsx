import { teamName } from "../names";
import { Token } from "../pitch/Pitch";
import type { MatchAnalysis } from "../schema/model";

export function Legend({ match, flip }: { match: MatchAnalysis; flip: boolean }) {
  const item = (label: string, home: boolean, estimated: boolean, identified: boolean) => (
    <li>
      <svg viewBox="-3 -3 6 6" aria-hidden="true">
        <Token home={home} estimated={estimated} identified={identified} />
      </svg>
      {label}
    </li>
  );
  const direction = (up: boolean) => (up ? "attacca verso l'alto" : "attacca verso il basso");
  return (
    <details className="legend">
      <summary>Legenda</summary>
      <ul>
        {item(`${teamName(match.homeTeam.name)} (${direction(!flip)})`, true, false, true)}
        {item(`${teamName(match.awayTeam.name)} (${direction(flip)})`, false, false, true)}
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
