'use strict';
/* L'IA de niveau contre l'ancienne formule, sur des pianistes jamais vus à l'entraînement. */
require('./lib_env.js')(); const S = require('./sim_players.js'), cards = SONGS.flatMap(s => ['f', 'm', 'd'].map(k => Arrange.info(s, k))); let bad = 0;
const T = 40, avg = a => a.reduce((x, y) => x + y, 0) / a.length;
for (const [name, tweak] of [['pianistes ordinaires', () => 0], ['plus irréguliers que prévu', z => { z.noise *= 2; z.day *= 2; }], ['globalement plus forts que prévu', z => { z.b += .9; }], ['globalement plus faibles que prévu', z => { z.b -= .9; }]]) {
  const r = S.rng(777), E = { ia: [], fixe: [], formule: [] }, late = { ia: [], fixe: [], formule: [] }; let hand = 0, hn = 0;
  for (let i = 0; i < 150; i++) {
    const z = S.player(r); tweak(z); const p = Skill.fresh(z.start), q = Skill.fresh(z.start); let last;
    for (let t = 0; t < T; t++) {
      const [b, o] = S.choose(z, r, cards), y = S.truth(z, b, o), fit = p.fit, v = { ia: Skill.predict(p, b, o), formule: Skill.formula(q, b, o) }; p.fit = 0; v.fixe = Skill.predict(p, b, o); p.fit = fit;
      for (const k in v) { E[k].push(Math.abs(v[k] - y)); if (t >= 10) late[k].push(Math.abs(v[k] - y)); }
      const [a, w] = S.choose(z, r, cards, last), res = S.play(z, a, w); last = a; Skill.update(p, a, res); Skill.rule(q, a, res);
    }
    if (Math.abs(z.hand) > 7) { const a = cards.find(c => c.hasL && c.hasR && Math.abs(c.diff - z.g) < 6); if (a) { hn++; hand += (Skill.predict(p, a, { hands: 'R' }) > Skill.predict(p, a, { hands: 'L' })) === z.hand > 0; } }
  }
  const f = o => Object.entries(o).map(([k, v]) => `${k} ${(100 * avg(v)).toFixed(1)}`).join(', '); console.log(`${name} : erreur en points ${f(E)} | après 10 passages ${f(late)} | main faible trouvée ${hand}/${hn}`);
  if (avg(late.ia) >= avg(late.formule)) bad++;
}
/* plus dur ou plus vite ne doit jamais être jugé plus facile */
{ const p = Skill.fresh(30), a = cards[50]; let u = 1; for (let d = 5; d < 95; d += 5) { const e = Skill.predict(p, { ...a, diff: d }, {}); if (e > u) bad++; u = e; } u = 1; for (let s = .4; s <= 1.2; s += .05) { const e = Skill.predict(p, a, { speed: s }); if (e > u + 1e-6) bad++; u = e; } }
console.log(bad ? bad + ' problèmes' : 'OK'); process.exitCode = bad ? 1 : 0;
