import { useState } from "react";
import { Attribution } from "./components/Attribution";
import { Toolbar } from "./components/Toolbar";
import { loadMatch, useLoad } from "./data";
import { useRoute, type Route } from "./router";
import type { Level, MatchAnalysis } from "./schema/model";
import { GamePlan } from "./screens/GamePlan";
import { MatchList } from "./screens/MatchList";
import { Moment } from "./screens/Moment";
import { TeamPick } from "./screens/TeamPick";
import { Timeline } from "./screens/Timeline";

function Screen({ match, route, level }: { match: MatchAnalysis; route: Route; level: Level }) {
  if (route.screen === "matches" || route.screen === "teams") return <TeamPick match={match} />;
  if (!match.teams.some((t) => t.teamId === route.teamId)) return <TeamPick match={match} />;
  if (route.screen === "timeline") return <Timeline match={match} teamId={route.teamId} />;
  if (route.screen === "moment" && route.momentId) {
    return <Moment match={match} teamId={route.teamId} momentId={route.momentId} level={level} />;
  }
  return <GamePlan match={match} teamId={route.teamId} level={level} />;
}

function MatchScreens({ route }: { route: Exclude<Route, { screen: "matches" }> }) {
  const [level, setLevel] = useState<Level>("fan");
  const match = useLoad(() => loadMatch(route.matchId), String(route.matchId));
  if (match.state === "loading") return <p>Carico la partita…</p>;
  if (match.state === "error") {
    return (
      <p>
        Dati della partita non disponibili. <a href="#/">Torna all'elenco</a>
      </p>
    );
  }
  return (
    <>
      <Screen key={JSON.stringify(route)} match={match.data} route={route} level={level} />
      {"teamId" in route && <Toolbar match={match.data} route={route} level={level} onLevel={setLevel} />}
    </>
  );
}

export function App() {
  const route = useRoute();
  return (
    <>
      <main>{route.screen === "matches" ? <MatchList /> : <MatchScreens route={route} />}</main>
      <Attribution />
    </>
  );
}
