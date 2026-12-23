import { href, type Route } from "../router";

export function Header({ back, title, detail }: { back?: Route; title: string; detail?: string }) {
  return (
    <header>
      {back && (
        <a className="back" href={href(back)} aria-label="Indietro">
          ‹
        </a>
      )}
      <div>
        <h1>{title}</h1>
        {detail && <p>{detail}</p>}
      </div>
    </header>
  );
}

export function Provisional({ reviewed }: { reviewed: boolean }) {
  if (reviewed) return null;
  return <p className="provisional">Testi provvisori, composti in automatico e non ancora rivisti.</p>;
}
