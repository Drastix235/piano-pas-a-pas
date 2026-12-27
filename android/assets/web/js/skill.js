'use strict';
/* Profil du joueur : un niveau de 0 à 100 par compétence, sur la même échelle que la difficulté des morceaux.
   Le niveau et les prévisions viennent du réseau de neurones de brain.js. La formule (formula, rule) sert de secours et de point de comparaison. */
const Skill = (() => {
  const DIMS = { agilite: 'Agilité', lecture: 'Lecture', rythme: 'Rythme', accords: 'Accords', deuxmains: 'Deux mains' };
  const fresh = (lvl = 6) => ({ g: lvl, d: { agilite: lvl, lecture: lvl, rythme: lvl, accords: lvl * .7, deuxmains: lvl * .6 }, n: 0, start: lvl, mem: [] });
  const sig = x => 1 / (1 + Math.exp(-x));

  /** Difficulté ressentie selon la vitesse, les mains jouées et le mode. */
  function effective(a, { speed = 1, hands = 'RL', mode = 'flow' } = {}) {
    let d = a.diff * (.5 + .5 * Math.min(1.2, speed));
    if (a.hasL && a.hasR && hands !== 'RL') d *= .62;
    if (mode === 'wait') d *= .8;
    return d;
  }
  /** Niveau du joueur face à CE morceau : ses compétences pondérées par ce que le morceau demande. */
  function against(p, a) {
    let w = 0, s = 0;
    for (const k in a.dims) { const x = a.dims[k] ** 1.5; w += x; s += x * p.d[k]; }
    return .5 * p.g + .5 * (w ? s / w : p.g);
  }
  /** Score attendu (0 à 1). À niveau égal : environ 80 %. */
  const formula = (p, a, o) => sig((against(p, a) - effective(a, o)) / 7 + 1.4);

  const predict = (p, a, o) => Brain.on ? Brain.predict(p, a, o) : formula(p, a, o);

  /** Après un passage : l'IA relit le résultat et réévalue le joueur. r = { acc, speed, hands, mode, part, handL, handR } */
  function update(p, a, r) {
    if (!Brain.on) return rule(p, a, r);
    if ((r.part ?? 1) < .1) return { before: p.g, after: p.g, expected: predict(p, a, r) };
    const before = p.g, expected = Brain.learn(p, a, r), k = p.n < 6 ? 1 : .6, l = Brain.levels(p); p.g += k * (Brain.level(p) - p.g);
    for (const x in p.d) p.d[x] += k * (clamp(l[x] + (x === 'rythme' ? p.rb || 0 : 0)) - p.d[x]);
    p.n++; return { before, after: p.g, expected };
  }
  /** Le joueur dit que c'est trop dur (-1) ou trop facile (+1). */
  function nudge(p, s) { const v = s * (2 + p.g * .07); p.nudge = Math.max(-15, Math.min(15, (p.nudge || 0) + v)); p.g = clamp(p.g + v); for (const k in p.d) p.d[k] = clamp(p.d[k] + v); }

  /** r = { acc (0–1), speed, hands, mode, part (0–1 : portion jouée) } */
  function rule(p, a, r) {
    const e = formula(p, a, r), k = (p.n < 6 ? 16 : p.n < 20 ? 9 : 5.5) * Math.min(1, .25 + (r.part ?? 1));
    let step = k * (r.acc - e);
    if (step > 0) step *= Math.max(.12, Math.min(1, 1 - (against(p, a) - effective(a, r) - 4) / 22));   // un morceau trop facile fait peu progresser
    const max = Math.max(...Object.values(a.dims), 1), before = p.g;
    p.g = clamp(p.g + step);
    for (const x in p.d) {
      const w = a.dims[x] / max;
      if (w > .15) p.d[x] = clamp(p.d[x] + step * (.35 + .75 * w) * (step > 0 && p.d[x] > a.dims[x] * 1.3 + 12 ? .25 : 1));
    }
    p.n++;
    return { before, after: p.g, expected: e };
  }
  const clamp = v => Math.max(1, Math.min(100, v));

  /** Vitesse conseillée pour viser environ 85 % de réussite. */
  function speedFor(p, a, o = {}) {
    for (let s = 100; s >= 40; s -= 5) if (predict(p, a, { ...o, speed: s / 100 }) >= .78) return s / 100;
    return .4;
  }

  /** Choisit la version de chaque morceau la mieux adaptée, puis classe les morceaux. */
  function recommend(p, songs, hist, { likes = [], n = 6, now = Date.now(), target = .8 } = {}) {
    const list = [];
    for (const s of songs) {
      let best = null;
      for (const k of Arrange.kinds(s)) for (const hands of k === 'f' && p.g < 18 ? ['RL', 'R'] : ['RL']) {
        const a = Arrange.info(s, k), h = hist[a.id], e = predict(p, a, { hands });
        let sc = 1 - Math.abs(e - target) * 2.4;
        if (e < .5) sc -= .5;
        if (h && h.best >= .93) sc -= .7; else if (h && h.best >= .85) sc -= .3;
        if (h && h.best < .85 && now - h.last < 4 * 864e5) sc += .18;                     // finir ce qui est commencé
        if (!best || sc > best.sc) best = { s, a, e, sc, hands };
      }
      if (likes.includes(s.cat) || likes.includes(s.also)) best.sc += .22; if (/^(Exercice en huit|Danse suédoise|Étude mélodique)/.test(s.t)) best.sc -= .25; if (a_long(best.a)) best.sc -= .1;
      const last = Math.max(0, ...Arrange.kinds(s).map(k => hist[s.id + ':' + k]?.last || 0));
      if (now - last < 36e5 * 20) best.sc -= .3;
      best.sc += (hash(s.id + new Date(now).toDateString()) % 100) / 700;                   // un peu de variété chaque jour
      list.push(best);
    }
    list.sort((x, y) => y.sc - x.sc);
    const out = [], cats = {};
    for (const x of list) { const c = x.s.cat; if ((cats[c] || 0) >= Math.ceil(n / 2)) continue; cats[c] = (cats[c] || 0) + 1; out.push(x); if (out.length === n) break; }
    return out;
  }
  const a_long = a => a.secs > 420;
  const hash = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
  const weakest = p => Object.keys(DIMS).reduce((a, b) => p.d[b] < p.d[a] ? b : a);
  const title = g => ['Premiers pas', 'Débutant', 'Débutant confirmé', 'Amateur', 'Amateur confirmé', 'Intermédiaire', 'Intermédiaire confirmé', 'Avancé', 'Très avancé', 'Virtuose'][Arrange.level(g) - 1];
  return { DIMS, fresh, effective, predict, update, nudge, formula, rule, speedFor, recommend, weakest, title, hash, against };
})();
if (typeof module !== 'undefined') module.exports = Skill;
