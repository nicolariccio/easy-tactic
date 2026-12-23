# Lavagna (nome provvisorio)

App che spiega le tattiche di partite di calcio realmente giocate.

Dati: **StatsBomb Open Data**. Leggi [DATA_LICENSE_NOTES.md](DATA_LICENSE_NOTES.md) prima di usarli.

## Stato: fase 2 (lavagna)

```bash
npm install
npm run data:fetch   # scarica la partita in data/raw/
npm run data:facts   # valida i file e scrive data/facts/<id>.json
npm run dev          # richiede data:facts
npm test             # richiede data:fetch
npm run build
npm run typecheck
```

## Scelte nel calcolo dei fatti

- `minute` è quello dei dati (minuti trascorsi); `values.clock` è quello mostrato (22 → 23', recupero 45+1').
- `period`: 1-4 gioco, 5 rigori finali, 0 totale della partita senza rigori.
- Passaggio progressivo: completato, su azione, che riduce di almeno il 25% la distanza dalla porta.
- Recupero palla: "Ball Recovery" riuscito o intercetto vinto.

## Lavagna

- Si animano i gol non su rigore. Le posizioni registrate stanno in `public/matches/` (generato, non committato).
- Tra due istanti registrati tutto è stimato e disegnato tratteggiato (`src/pitch/animate.ts`).
- Le inquadrature 360 il cui "actor" non coincide con l'evento vengono scartate.
