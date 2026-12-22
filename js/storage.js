// Progressi e opzioni: restano solo in questo browser (localStorage).
import { LEVELS } from './levels.js';

const KEY = 'carzysoccer-v1';
const media = (q) => globalThis.matchMedia?.(q).matches ?? false;

const defaults = () => ({
  levels: {}, serie: { record: 0, goals: 0 }, beaten: [], skin: 'classico', trail: null, slippers: false,
  opt: { mode: 'trascina', scan: 1.2, assist: false, calmTime: false, frozen: false, reduced: media('(prefers-reduced-motion: reduce)'), contrast: media('(prefers-contrast: more)'), sfx: 80, crowd: 50, music: 25, captions: true, vibrate: true, mute: false },
});

export let saveWorks = true;
export const data = defaults();

export function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    if (raw && typeof raw === 'object') {
      const base = defaults();
      Object.assign(data, base, raw, { opt: { ...base.opt, ...raw.opt }, serie: { ...base.serie, ...raw.serie } });
    }
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch { saveWorks = false; }
}
export function save() { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { saveWorks = false; } }
export function wipe() { const { opt } = data; Object.assign(data, defaults(), { opt }); save(); }

export const levelState = (id) => data.levels[id] ?? { best: 0, got: false, lucky: false, fails: 0, skipped: false };
export const unlocked = (id) => id === 1 || levelState(id - 1).got || levelState(id - 1).skipped || levelState(id).got;
export const nextLevel = () => LEVELS.find((l) => !levelState(l.id).got && !levelState(l.id).skipped) ?? LEVELS.find((l) => !levelState(l.id).got) ?? LEVELS.find((l) => !levelState(l.id).lucky) ?? LEVELS[0];
export const stats = () => ({
  got: LEVELS.filter((l) => levelState(l.id).got).length,
  lucky: LEVELS.filter((l) => levelState(l.id).lucky).length,
  bestStreakGoals: data.serie.goals, beaten: data.beaten,
});
