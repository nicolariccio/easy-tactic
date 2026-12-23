# Lavagna (nome provvisorio)

App che spiega le tattiche di partite di calcio realmente giocate. L'utente sceglie una partita e una squadra e vede il piano gara, i momenti chiave e una lavagna 2D animata.

## Istruzioni per Claude Code

- Leggi tutto il file prima di scrivere codice.
- Lavora una fase alla volta, nell'ordine indicato in "Fasi". Alla fine di ogni fase esegui i test, riassumi il risultato e aspetta conferma.
- Non inventare mai dati di partita. Se un dato manca, l'app lo dice.
- Non aggiungere funzioni elencate in "Fuori dalla prima versione".
- Interfaccia e testi in italiano; codice e nomi delle variabili in inglese.

## Utenti

- **Tifoso:** vuole capire perché la partita è andata così, con parole semplici.
- **Mister:** allena, spesso tra i dilettanti, e vuole dettagli da riusare.

## Prima versione

Una sola partita completa: **Argentina-Francia, finale dei Mondiali 2022**, analizzabile da entrambe le squadre. L'archivio si allarga solo quando questa funziona bene.

### Schermate

1. **Scelta partita:** ricerca ed elenco delle partite disponibili.
2. **Scelta squadra:** due pulsanti grandi con nome e modulo iniziale.
3. **Piano gara:** modulo, fase di possesso, fase di non possesso, zone attaccate e un punto debole. Leggibile in 30 secondi.
4. **Timeline:** da 5 a 8 momenti chiave con minuto, titolo e punteggio in quel momento.
5. **Lavagna:** campo 2D con l'azione animata, controlli play, pausa e passo avanti, e una spiegazione breve.

### Funzioni trasversali

- **Livello Tifoso / Mister:** cambia i testi, non i dati.
- **Cambia lato:** mostra lo stesso momento dal punto di vista dell'altra squadra.
- **Fonte visibile:** ogni affermazione è marcata come "Dato" o "Interpretazione".

## Fuori dalla prima versione

- "E se...?" (simulazione ragionata di scelte diverse)
- "Indovina la mossa" (quiz prima dei cambi)
- "Portala in campo" (esercizi di allenamento)
- Account, pagamenti e notifiche
- Video delle partite

## Dati

Fonte: **StatsBomb Open Data**, https://github.com/statsbomb/open-data

- Leggi `data/competitions.json` per trovare gli ID di competizione e stagione, poi il file in `data/matches/` per trovare l'ID della partita. Non scrivere ID a memoria.
- Usa `data/events/`, `data/lineups/` e, se presente per la partita, `data/three-sixty/`.
- Leggi la licenza e la documentazione nel repository. Riporta in `DATA_LICENSE_NOTES.md` obblighi di attribuzione e limiti d'uso, e segnala subito eventuali ostacoli a un uso commerciale.
- Mostra nell'app l'attribuzione richiesta.

### Attenzione

- Verifica nella documentazione il sistema di coordinate e la direzione d'attacco, poi normalizzali in un solo punto del codice.
- Gestisci supplementari e rigori. I rigori finali non contano come gol nel punteggio della partita.
- Gli eventi **non** sono un tracciamento continuo di tutti i giocatori. I dati 360 mostrano solo i giocatori inquadrati in quell'istante, in genere senza identificarli.
- Anima quindi solo ciò che è noto: palla, giocatori coinvolti e posizioni disponibili. Le posizioni stimate vanno disegnate in modo diverso e spiegate in legenda.

## Uso dell'AI

L'AI spiega i dati, non li crea. I testi vengono generati una volta in fase di preparazione, controllati da una persona e salvati in JSON. L'app non chiama l'AI mentre l'utente la usa.

### Flusso

1. Uno script calcola i fatti: moduli, cambi, tiri, xG, zone di recupero palla, passaggi progressivi.
2. Lo script propone i momenti chiave: gol, rigori, cambi tattici, sostituzioni e variazioni nette nell'andamento della gara.
3. L'AI riceve solo questi fatti, ciascuno con un ID, e scrive i testi.
4. Un validatore blocca i testi che citano ID inesistenti oppure minuti, giocatori o numeri assenti dai fatti citati.
5. Una persona approva. Solo i contenuti con `reviewed: true` entrano nella versione pubblicata.

### Regole per il prompt

- Ogni frase cita almeno un ID in `factIds`.
- Le intenzioni dell'allenatore sono sempre interpretazioni, salvo fonte esplicita.
- Se i fatti non bastano, restituisci "dato non disponibile".
- Frasi brevi e nessuna citazione inventata.

Usa l'API di Anthropic solo negli script. Chiave e modello stanno in `.env` (`ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL`), che non va mai committato. Fornisci un `.env.example`.

## Tecnologia

- React, TypeScript e Vite, come web app installabile (PWA)
- SVG per il campo e le animazioni
- Script di preparazione dati in TypeScript
- Zod per validare i JSON
- Vitest per i test unitari e Playwright per il percorso principale
- Nessun backend nella prima versione: solo file JSON statici

## Struttura

```text
src/
  components/     componenti dell'interfaccia
  screens/        le cinque schermate
  pitch/          campo, coordinate e animazioni
  schema/         schemi Zod e tipi
scripts/
  fetch.ts        scarica i dati grezzi
  facts.ts        calcola i fatti
  explain.ts      genera i testi
  validate.ts     controlla i testi
data/raw/         dati originali, non committati
public/matches/   JSON finali usati dall'app
tests/
```

## Modello dati

```ts
type Level = "fan" | "coach";

interface Fact {
  id: string;
  type: string;
  period: number;
  minute: number;
  teamId: number;
  playerIds: number[];
  values: Record<string, string | number | boolean>;
  sourceEventIds: string[];
}

interface Statement {
  text: string;
  kind: "fact" | "interpretation";
  factIds: string[];
}

interface TeamAnalysis {
  teamId: number;
  startingFormation: string;
  gamePlan: Record<Level, Statement[]>;
}

interface Frame {
  timeMs: number;
  ball: { x: number; y: number };
  players: {
    playerId?: number;
    teamId: number;
    x: number;
    y: number;
    estimated: boolean;
  }[];
}

interface KeyMoment {
  id: string;
  period: number;
  minute: number;
  title: string;
  score: { home: number; away: number };
  // Prima chiave: teamId, per "Cambia lato"
  explanations: Record<string, Record<Level, Statement[]>>;
  frames: Frame[];
}

interface MatchAnalysis {
  matchId: number;
  competition: string;
  date: string;
  homeTeam: { id: number; name: string };
  awayTeam: { id: number; name: string };
  teams: TeamAnalysis[];
  moments: KeyMoment[];
  facts: Fact[];
  reviewed: boolean;
}
```

## Design

- Prima il telefono: tutto deve funzionare a 360 px di larghezza e con una mano.
- Il campo è il protagonista; i testi restano brevi.
- Squadre distinguibili anche senza colore, per esempio con forme o bordi diversi.
- Rispetta `prefers-reduced-motion` e offri la modalità passo passo.
- Non usare loghi ufficiali, stemmi o foto dei giocatori.

## Fasi

### 1. Dati

Scarica la partita, valida i file e calcola i fatti.

**Fatta quando:** marcatori, minuti, formazioni e sostituzioni coincidono con i dati originali e i test passano.

### 2. Lavagna

Costruisci il campo SVG e anima un gol.

**Fatta quando:** l'animazione è corretta per entrambe le direzioni d'attacco e le posizioni stimate sono riconoscibili.

### 3. App

Costruisci le cinque schermate con testi provvisori chiaramente segnalati.

**Fatta quando:** si arriva dalla scelta della partita alla lavagna su un telefono da 360 px.

### 4. Spiegazioni

Aggiungi generazione, validatore e revisione.

**Fatta quando:** il validatore blocca un testo con un minuto falso e ogni frase pubblicata rimanda ai suoi fatti.

### 5. Rifinitura

Completa accessibilità, uso offline, attribuzione e test del percorso principale.

**Fatta quando:** tutti i test passano e l'app si apre offline dopo la prima visita.

## Comandi da predisporre

```bash
npm install
npm run dev
npm run data:fetch
npm run data:facts
npm run data:explain
npm run data:validate
npm test
npm run build
```
