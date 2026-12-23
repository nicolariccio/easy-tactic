import { Header } from "../components/Header";
import { teamName } from "../names";
import { href } from "../router";
import type { MatchAnalysis } from "../schema/model";

export function Timeline({ match, teamId }: { match: MatchAnalysis; teamId: number }) {
  const home = teamName(match.homeTeam.name);
  const away = teamName(match.awayTeam.name);
  return (
    <>
      <Header
        back={{ screen: "plan", matchId: match.matchId, teamId }}
        title="Momenti chiave"
        detail={`Punto di vista: ${teamId === match.homeTeam.id ? home : away}`}
      />
      <ol className="cards">
        {match.moments.map((m) => (
          <li key={m.id}>
            <a className="card moment" href={href({ screen: "moment", matchId: match.matchId, teamId, momentId: m.id })}>
              <span className="minute">{m.clock}</span>
              <strong>{m.title}</strong>
              <span>
                {home} {m.score.home}-{m.score.away} {away}
              </span>
            </a>
          </li>
        ))}
      </ol>
    </>
  );
}
