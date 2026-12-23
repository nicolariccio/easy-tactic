// Hash routes, so the phone's back button works without a server.
import { useEffect, useState } from "react";

export type View = "plan" | "timeline" | "moment";
export type Route =
  | { screen: "matches" }
  | { screen: "teams"; matchId: number }
  | { screen: View; matchId: number; teamId: number; momentId?: string };

export function parseRoute(hash: string): Route {
  const [, root, match, team, view, moment] = hash.split("/");
  const matchId = Number(match);
  if (root !== "m" || !Number.isInteger(matchId) || matchId <= 0) return { screen: "matches" };
  const teamId = Number(team);
  if (!Number.isInteger(teamId) || teamId <= 0) return { screen: "teams", matchId };
  if (view === "moment" && moment) return { screen: "moment", matchId, teamId, momentId: moment };
  return { screen: view === "timeline" ? "timeline" : "plan", matchId, teamId };
}

export function href(route: Route): string {
  if (route.screen === "matches") return "#/";
  if (route.screen === "teams") return `#/m/${route.matchId}`;
  const base = `#/m/${route.matchId}/${route.teamId}/${route.screen}`;
  return route.momentId ? `${base}/${route.momentId}` : base;
}

export function useRoute(): Route {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const update = () => {
      setHash(location.hash);
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);
  return parseRoute(hash);
}
