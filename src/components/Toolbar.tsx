import { teamName } from "../names";
import type { Level, MatchAnalysis } from "../schema/model";
import { href, type Route } from "../router";

interface Props {
  match: MatchAnalysis;
  route: Extract<Route, { teamId: number }>;
  level: Level;
  onLevel: (level: Level) => void;
}

/** Bottom bar, within reach of the thumb: level and side. */
export function Toolbar({ match, route, level, onLevel }: Props) {
  const other = route.teamId === match.homeTeam.id ? match.awayTeam : match.homeTeam;
  return (
    <div className="toolbar">
      <div role="group" aria-label="Livello">
        {(["fan", "coach"] as const).map((l) => (
          <button key={l} type="button" aria-pressed={level === l} onClick={() => onLevel(l)}>
            {l === "fan" ? "Tifoso" : "Mister"}
          </button>
        ))}
      </div>
      {/* replace: switching side must not pile up history entries. */}
      <button type="button" onClick={() => location.replace(href({ ...route, teamId: other.id }))}>
        Cambia lato: {teamName(other.name)}
      </button>
    </div>
  );
}
