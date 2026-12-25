'use strict';
const Store = (() => {
  const KEY = 'ppp1';
  const def = () => ({ v: 1, ready: false, skill: Skill.fresh(), likes: [], goal: 10, hist: {}, days: {}, lessons: {}, notes: {}, user: [], recs: [], badges: {}, xp: 0,
    set: { input: 'mic', names: 'fr', showNames: true, fingers: true, keys: 'all', view: 'both', assist: true, metro: false, accomp: true, hint: true, sens: 1, tune: 0, vol: .8, lat: { mic: 60, midi: 5, touch: 0 }, theme: 'auto', echo: true } });
  let d;
  try { d = JSON.parse(localStorage.getItem(KEY)); } catch (e) { }
  const b = def(); d = d ? { ...b, ...d, set: { ...b.set, ...d.set, lat: { ...b.set.lat, ...(d.set || {}).lat } } } : b;
  let tm;
  const flush = () => { clearTimeout(tm); tm = 0; try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { App.toast('Mémoire pleine : supprime un morceau importé.'); } };
  const day = (t = Date.now()) => { const x = new Date(t); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
  return {
    d, day, flush, save() { if (!tm) tm = setTimeout(flush, 400); },
    today() { return d.days[day()] ||= { s: 0, xp: 0, n: 0 }; },
    streak() { let k = 0, t = new Date(); if (!(d.days[day(+t)]?.s >= 60)) t.setDate(t.getDate() - 1); while (d.days[day(+t)]?.s >= 60) { k++; t.setDate(t.getDate() - 1); } return k; },
    reset() { localStorage.removeItem(KEY); location.reload(); },
  };
})();
