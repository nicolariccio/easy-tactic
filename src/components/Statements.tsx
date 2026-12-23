import type { Statement } from "../schema/model";

const KINDS = { fact: "Dato", interpretation: "Interpretazione" };

export function Tag({ kind }: { kind: Statement["kind"] }) {
  return <span className={`tag ${kind}`}>{KINDS[kind]}</span>;
}

export function Statements({ items }: { items: Statement[] }) {
  if (items.length === 0) return <p>Dato non disponibile.</p>;
  return (
    <ul className="statements">
      {items.map((s) => (
        <li key={s.text}>
          <Tag kind={s.kind} /> {s.text}
        </li>
      ))}
    </ul>
  );
}
