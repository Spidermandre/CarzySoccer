# Carzy Soccer

Rigori e punizioni in un campionato di cartapesta. Portieri coi baffi, polpette che rotolano davanti alla porta, barriere di popcorn e una finale sulla luna. Ogni livello vinto è una figurina da attaccare all'album.

![Le figurine da collezionare](img/anteprima.webp)

## Si gioca così

| | Mira | Tira | Effetto | Annulla |
|---|---|---|---|---|
| **Mouse** | muovi il mouse | tieni premuto, rilascia nel verde | spostati di lato mentre tieni premuto | trascina in giù, tasto destro o Esc |
| **Dita** | trascina sul campo | tieni il pallone, rilascia nel verde | spostati di lato mentre lo tieni | trascina in giù |
| **Tastiera** | frecce o WASD (Maiusc: passi fini) | tieni Spazio, rilascia nel verde | destra e sinistra mentre tieni Spazio | Esc |

Esc o P: pausa. M: silenzia. Nella sfida ai rigori si para: scegli una delle sei zone col clic, col dito o con le frecce.

## Cosa c'è

- **Album**: 12 livelli in 4 mondi. Raggiungi l'obiettivo e la figurina è tua; a segno pieno diventa luccicante.
- **Serie infinita**: tre errori e si va a casa. Più segni, più succedono cose strane.
- **Sfida ai rigori**: cinque a testa contro tre avversari. Uno lo tiri, uno lo pari.
- **7 premi** solo estetici: palloni, una scia di fuoco e i guanti-ciabatta.

## Per tutti

In **Opzioni** trovi:

- **Pulsanti**: si gioca con cursori e bottoni, senza trascinare. Funziona con i lettori di schermo.
- **Un tasto**: le scelte scorrono da sole, basta Spazio o un tocco. Si può aprire già così aggiungendo `?modo=untasto` all'indirizzo.
- Aiuto al tiro, nessun limite di tempo, ostacoli fermi, movimento ridotto, contrasto elevato, sottotitoli dei suoni. Nessuna di queste toglie premi.

## Privacy

Nessun account, nessun server, nessun cookie, nessun tracciamento, nessuna risorsa caricata da altri siti. I progressi restano nel tuo browser: se ne cancelli i dati, spariscono.

## Pubblicarlo gratis con GitHub Pages

1. Nel repo apri **Settings**, poi **Pages**.
2. In **Source** scegli **Deploy from a branch**.
3. Scegli il branch `main`, cartella `/ (root)`, e premi **Save**.
4. Dopo un paio di minuti il gioco è su `https://spidermandre.github.io/CarzySoccer/`.

Su iPhone: apri il link in Safari, **Condividi**, **Aggiungi a schermata Home**. Si apre a tutto schermo come un'app.

Con un account GitHub gratuito, Pages funziona solo se il repo è pubblico. Qui dentro non ci sono chiavi né dati personali.

## Per chi ci mette le mani

Niente da compilare: sono file statici con [Three.js](https://threejs.org) incluso. Serve solo Node per provarlo in locale.

```bash
npm start
```

| Cartella | Cosa contiene |
|---|---|
| `js/levels.js` | tutti i livelli, gli avversari e i premi, come semplici dati |
| `js/physics.js` | pallone, barriera, portiere, pali |
| `js/game.js` | turni, punteggi, regole |
| `js/input.js`, `js/ui.js` | comandi, schermate, annunci vocali |
| `js/gfx/` | mondi, personaggi, camera, effetti |
| `tests/` | prove automatiche e stima della difficoltà |

Prove della fisica e difficoltà di ogni livello:

```bash
npm test
```

```bash
npm run bilanciamento
```

Le prove nel browser (`node tests/e2e.mjs`) e le foto delle figurine (`node tools/figurine.mjs`) richiedono Playwright.

## Licenze

Three.js: MIT. Caratteri Shrikhand e Familjen Grotesk: SIL Open Font License. I testi delle licenze sono in `vendor/three` e `fonts`. Personaggi, suoni e squadre sono inventati e generati dal codice.
