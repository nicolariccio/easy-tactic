import { Header } from "../components/Header";
import { competitionName, teamName } from "../names";
import { href } from "../router";
import type { MatchAnalysis } from "../schema/model";

export function TeamPick({ match }: { match: MatchAnalysis }) {
  return (
    <>
      <Header back={{ screen: "matches" }} title="Scegli la squadra" detail={competitionName(match.competition)} />
      {[match.homeTeam, match.awayTeam].map((team, i) => (
        <a
          key={team.id}
          className={`card team ${i === 0 ? "home" : "away"}`}
          href={href({ screen: "plan", matchId: match.matchId, teamId: team.id })}
        >
          <strong>{teamName(team.name)}</strong>
          <span>
            Modulo iniziale {match.teams.find((t) => t.teamId === team.id)?.startingFormation ?? "non disponibile"}
          </span>
        </a>
      ))}
    </>
  );
}
