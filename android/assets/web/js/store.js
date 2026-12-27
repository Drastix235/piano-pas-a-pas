'use strict';
const Store = (() => {
  const KEY = 'ppp1';
  const def = () => ({ v: 2, ready: false, skill: Skill.fresh(), likes: [], goal: 10, hist: {}, days: {}, lessons: {}, notes: {}, user: [], recs: [], badges: {}, xp: 0,
    set: { input: 'mic', names: 'fr', showNames: true, fingers: true, keys: 'all', view: 'fall', assist: true, metro: false, accomp: true, hint: true, sens: 1, tune: 0, vol: .8, lat: { mic: 60, midi: 5, touch: 0 }, echo: true, level: 'f', hands: 'RL', mode: 'back' } });
  let d;
  try { d = JSON.parse(localStorage.getItem(KEY)); } catch (e) { }
  const b = def(); d = d ? { ...b, ...d, set: { ...b.set, ...d.set, lat: { ...b.set.lat, ...(d.set || {}).lat } } } : b;
  if (d.v < 2) {                                                                   // passage de la version 1 : trois niveaux et nouvelle vue
    const K = { mel: 'f', bas: 'f', acc: 'm', pat: 'd', orig: 'd' }, h = {}; for (const id in d.hist) { const [s, k] = id.split(':'), n = s + ':' + (K[k] || k), o = h[n], x = d.hist[id]; h[n] = o ? { ...x, best: Math.max(o.best, x.best), stars: Math.max(o.stars, x.stars), n: o.n + x.n, last: Math.max(o.last, x.last) } : x; h[n].steps = {}; h[n].bars = {}; }
    d.hist = h; d.set.view = 'fall'; d.v = 2;
    d.user = d.user.map(s => { const a = s.arr && (s.arr.orig || s.arr.bas || s.arr.mel); if (!a) return s; const q = t => a.notes.filter(n => n.h === t).map(n => [n.t, n.d, n.m]), n = a.bars.length - 1; return { id: s.id, t: s.t, by: s.by, cat: 'perso', user: true, key: a.key, m: a.meter, bpm: s.bpm, bl: [[a.barLen, n]], raw: { R: q('R'), L: q('L') } }; });
  }
  let tm;
  const flush = () => { clearTimeout(tm); tm = 0; try { localStorage.setItem(KEY, JSON.stringify(d, (k, v) => k === '_base' ? undefined : v)); } catch (e) { App.toast('Mémoire pleine : supprime un morceau importé.'); } };
  const day = (t = Date.now()) => { const x = new Date(t); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
  return {
    d, day, flush, save() { if (!tm) tm = setTimeout(flush, 400); },
    today() { return d.days[day()] ||= { s: 0, xp: 0, n: 0 }; },
    streak() { let k = 0, t = new Date(); if (!(d.days[day(+t)]?.s >= 60)) t.setDate(t.getDate() - 1); while (d.days[day(+t)]?.s >= 60) { k++; t.setDate(t.getDate() - 1); } return k; },
    reset() { localStorage.removeItem(KEY); location.reload(); },
  };
})();
