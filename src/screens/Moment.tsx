import { Header, Provisional } from "../components/Header";
import { Legend } from "../components/Legend";
import { Player } from "../components/Player";
import { Statements } from "../components/Statements";
import { teamName } from "../names";
import { href } from "../router";
import type { Level, MatchAnalysis } from "../schema/model";

interface Props {
  match: MatchAnalysis;
  teamId: number;
  momentId: string;
  level: Level;
}

export function Moment({ match, teamId, momentId, level }: Props) {
  const back = { screen: "timeline", matchId: match.matchId, teamId } as const;
  const i = match.moments.findIndex((m) => m.id === momentId);
  const moment = match.moments[i];
  if (!moment) return <Header back={back} title="Momento non disponibile" />;

  const flip = teamId === match.awayTeam.id;
  const next = match.moments[i + 1];
  return (
    <>
      <Header
        back={back}
        title={`${moment.clock} · ${moment.title}`}
        detail={`${teamName(match.homeTeam.name)} ${moment.score.home}-${moment.score.away} ${teamName(match.awayTeam.name)}`}
      />
      {moment.frames.length > 0 ? (
        <Player key={moment.id} match={match} frames={moment.frames} flip={flip} />
      ) : (
        <p className="missing">Per questo momento non c'è un'azione da animare.</p>
      )}
      <Provisional reviewed={match.reviewed} />
      <Statements items={moment.explanations[String(teamId)]?.[level] ?? []} />
      {moment.frames.length > 0 && <Legend match={match} flip={flip} />}
      {next && (
        <a className="primary" href={href({ screen: "moment", matchId: match.matchId, teamId, momentId: next.id })}>
          Prossimo: {next.clock}
        </a>
      )}
    </>
  );
}
