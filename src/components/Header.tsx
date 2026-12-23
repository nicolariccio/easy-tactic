import { useEffect, useRef } from "react";
import { href, type Route } from "../router";

let firstScreen = true;

export function Header({ back, title, detail }: { back?: Route; title: string; detail?: string }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    document.title = title === "Lavagna" ? title : `${title} · Lavagna`;
  }, [title]);
  // Not on the first screen: there the page is read from the top anyway.
  useEffect(() => {
    if (!firstScreen) heading.current?.focus();
    firstScreen = false;
  }, []);

  return (
    <header>
      {back && (
        <a className="back" href={href(back)} aria-label="Indietro">
          ‹
        </a>
      )}
      <div>
        <h1 ref={heading} tabIndex={-1}>
          {title}
        </h1>
        {detail && <p>{detail}</p>}
      </div>
    </header>
  );
}

export function Provisional({ reviewed }: { reviewed: boolean }) {
  if (reviewed) return null;
  return <p className="provisional">Testi provvisori: non ancora rivisti da una persona.</p>;
}
