# Dati: licenza e attribuzione

Fonte: StatsBomb Open Data, https://github.com/statsbomb/open-data
Testo di riferimento: `LICENSE.pdf` (StatsBomb Public Data User Agreement, aggiornato l'8 settembre 2023) e `README.md` del repository. Letti il 23 dicembre 2026.
Questo è un riassunto, non un parere legale.

## Ostacoli a un uso commerciale (bloccanti)

- **1.2.2:** vietato sfruttare commercialmente i dati **o qualsiasi analisi derivata**.
- **1.2.1:** vietato modificare, distorcere, distribuire, riprodurre, vendere o fornire i dati a terzi.
- **7:** ogni altro sfruttamento richiede il consenso scritto preventivo di StatsBomb.
- **1.1:** il servizio è concesso per ricerca, analisi e condivisione della comprensione del gioco.

Conseguenza: per un'app a pagamento, con pubblicità o di supporto a un'attività serve un accordo scritto con StatsBomb.

## Da chiarire anche per un uso gratuito

L'app pubblicherebbe file JSON derivati (posizioni, eventi, statistiche). La clausola 1.2.1 può comprenderli.
L'accordo permette di condividere "analisi e conclusioni", non dice se questo include coordinate ed eventi.
Prima di pubblicare l'app va chiesto a StatsBomb.

Fino alla risposta, `data/raw/` e `data/facts/` non vengono committati (il repository è pubblico).

## Invio a un servizio di AI

`npm run data:explain` invia all'API di Anthropic fatti derivati (nomi, minuti, conteggi), non i file originali.
La clausola 1.2.1 vieta di fornire i dati a terzi: anche questo punto va chiesto a StatsBomb.

## Obblighi

- Indicare **StatsBomb** come fonte in ogni analisi pubblicata.
- Mostrare il **logo StatsBomb** (README e clausola 1.4), preso dal loro Media Pack: https://statsbomb.com/media-pack/
- StatsBomb chiede di registrarsi (nome ed email) prima dell'uso: https://www.statsbomb.com/resource-centre (clausole iniziali e 2.2). Da fare a cura del titolare del progetto.
- Non pubblicare materiale diffamatorio o dannoso per persone o organizzazioni (1.2.4).
- Non presentare le nostre conclusioni come opinioni di StatsBomb.

## Altre condizioni

- Dati forniti "così come sono", senza garanzie di accuratezza o completezza (3.2, 3.4).
- StatsBomb può sospendere il servizio in qualsiasi momento (2.1, 6.1).
- Legge di Inghilterra e Galles (9).

## Nota sul design

"Non usare loghi ufficiali" (specifica) riguarda squadre e competizioni. Il logo StatsBomb è invece richiesto dalla licenza e andrà mostrato nella schermata di attribuzione (fase 5).

## Attribuzione nell'app

La fonte è scritta in fondo a ogni schermata. **Manca il logo**: scaricalo dal Media Pack e salvalo come
`public/statsbomb-logo.png`; compare da solo alla build successiva. Non pubblicare senza.

## Coordinate

Campo 120 x 80, origine in alto a sinistra, y verso il basso (documento "Open Data Events", appendice 2).
L'appendice non dichiara a parole la direzione d'attacco: nei dati di questa partita ogni squadra attacca verso x = 120 in tutti i periodi, e un test lo verifica.
La normalizzazione è in `src/pitch/coordinates.ts`.
