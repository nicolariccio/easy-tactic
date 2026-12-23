/** Credit required by the StatsBomb licence, on every screen. */
export function Attribution() {
  return (
    <footer>
      {/* The official logo comes from the StatsBomb Media Pack; shown only if the file is there. */}
      <img
        src={`${import.meta.env.BASE_URL}statsbomb-logo.png`}
        alt=""
        onError={(e) => (e.currentTarget.hidden = true)}
      />
      <p>
        Dati:{" "}
        <a href="https://github.com/statsbomb/open-data" target="_blank" rel="noreferrer">
          StatsBomb Open Data
        </a>
        . Analisi e testi non sono opinioni di StatsBomb.
      </p>
    </footer>
  );
}
