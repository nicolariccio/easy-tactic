# Lavagna (nome provvisorio)

App che spiega le tattiche di partite di calcio realmente giocate.

Dati: **StatsBomb Open Data**. Leggi [DATA_LICENSE_NOTES.md](DATA_LICENSE_NOTES.md) prima di usarli.

## Stato: fase 5 (rifinitura)

```bash
npm install
npm run data:fetch   # scarica la partita in data/raw/
npm run data:facts   # valida i file e scrive data/facts/<id>.json
npm run dev          # richiede data:facts
npm test             # richiede data:fetch
npm run build
npm run typecheck
npm run e2e          # build + percorso principale, accessibilità e uso offline
npm run preview      # la versione pubblicata, installabile e usabile offline
```

## Scelte nel calcolo dei fatti

- `minute` è quello dei dati (minuti trascorsi); `values.clock` è quello mostrato (22 → 23', recupero 45+1').
- `period`: 1-4 gioco, 5 rigori finali, 0 totale della partita senza rigori.
- Passaggio progressivo: completato, su azione, che riduce di almeno il 25% la distanza dalla porta.
- Recupero palla: "Ball Recovery" riuscito o intercetto vinto.

## Lavagna

- Si animano tutti i gol; per un rigore solo il tiro. I file dell'app stanno in `public/matches/` (generati, non committati).
- Con "Cambia lato" la squadra scelta attacca sempre verso l'alto.
- Tra due istanti registrati tutto è stimato e disegnato tratteggiato (`src/pitch/animate.ts`).
- Le inquadrature 360 il cui "actor" non coincide con l'evento vengono scartate.

## Momenti chiave e testi

- Momenti: tutti i gol e i rigori finali; i posti liberi (massimo 8) vanno ai cambi con più giocatori, poi ai primi in ordine di tempo.
- Le variazioni nette nell'andamento della gara non sono ancora rilevate.
- Senza testi generati, l'app mostra le frasi composte da `scripts/lib/analysis.ts`.

## Testi

Le bozze in `data/texts/` sono state scritte in una sessione di Claude Code dai soli fatti, senza chiamare l'API.
Sono state approvate dal titolare del progetto: `npm run build` le include in `dist/`.

```bash
cp .env.example .env                 # ANTHROPIC_API_KEY e ANTHROPIC_MODEL
npm run data:explain -- --dry-run    # mostra cosa verrebbe inviato, senza chiamare l'API
npm run data:explain                 # genera i blocchi non ancora approvati
npm run data:review                  # una persona approva blocco per blocco
npm run data:validate
npm run build                        # in dist/ entrano solo i blocchi approvati
```

`data/texts/<id>.json` contiene bozze e testi approvati, e va committato per non perdere la revisione.
Si può correggere un testo a mano in quel file: il validatore lo ricontrolla.

Il validatore controlla ID, minuti, punteggi, numeri, moduli, nomi e intenzioni marcate come dato.
**Non controlla il senso della frase** (per esempio sinistra al posto di destra): serve la revisione.

`data:explain` invia ad Anthropic fatti derivati dai dati StatsBomb: vedi DATA_LICENSE_NOTES.md.
