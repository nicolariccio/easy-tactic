// Builds the animation key frames of the goals scored from open play or set
// pieces (penalties have no build-up). Only recorded positions are stored:
// anything between two key frames is estimated by the app.
import { toMatchView } from "../../src/pitch/coordinates";
import type { Board, Frame, GoalSequence, MatchFacts } from "../../src/schema/model";
import type { Event, Lineups, ThreeSixty } from "../../src/schema/raw";

type Snapshot = ThreeSixty[number];

/** Events that tell where the ball is, most informative first. */
const ON_BALL = ["Shot", "Pass", "Carry", "Ball Receipt*", "Ball Recovery", "Interception", "Clearance", "Miscontrol", "Dribble", "Dispossessed", "Duel", "Block", "50/50"];

/**
 * Some 360 frames are attached to the wrong event. A frame is used only if its
 * "actor" stands where the event says its player is.
 */
export function matchesEvent(snapshot: Snapshot, e: Event): boolean {
  const actor = snapshot.freeze_frame.find((p) => p.actor);
  if (!actor || !e.location) return false;
  return Math.hypot(actor.location[0]! - e.location[0]!, actor.location[1]! - e.location[1]!) <= 3;
}

function toMs(timestamp: string): number {
  const [h, m, s] = timestamp.split(":").map(Number);
  return Math.round((h! * 3600 + m! * 60 + s!) * 1000);
}

export function computeBoard(
  facts: MatchFacts,
  events: Event[],
  lineups: Lineups,
  threeSixty: ThreeSixty | null,
): Board {
  const { homeTeam, awayTeam } = facts;
  const snapshots = new Map((threeSixty ?? []).map((s) => [s.event_uuid, s]));
  const view = (point: number[], teamId: number) => toMatchView(point, teamId === homeTeam.id);
  const other = (teamId: number) => (teamId === homeTeam.id ? awayTeam.id : homeTeam.id);

  /** Players recorded at one instant: identified ones win over 360 dots. */
  function frameAt(timeMs: number, group: Event[], ball: Frame["ball"], action: Frame["action"]): Frame {
    const identified = new Map<number, Frame["players"][number]>();
    for (const e of group) {
      if (!e.player || !e.location) continue;
      identified.set(e.player.id, {
        playerId: e.player.id,
        teamId: e.team.id,
        ...view(e.location, e.team.id),
        estimated: false,
        keeper: e.type.name === "Goal Keeper" || undefined,
      });
    }

    // Shots carry their own freeze frame, with every player identified.
    const shot = group.find((e) => e.shot?.freeze_frame);
    for (const p of shot?.shot?.freeze_frame ?? []) {
      if (identified.has(p.player.id)) continue;
      const teamId = p.teammate ? shot!.team.id : other(shot!.team.id);
      identified.set(p.player.id, {
        playerId: p.player.id,
        teamId,
        ...view(p.location, shot!.team.id),
        estimated: false,
        keeper: p.position.name === "Goalkeeper" || undefined,
      });
    }

    const source = group.find((e) => {
      const s = snapshots.get(e.id);
      return s !== undefined && matchesEvent(s, e);
    });
    const snapshot = source && snapshots.get(source.id)!;
    const anonymous: Frame["players"] = [];
    if (source && snapshot && !shot) {
      for (const p of snapshot.freeze_frame) {
        const teamId = p.teammate ? source.team.id : other(source.team.id);
        const position = view(p.location, source.team.id);
        // Skip the dot of a player already drawn by name.
        const known = [...identified.values()].some(
          (k) => k.teamId === teamId && Math.hypot(k.x - position.x, k.y - position.y) <= 2,
        );
        if (p.actor || known) continue;
        anonymous.push({ teamId, ...position, estimated: false, keeper: p.keeper || undefined });
      }
    }

    let visibleArea: Frame["visibleArea"];
    if (source && snapshot) {
      visibleArea = [];
      for (let i = 0; i + 1 < snapshot.visible_area.length; i += 2) {
        visibleArea.push(view(snapshot.visible_area.slice(i, i + 2), source.team.id));
      }
    }

    return { timeMs, ball, players: [...identified.values(), ...anonymous], action, visibleArea };
  }

  function sequence(goalEventId: string): Frame[] {
    const shot = events.find((e) => e.id === goalEventId)!;
    if (!shot.shot?.end_location) throw new Error(`Goal ${goalEventId} has no shot end location`);
    const chain = events
      .filter((e) => e.period === shot.period && e.possession === shot.possession && e.index <= shot.index)
      .sort((a, b) => a.index - b.index);
    const start = toMs(chain[0]!.timestamp);

    const instants = new Map<number, Event[]>();
    for (const e of chain) {
      if (!e.location) continue;
      const t = toMs(e.timestamp) - start;
      instants.set(t, [...(instants.get(t) ?? []), e]);
    }

    const frames: Frame[] = [];
    for (const [timeMs, group] of [...instants].sort(([a], [b]) => a - b)) {
      const main = group
        .filter((e) => ON_BALL.includes(e.type.name))
        .sort((a, b) => ON_BALL.indexOf(a.type.name) - ON_BALL.indexOf(b.type.name))[0];
      if (!main) continue; // e.g. a pressure alone: the ball position is unknown
      const ordered = [main, ...group.filter((e) => e !== main)];
      const action = { type: main.type.name, playerId: main.player?.id };
      frames.push(frameAt(timeMs, ordered, view(main.location!, main.team.id), action));
    }

    const end = toMs(shot.timestamp) - start + Math.round((shot.duration ?? 0) * 1000);
    const keeper = events.filter(
      (e) => e.period === shot.period && e.type.name === "Goal Keeper" && e.index > shot.index && toMs(e.timestamp) - start <= end + 100,
    );
    frames.push(
      frameAt(Math.max(end, frames.at(-1)!.timeMs + 1), keeper.slice(0, 1), view(shot.shot.end_location, shot.team.id), {
        type: "Goal",
        playerId: shot.player?.id,
      }),
    );
    return frames;
  }

  const goals: GoalSequence[] = facts.facts
    .filter((f) => f.type === "goal" && !f.values.ownGoal && f.values.shotType !== "Penalty")
    .map((f) => ({
      factId: f.id,
      clock: String(f.values.clock),
      teamId: f.teamId,
      scorerId: f.playerIds[0]!,
      score: { home: Number(f.values.scoreHome), away: Number(f.values.scoreAway) },
      frames: sequence(f.sourceEventIds[0]!),
    }));

  const players = lineups.flatMap((t) =>
    t.lineup.map((p) => ({ id: p.player_id, name: p.player_nickname ?? p.player_name, number: p.jersey_number })),
  );
  return {
    matchId: facts.matchId,
    competition: facts.competition,
    date: facts.date,
    homeTeam,
    awayTeam,
    players,
    goals,
  };
}
