import type { Frame, MatchAnalysis } from "../schema/model";
import { PITCH, toScreen } from "./coordinates";

interface Props {
  frame: Frame;
  match: MatchAnalysis;
  label: string;
  /** Point of view of the away team: it attacks upwards. */
  flip: boolean;
}

/** Home team: circles. Away team: squares. Estimated positions: dashed, hollow. */
export function Token(props: {
  home: boolean;
  estimated: boolean;
  identified: boolean;
  text?: string;
  active?: boolean;
}) {
  const { home, estimated, identified, text, active } = props;
  const r = identified ? 2.6 : 1.8;
  const className = `token ${home ? "home" : "away"}${estimated ? " estimated" : ""}`;
  return (
    <g className={className}>
      {active && <circle className="active-ring" r={r + 1.4} />}
      {home ? <circle r={r} /> : <rect x={-r} y={-r} width={2 * r} height={2 * r} />}
      {text && <text dy="0.35em">{text}</text>}
    </g>
  );
}

function Markings() {
  const end = (
    <>
      <rect x={18} y={0} width={44} height={18} />
      <rect x={30} y={0} width={20} height={6} />
      <rect className="goal" x={36} y={-2.5} width={8} height={2.5} />
      <circle className="spot" cx={40} cy={12} r={0.5} />
      <path d="M 32 18 A 10 10 0 0 0 48 18" />
    </>
  );
  return (
    <g className="markings">
      <rect x={0} y={0} width={PITCH.width} height={PITCH.length} />
      <line x1={0} y1={60} x2={80} y2={60} />
      <circle cx={40} cy={60} r={10} />
      {end}
      <g transform="rotate(180 40 60)">{end}</g>
    </g>
  );
}

export function Pitch({ frame, match, label, flip }: Props) {
  const ball = toScreen(frame.ball, flip);
  // At a player's feet the ball is drawn beside the token, to keep the number readable.
  const onPlayer = frame.players.some((p) => Math.hypot(p.x - frame.ball.x, p.y - frame.ball.y) < 2);
  const offset = onPlayer ? 2.4 : 0;
  const area = frame.visibleArea
    ?.map((p) => {
      const s = toScreen(p, flip);
      return `${s.x},${s.y}`;
    })
    .join(" ");

  // Drawn last = on top: unidentified, then identified, then who has the action.
  const rank = (p: Frame["players"][number]) =>
    p.playerId === undefined ? 0 : p.playerId === frame.action.playerId ? 2 : 1;
  const players = frame.players
    .map((p, i) => ({ ...p, key: p.playerId ?? `anon-${i}` }))
    .sort((a, b) => rank(a) - rank(b));

  return (
    <svg className="pitch" viewBox="-4 -4 88 128" role="img" aria-label={label}>
      <clipPath id="field">
        <rect x={0} y={0} width={80} height={120} />
      </clipPath>
      <rect className="grass" x={-4} y={-4} width={88} height={128} />
      {area && <polygon className="visible-area" points={area} clipPath="url(#field)" />}
      <Markings />
      {players.map((p) => {
        const s = toScreen(p, flip);
        const info = match.players.find((x) => x.id === p.playerId);
        return (
          <g key={p.key} transform={`translate(${s.x} ${s.y})`}>
            <Token
              home={p.teamId === match.homeTeam.id}
              estimated={p.estimated}
              identified={p.playerId !== undefined}
              active={rank(p) === 2}
              text={info ? String(info.number) : p.keeper ? "P" : undefined}
            />
          </g>
        );
      })}
      <circle className="ball" cx={ball.x + offset} cy={ball.y + offset} r={1.3} />
    </svg>
  );
}
