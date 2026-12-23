import { Header, Provisional } from "../components/Header";
import { Statements, Tag } from "../components/Statements";
import { teamName } from "../names";
import { href } from "../router";
import type { Level, MatchAnalysis, Section } from "../schema/model";

const SECTIONS: [Section, string][] = [
  ["formation", "Modulo"],
  ["possession", "Con la palla"],
  ["defence", "Senza palla"],
  ["zones", "Zone attaccate"],
  ["weakness", "Punto debole"],
];

export function GamePlan({ match, teamId, level }: { match: MatchAnalysis; teamId: number; level: Level }) {
  const team = match.teams.find((t) => t.teamId === teamId)!;
  const name = teamId === match.homeTeam.id ? match.homeTeam.name : match.awayTeam.name;
  return (
    <>
      <Header back={{ screen: "teams", matchId: match.matchId }} title={teamName(name)} detail="Piano gara" />
      <Provisional reviewed={match.reviewed} />
      {SECTIONS.map(([section, title]) => (
        <section key={section}>
          <h2>{title}</h2>
          <Statements items={team.gamePlan[level].filter((s) => s.section === section)} />
          {section === "weakness" && !team.gamePlan[level].some((s) => s.kind === "interpretation") && (
            <p className="missing">
              <Tag kind="interpretation" /> Non ancora disponibile.
            </p>
          )}
        </section>
      ))}
      <a className="primary" href={href({ screen: "timeline", matchId: match.matchId, teamId })}>
        Momenti chiave
      </a>
    </>
  );
}
