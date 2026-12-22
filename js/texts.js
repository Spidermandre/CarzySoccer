// Tutti i testi variabili del gioco.
export const OUTCOME = {
  gol: ['Gol!', 'Dentro, e senza bussare!', 'Il portiere saluta!'],
  parata: ['Parata!', 'Parata. Che antipatico.', 'Parata: aveva studiato.'],
  palo: ['Palo!', 'Palo. Il legno ringrazia.', 'Palo, di un pelo!'],
  fuori: ['Fuori!', 'Fuori. Avvisate il parcheggio.', 'Fuori: bella idea, porta sbagliata.'],
  barriera: ['Barriera!', 'Barriera. Qualcuno si è fatto male.', 'Barriera: erano lì apposta.'],
  ostacolo: ['Polpetta!', 'Polpetta. Al sugo, pare.', 'Polpetta: passava di lì.'],
  bersaglio: ['Centro!', 'Centro, da fiera di paese!', 'Centro perfetto!'],
  mancato: ['Gol, ma non vale!', 'Gol, ma il bersaglio era altrove.', 'Gol! Il bersaglio però sbadiglia.'],
  miaParata: ['Parata!', 'Parata, con che riflessi!', 'Parata da album!'],
  subito: ['Gol loro.', 'Gol loro. Di là, era.', 'Gol loro. Capita ai migliori.'],
  loroFuori: ['Fuori!', 'Fuori. Ringrazia e basta.', 'Fuori: li hai ipnotizzati.'],
};

const last = {}, seen = {};
export function outcomeText(kind, calm) {
  const v = OUTCOME[kind];
  if (!seen[kind] || calm) { seen[kind] = true; last[kind] = 0; return v[0]; }
  let i; do i = Math.floor(Math.random() * v.length); while (i === last[kind]);
  last[kind] = i;
  return v[i];
}

export const ADVICE = {
  fuori: 'Meno potenza: il cerchio si stringe', barriera: 'Aggira la barriera con l’effetto', parata: 'Cambia angolo, ti ha capito',
  palo: 'Mira un po’ più dentro', ostacolo: 'Aspetta il varco', mancato: 'Mira al bersaglio',
};

const side = (x, w = 1.1) => (x < -w ? 'a sinistra' : x > w ? 'a destra' : 'al centro');
const height = (y) => (y > 1.6 ? 'in alto' : y < 0.8 ? 'in basso' : 'a mezza altezza');
export const place = (x, y) => `${height(y)} ${side(x)}`;
const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;
export const count = plural;

export function aimText(cfg, aim, power, curl) {
  const W = 3.66 * cfg.goalScale, H = 2.44 * cfg.goalScale;
  const where = Math.abs(aim[0]) > W ? `Mira fuori dalla porta, ${aim[0] < 0 ? 'a sinistra' : 'a destra'}.` : aim[1] > H ? 'Mira fuori dalla porta, troppo alta.' : `Mira ${place(...aim)}.`;
  const c = Math.round(Math.abs(curl) * 100);
  return `${where} Potenza ${Math.round(power * 100)} per cento.${c ? ` Effetto ${curl < 0 ? 'a sinistra' : 'a destra'} ${c} per cento.` : ''}`;
}

export function sceneText(cfg) {
  const s = [];
  if (cfg.type === 'rigore') s.push('Rigore.');
  else s.push(`Punizione da ${Math.round(Math.hypot(...cfg.ball))} metri${Math.abs(cfg.ball[0]) > 1 ? `, spostata ${side(cfg.ball[0])}` : ''}.`);
  if (cfg.wall) s.push(`Barriera di ${cfg.wall.n} uomini${cfg.wall.side ? `, copre il lato ${cfg.wall.side < 0 ? 'sinistro' : 'destro'}` : ''}${cfg.wall.jump ? ', e salta' : ''}.`);
  if (cfg.wind) s.push(`${windText(cfg.wind)}.`);
  if (!cfg.keeper) s.push('Porta senza portiere.');
  else if (cfg.keeper.scale > 1.2) s.push('Portiere gigante e lento.');
  if (cfg.obstacles.length) s.push(`${plural(cfg.obstacles.length, 'polpetta rotola', 'polpette rotolano')} davanti alla porta.`);
  cfg.targets.forEach((t, i) => s.push(`Bersaglio${cfg.targets.length > 1 ? ` ${i + 1}` : ''}: ${t.amp ? 'si muove' : place(t.x, t.y)}.`));
  if (cfg.g < 5) s.push('Gravità lunare.');
  return s.join(' ');
}
export const windText = (w) => `Vento ${Math.abs(w) >= 7 ? 'forte' : 'leggero'} verso ${w < 0 ? 'sinistra' : 'destra'}`;

export function outcomeDetail(shot, kind) {
  const [x, y] = shot.crossed ?? [shot.arrival.x, shot.arrival.y];
  if (kind === 'gol' || kind === 'bersaglio' || kind === 'mancato') return `${place(x, y)}`;
  if (kind === 'fuori') {
    const over = y - shot.H, wide = Math.abs(x) - shot.W / 2;
    if (over > 0 && over > wide) return `alto di ${over < 0.4 ? 'poco' : `${over.toFixed(1).replace('.', ',')} metri`}`;
    if (wide > 0) return `largo ${x < 0 ? 'a sinistra' : 'a destra'}`;
  }
  if (kind === 'parata') return `il portiere si è tuffato ${side(shot.keeper.tgt[0])}`;
  return '';
}
