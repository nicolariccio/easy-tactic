// The only place that knows the StatsBomb coordinate system.
//
// Source (doc "Open Data Events", appendix 2): 120 x 80 units, origin top-left,
// y grows downwards. In the data every event is expressed as if the team
// performing it attacks towards x = 120, in every period. The appendix only
// draws the grid; the direction is checked by tests/match.test.ts.

export const PITCH = { length: 120, width: 80 } as const;

export interface Point {
  x: number;
  y: number;
}

/**
 * Converts team-relative source coordinates into one fixed match view:
 * the home team attacks to the right, the away team to the left.
 */
export function toMatchView([x, y]: readonly number[], isHomeTeam: boolean): Point {
  if (x === undefined || y === undefined) throw new Error("Point without x/y");
  return isHomeTeam ? { x, y } : { x: PITCH.length - x, y: PITCH.width - y };
}

/**
 * Match view -> vertical pitch on screen (80 wide, 120 tall). The home team
 * attacks upwards; with `flip` the away team does. Either way the team going up
 * keeps its left side on the left of the screen.
 */
export function toScreen({ x, y }: Point, flip = false): Point {
  return flip ? { x: PITCH.width - y, y: x } : { x: y, y: PITCH.length - x };
}

export type Third = "defensive" | "middle" | "attacking";
export type Channel = "left" | "centre" | "right";

// The two functions below take team-relative coordinates.
export function third(x: number): Third {
  if (x < PITCH.length / 3) return "defensive";
  return x < (PITCH.length * 2) / 3 ? "middle" : "attacking";
}

/** Attacking towards +x with y downwards, small y is the team's left side. */
export function channel(y: number): Channel {
  if (y < PITCH.width / 3) return "left";
  return y < (PITCH.width * 2) / 3 ? "centre" : "right";
}

export function distanceToGoal([x, y]: readonly number[]): number {
  return Math.hypot(PITCH.length - x!, PITCH.width / 2 - y!);
}
