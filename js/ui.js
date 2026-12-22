// Schermate, HUD, finestre e annunci per lettori di schermo.
import { LEVELS, PAGES, RIVALS, REWARDS } from './levels.js';
import { data, save, wipe, levelState, unlocked, nextLevel, stats, saveWorks } from './storage.js';
import { windText, count } from './texts.js';
import * as audio from './audio.js';

export const $ = (id) => document.getElementById(id);
export function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v);
  }
  e.append(...kids.filter((k) => k !== null && k !== undefined));
  return e;
}
const portrait = (l, alt = '') => el('img', { src: `img/figurine/${String(l.id).padStart(2, '0')}.webp`, alt, width: 360, height: 480, loading: 'lazy', decoding: 'async' });
const sticker = (l, state, cls = '') => el('div', { class: `figurina ${state.lucky ? 'luccicante' : ''} ${cls}` }, portrait(l), el('p', { class: 'targhetta' }, el('b', {}, String(l.id)), l.keeperName));

const NS = 'http://www.w3.org/2000/svg';
function windIcon() { const s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path'); s.setAttribute('viewBox', '0 0 26 20'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', 'M2 10H23M15 3l8 7-8 7'); s.append(p); return s; }

export class UI {
  constructor() { this.input = matchMedia('(pointer: coarse)').matches ? 'touch' : 'mouse'; }

  attach(game, hooks) {
    this.game = game; this.hooks = hooks;
    $('gioca').onclick = () => this.play(nextLevel().id);
    $('vai-album').onclick = () => this.show('album');
    $('chiudi-album').onclick = () => this.show('home');
    $('vai-serie').onclick = () => game.startEndless();
    $('vai-sfida').onclick = () => this.openRivals();
    $('vai-opzioni').onclick = () => this.openOptions(false);
    $('pausa').onclick = () => this.pause();
    $('muto').onclick = () => { data.opt.mute = !data.opt.mute; save(); this.applyOptions(); };
    $('riprendi').onclick = () => $('d-opzioni').close();
    $('ricomincia').onclick = () => { this.leaving = true; $('d-opzioni').close(); game.restart(); };
    $('esci').onclick = () => { this.leaving = true; $('d-opzioni').close(); this.show(game.run?.mode === 'campagna' ? 'album' : 'home'); };
    $('chiudi-opzioni').onclick = () => $('d-opzioni').close();
    $('d-opzioni').addEventListener('close', () => this.optionsClosed());
    $('d-fine').addEventListener('cancel', (e) => { e.preventDefault(); this.leaveEnd(); });
    $('cancella').onclick = () => { $('conferma').hidden = false; $('cancella').hidden = true; $('cancella-no').focus(); };
    const back = () => { $('conferma').hidden = true; $('cancella').hidden = false; };
    $('cancella-no').onclick = () => { back(); $('cancella').focus(); };
    $('cancella-si').onclick = () => { wipe(); back(); this.refreshHome(); this.buildAlbum(); this.say('Progressi cancellati.'); $('cancella').focus(); };
    document.querySelectorAll('[data-chiudi]').forEach((b) => { b.onclick = () => b.closest('dialog').close(); });
    $('salta').onclick = () => { this.setMode('pulsanti'); this.play(nextLevel().id); };
    audio.setCaption((t) => { if (!data.opt.captions || !game.playing) return; $('sottotitolo').textContent = t; clearTimeout(this.capT); this.capT = setTimeout(() => { $('sottotitolo').textContent = ''; }, 2000); });
    this.buildOptions(); this.applyOptions();
  }

  // ---------- Annunci ----------
  say(t) { clearTimeout(this.sayT); this.sayT = null; $('annunci').textContent = t; }
  sayLater(f) { clearTimeout(this.sayT); this.sayT = setTimeout(() => { $('annunci').textContent = f(); }, 500); }
  alert(t) { clearTimeout(this.sayT); $('esito').textContent = ''; requestAnimationFrame(() => { $('esito').textContent = t; }); }

  // ---------- Schermate ----------
  show(name) {
    for (const s of ['home', 'album', 'gioco']) $(`s-${s}`).hidden = s !== name;
    document.body.dataset.schermo = name;
    const where = name === 'gioco' ? $('campo') : $('vetrina');
    if ($('palco').parentElement !== where) where.prepend($('palco'));
    if (name === 'home') { this.refreshHome(); this.game.showcase(); $('titolo').focus({ preventScroll: true }); scrollTo(0, 0); }
    if (name === 'album') {
      this.game.showcase(); this.buildAlbum(); $('t-album').focus({ preventScroll: true });
      const id = this.game.lastLevel; if (id) document.querySelector(`[data-livello="${id}"]`)?.scrollIntoView({ block: 'center' }); else scrollTo(0, 0);
    }
    this.hooks.resize();
  }

  refreshHome() {
    const s = stats(), l = nextLevel(), started = Object.keys(data.levels).length > 0;
    $('gioca').textContent = started ? 'Continua' : 'Gioca';
    $('prossimo').textContent = !saveWorks ? 'Qui i progressi non si salvano. Si gioca lo stesso.' : s.lucky === 12 ? 'Album tutto luccicante. Applausi.' : s.got === 12 ? 'Album finito. E adesso le luccicanti.' : `Figurina ${l.id}: ${l.name}`;
    $('conta-album').textContent = `${s.got} di ${LEVELS.length}`;
    $('record-serie').textContent = data.serie.record ? `Record ${data.serie.record}` : 'Tre vite e via';
  }

  play(id) { this.game.lastLevel = id; this.game.startLevel(id); }

  buildAlbum() {
    const s = stats();
    $('stato-album').textContent = s.got ? `${s.got} di ${LEVELS.length}${s.lucky ? `, ${count(s.lucky, 'luccicante', 'luccicanti')}` : ''}` : 'Nuovo di zecca';
    const pages = PAGES.map((p, i) => {
      const list = LEVELS.filter((l) => l.page === i);
      const sec = el('section', { class: 'pagina' }, el('h2', {}, p.title), el('ul', { class: 'caselle' }, ...list.map((l) => this.slot(l))));
      sec.style.setProperty('--pagina', p.color);
      return sec;
    });
    const next = REWARDS.find((r) => !r.test(s));
    const prizes = el('section', { class: 'pagina premi' }, el('h2', {}, 'Premi'), el('ul', {}, ...REWARDS.map((r) => {
      const ok = r.test(s);
      const on = r.kind === 'pallone' ? data.skin === r.id : r.kind === 'scia' ? data.trail === r.id : data.slippers;
      const b = el('button', { type: 'button', class: 'b', disabled: !ok, onclick: () => {
        if (r.kind === 'pallone') data.skin = r.id; else if (r.kind === 'scia') data.trail = data.trail ? null : r.id; else data.slippers = !data.slippers;
        save(); this.buildAlbum(); document.querySelector(`[data-premio="${r.id}"]`).focus();
      } }, r.name, el('small', {}, ok ? (on ? 'In uso' : 'Usa') : r.need));
      if (ok) b.setAttribute('aria-pressed', String(on));
      b.dataset.premio = r.id;
      return el('li', {}, b);
    })));
    if (next) prizes.querySelector('h2').after(el('p', {}, `Prossimo premio: ${next.name.toLowerCase()}. ${next.need}.`));
    prizes.querySelector('ul').before(el('br'));
    $('pagine').replaceChildren(...pages, prizes);
  }

  slot(l) {
    const st = levelState(l.id), open = unlocked(l.id), unit = l.score === 'bersagli' ? 'centri' : 'gol';
    if (st.got) {
      const b = el('button', { type: 'button', class: `casella figurina celo ${st.lucky ? 'luccicante' : ''}`, onclick: () => this.play(l.id) },
        portrait(l), el('p', { class: 'targhetta' }, el('b', {}, String(l.id)), l.name, st.lucky ? el('small', {}, el('br'), 'Luccicante') : null, el('span', { class: 'sr' }, `. ${st.lucky ? '' : 'Celo. '}Record ${st.best} ${unit}.`)));
      b.dataset.livello = l.id;
      return el('li', {}, b);
    }
    const b = el('button', { type: 'button', class: `casella manca ${open ? 'aperta' : ''}`, disabled: !open, onclick: () => this.play(l.id) },
      el('span', { class: 'numero' }, String(l.id)), el('span', {}, l.name), el('span', { class: 'nota' }, open ? `Servono ${l.goal} ${unit}` : `Prima la ${l.id - 1}`));
    b.dataset.livello = l.id;
    return el('li', {}, b);
  }

  openRivals() {
    $('rivali').replaceChildren(...RIVALS.map((r) => el('button', { type: 'button', class: 'b', onclick: () => { $('d-rivali').close(); this.game.startDuel(r.id); } }, r.name, el('small', {}, r.text + (data.beaten.includes(r.id) ? ' Già battuti.' : '')))));
    this.openDialog('d-rivali', 'r-titolo');
  }

  openDialog(id, title) {
    const d = $(id);
    if (!d.open) d.showModal();
    d.scrollTop = 0; $(title).focus({ preventScroll: true });
  }

  // ---------- Partita ----------
  openGame() {
    $('d-fine').close(); $('d-rivali').close();
    this.show('gioco');
    this.hooks.panels();
    this.tipShown = 0;
  }

  focusGame() {
    if (data.opt.mode === 'pulsanti') { if (!$('s-gioco').contains(document.activeElement) || document.activeElement === $('campo')) $('c-direzione')?.focus({ preventScroll: true }); } else if (this.game.turn !== 'para') $('campo').focus({ preventScroll: true });
  }

  turn(game, { first, note }) {
    const r = game.run;
    this.score(game);
    $('scritta').classList.remove('su');
    const w = game.cfg.wind;
    $('h-vento').hidden = !w;
    if (w) { $('h-vento').className = `striscia vento ${w < 0 ? 'sinistra' : ''}`; $('h-vento').replaceChildren(windIcon(), `Vento ${Math.abs(w)}`); $('h-vento').setAttribute('aria-label', windText(w)); }
    $('h-tempo').hidden = game.timeLeft === null;
    if (game.timeLeft !== null) this.time(game.timeLeft);
    let title = '', text = '';
    if (first && r.mode === 'campagna') { title = r.level.name; text = r.level.brief; }
    else if (first && r.mode === 'serie') { title = 'Serie infinita'; text = 'Tre errori e si torna a casa.'; }
    else if (first && r.mode === 'sfida') { title = r.rival.name; text = 'Prima tiri tu.'; }
    else if (note) { title = note; }
    else if (r.mode === 'campagna' && r.level.id === 12) { title = ['', 'La barriera salta', 'Vento solare', 'Polpetta spaziale', 'Il re balla'][r.i]; }
    $('c-titolo').textContent = title; $('c-testo').textContent = text;
    $('consegna').classList.toggle('via', !title);
    this.hint(this.tip(game));
    this.hooks.turn(game);
    this.focusGame();
  }

  hideBrief() { $('consegna').classList.add('via'); }

  tip(game) {
    if (data.opt.mode === 'untasto') return '';
    if (game.turn === 'para') return this.game.run.i < 4 ? 'Guarda da che parte pende, poi scegli dove tuffarti' : '';
    if (data.opt.mode === 'pulsanti') return '';
    const adv = game.advice();
    if (adv) return adv;
    const lv = game.run.mode === 'campagna' ? game.run.level.id : 99;
    const curl = lv === 5 || lv === 8;
    if (lv > 1 && !curl && !(game.run.i === 0 && lv < 4)) return '';
    const by = this.input;
    if (game.phase === 'carica') return curl ? 'Spostati di lato: la palla gira' : 'Rilascia nel verde';
    if (curl) return by === 'tasti' ? 'Tieni Spazio e premi destra o sinistra' : by === 'touch' ? 'Tieni il pallone e spostati di lato' : 'Tieni premuto e spostati di lato';
    if (by === 'touch') return game.aimed ? 'Tieni premuto il pallone, poi rilascia' : 'Trascina per mirare';
    if (by === 'tasti') return game.aimed ? 'Tieni premuto Spazio, poi rilascia' : 'Frecce per mirare';
    return game.aimed ? 'Tieni premuto, poi rilascia nel verde' : 'Muovi il mouse per mirare';
  }
  hint(t) { if ($('suggerimento').textContent !== t) $('suggerimento').textContent = t; }

  score(game) {
    const r = game.run, pts = $('h-punti'), dots = $('h-tiri');
    const pips = (list, total, now) => el('span', { class: 'pallini' }, ...Array.from({ length: total }, (_, i) => el('i', { class: i < list.length ? (list[i] ? 'ok' : 'no') : i === now ? 'ora' : '' })));
    if (r.mode === 'campagna') {
      const unit = r.level.score === 'bersagli' ? 'centri' : 'gol';
      pts.textContent = `${r.hits} ${unit} su ${r.level.goal}`;
      dots.replaceChildren(pips(r.results, r.level.shotsTotal, r.results.length));
      dots.setAttribute('aria-label', `Tiro ${Math.min(r.results.length + 1, 5)} di 5`);
    } else if (r.mode === 'serie') {
      pts.textContent = `${r.points} punti`;
      dots.replaceChildren('Vite', pips(Array.from({ length: Math.max(0, r.lives) }, () => true), 3, -1));
      dots.setAttribute('aria-label', `Vite: ${r.lives}`);
    } else {
      const n = Math.max(5, r.mine.length, r.theirs.length), cut = Math.max(0, n - 5);
      pts.textContent = `Tu ${game.tally(r.mine)}, loro ${game.tally(r.theirs)}`;
      const mine = r.mine.slice(cut), theirs = r.theirs.slice(cut);
      const box = el('span', { class: 'duello' }, pips(game.turn === 'para' ? theirs : mine, 5, game.turn === 'para' ? theirs.length : mine.length));
      dots.replaceChildren(game.turn === 'para' ? 'Loro' : 'Tu', box);
    }
    for (const x of [pts, dots]) x.setAttribute('role', 'group');
  }

  time(t) { const s = Math.max(0, Math.ceil(t)); if (s !== this.lastTime || $('h-tempo').textContent === '') { this.lastTime = s; $('h-tempo').textContent = `${s} s`; } }

  kicked() { $('zone').classList.add('via'); }
  flight() { this.hint(''); this.hideBrief(); $('h-tempo').hidden = true; }

  outcome(game, text, extra) {
    this.score(game);
    const s = $('scritta');
    s.replaceChildren(text, extra ? el('small', {}, extra) : '');
    s.classList.toggle('lungo', text.length > 14);
    s.classList.remove('su'); void s.offsetWidth; s.classList.add('su');
    this.hint('');
  }

  end(e) {
    const g = this.game, buttons = [];
    const b = (label, cls, fn) => buttons.push(el('button', { type: 'button', class: `b ${cls}`, onclick: fn }, label));
    let title, text, art = null;
    if (e.kind === 'campagna') {
      const st = levelState(e.level.id), unit = e.level.score === 'bersagli' ? 'centri' : 'gol';
      title = e.lucky ? 'Luccicante!' : e.won ? 'Celo!' : 'Manca!';
      const miss = e.level.goal - e.hits;
      text = e.lucky ? 'Tutti a segno. Questa non si scambia.' : e.won ? `${e.hits} ${unit} su ${e.shots}. ${e.isNew ? 'Figurina attaccata.' : 'Ce l’avevi già, ma fa sempre piacere.'}` : `Ti ${miss === 1 ? (unit === 'gol' ? 'serviva un gol' : 'serviva un centro') : `servivano ${miss} ${unit}`} in più.`;
      art = e.won ? sticker(e.level, { lucky: e.lucky || st.lucky }, 'attacca') : el('div', { class: 'manca' }, el('span', { class: 'numero' }, String(e.level.id)), el('span', {}, e.level.name));
      const nxt = LEVELS[e.level.id];
      const again = () => this.play(e.level.id);
      if (e.won) {
        if (stats().got === LEVELS.length && e.isNew) text += ' Album finito. E adesso le luccicanti.';
        else if (e.isNew && LEVELS.filter((l) => l.page === e.level.page).every((l) => levelState(l.id).got)) text += ' Pagina completa. Senza doppioni.';
        if (nxt) b('Avanti', 'primario', () => this.play(nxt.id));
        b('Rigioca', nxt ? 'secondario' : 'primario', again);
      } else {
        b('Rigioca', 'primario', again);
        if (e.canSkip) b('Salta livello', 'secondario', () => { data.levels[e.level.id] = { ...st, skipped: true }; save(); nxt ? this.play(nxt.id) : this.leaveEnd(); });
        else if (st.got && nxt) b('Avanti', 'secondario', () => this.play(nxt.id));
      }
      b('Album', 'secondario', () => this.leaveEnd());
    } else if (e.kind === 'serie') {
      title = e.record ? 'Nuovo record!' : 'Serie finita';
      text = `${e.points} punti con ${e.goals} gol.${e.record ? '' : ` Il record è ${e.best}.`}`;
      b('Rigioca', 'primario', () => g.startEndless()); b('Menu', 'secondario', () => this.leaveEnd());
    } else {
      title = e.won ? 'Hai vinto!' : 'Hai perso';
      text = `${e.a} a ${e.b} contro ${e.rival.name}.${e.won ? '' : ' Rivincita?'}`;
      b(e.won ? 'Rigioca' : 'Rivincita', 'primario', () => g.startDuel(e.rival.id));
      b('Cambia avversario', 'secondario', () => { this.leaveEnd(); this.openRivals(); }); b('Menu', 'secondario', () => this.leaveEnd());
    }
    $('f-titolo').textContent = title; $('f-testo').textContent = text;
    $('f-figurina').replaceChildren(...(art ? [art] : [])); $('f-figurina').hidden = !art;
    $('f-premio').hidden = !e.rewards.length;
    if (e.rewards.length) $('f-premio').textContent = `Nuovo premio: ${e.rewards.map((r) => r.name.toLowerCase()).join(', ')}. Lo trovi nell’album.`;
    $('f-azioni').replaceChildren(...buttons);
    this.alert(`${title} ${text}`);
    this.openDialog('d-fine', 'f-titolo');
  }

  leaveEnd() { $('d-fine').close(); this.show(this.game.run?.mode === 'campagna' ? 'album' : 'home'); }

  // ---------- Pausa e opzioni ----------
  pause() {
    if (!this.game.playing || $('d-opzioni').open) return;
    this.game.cancelCharge(); this.game.paused = true; audio.sleep();
    this.openOptions(true);
  }
  openOptions(inGame) {
    $('o-titolo').textContent = inGame ? 'Pausa' : 'Opzioni';
    $('o-pausa').hidden = !inGame; $('o-cancella').hidden = inGame; $('chiudi-opzioni').hidden = inGame;
    this.leaving = false; this.optInGame = inGame;
    this.syncOptions();
    this.openDialog('d-opzioni', 'o-titolo');
  }
  optionsClosed() {
    audio.wake();
    if (!this.optInGame) { this.optInGame = false; return; }
    this.optInGame = false; this.game.paused = false;
    if (this.leaving) return;
    this.hooks.panels();
    if (this.game.cfg) { this.game.cfg.assist = data.opt.assist; this.game.dirty = true; if (this.game.relaxed) { this.game.timeLeft = null; $('h-tempo').hidden = true; } }
    if (this.game.phase === 'mira') this.hint(this.tip(this.game));
    this.focusGame();
  }

  setMode(m) {
    data.opt.mode = m;
    if (m !== 'trascina') { data.opt.frozen = true; data.opt.calmTime = true; }
    save(); this.syncOptions(); this.applyOptions();
  }

  buildOptions() {
    const o = data.opt, rows = [];
    this.fields = {};
    const row = (key, label, input, cls = '', note = '') => {
      input.id = `opz-${key}`; this.fields[key] = input;
      rows.push(el('div', { class: `voce ${cls}` }, el('label', { htmlFor: input.id }, label), input, note ? el('small', {}, note) : null));
    };
    const change = (key, v) => { o[key] = v; save(); this.applyOptions(); };
    const select = (key, label, opts, note, fn) => row(key, label, el('select', { onchange: (e) => (fn ? fn(e.target.value) : change(key, isNaN(e.target.value) ? e.target.value : +e.target.value)) }, ...opts.map(([v, t]) => el('option', { value: v }, t))), '', note);
    const check = (key, label, note) => row(key, label, el('input', { type: 'checkbox', onchange: (e) => change(key, e.target.checked) }), '', note);
    const range = (key, label) => row(key, label, el('input', { type: 'range', min: 0, max: 100, step: 5, oninput: (e) => change(key, +e.target.value) }), 'cursore');
    select('mode', 'Modalità di tiro', [['trascina', 'Trascina'], ['pulsanti', 'Pulsanti'], ['untasto', 'Un tasto']], 'Pulsanti: cursori e bottoni, senza trascinare. Un tasto: le scelte scorrono, tocca o premi Spazio per fermarle.', (v) => this.setMode(v));
    select('scan', 'Velocità scansione', [[0.7, 'Veloce'], [1.2, 'Media'], [2, 'Lenta'], [3, 'Molto lenta']]);
    check('assist', 'Aiuto al tiro', 'Traiettoria intera e tiri più precisi. Le figurine valgono uguale.');
    check('calmTime', 'Senza fretta', 'Nessun limite di tempo.');
    check('frozen', 'Ostacoli e bersagli fermi');
    check('reduced', 'Riduci movimento');
    check('contrast', 'Contrasto elevato');
    range('sfx', 'Effetti sonori'); range('crowd', 'Pubblico'); range('music', 'Musica');
    check('captions', 'Sottotitoli dei suoni');
    if (navigator.vibrate) check('vibrate', 'Vibrazione');
    $('o-voci').replaceChildren(...rows);
    this.syncOptions();
  }
  syncOptions() {
    if (!this.fields) return;
    for (const [k, f] of Object.entries(this.fields)) if (f.type === 'checkbox') f.checked = data.opt[k]; else f.value = data.opt[k];
    this.fields.scan.closest('.voce').hidden = data.opt.mode !== 'untasto';
  }
  applyOptions() {
    const o = data.opt, c = document.documentElement.classList;
    c.toggle('calmo', o.reduced); c.toggle('contrasto', o.contrast);
    if (this.game) this.game.stage.reduced = o.reduced;
    if (this.fields) this.fields.scan.closest('.voce').hidden = o.mode !== 'untasto';
    $('muto').setAttribute('aria-pressed', String(o.mute));
    audio.setVolumes(o);
  }
}
