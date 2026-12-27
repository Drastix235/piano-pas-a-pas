'use strict';
/* Joueurs simulés : le niveau estimé doit rejoindre le vrai, et les propositions rester jouables. */
require('./lib_env.js')(); let bad = 0; const h = { f: Array(10).fill(0), m: Array(10).fill(0), d: Array(10).fill(0) }; for (const s of SONGS) for (const k of 'fmd') h[k][Arrange.level(Arrange.info(s, k).diff) - 1]++; for (const k in h) console.log(k, 'par niveau 1..10 :', h[k].join(' '));
for (const real of [6, 12, 25, 40, 55, 70]) {
  const p = Skill.fresh(real < 10 ? 5 : 15), hist = {}; let now = Date.now(), log = [], ok = 0, N = 40;
  for (let i = 0; i < N; i++) {
    const r = Skill.recommend(p, SONGS, hist, { now })[0], x = real - Skill.effective(r.a, { hands: r.hands }), acc = Math.max(0, Math.min(1, 1 / (1 + Math.exp(-(x / 7 + 1.4))) + (Math.random() - .5) * .12));
    Skill.update(p, r.a, { acc, speed: 1, hands: r.hands, mode: 'flow', handL: acc, handR: acc }); const q = hist[r.a.id] ||= { best: 0 }; q.best = Math.max(q.best, acc); q.last = now; now += 864e5 / 2; if (i >= 15) ok += acc > .6 && acc < .97; if (i % 13 === 0) log.push(`${r.s.t} ${r.a.kind}${r.hands} ${Math.round(acc * 100)} %`);
  }
  if (ok < 18) bad++; console.log(`joueur ${real} -> estimé ${p.g.toFixed(1)}, propositions bien dosées ${ok}/${N - 15} | ${log.join(' | ')}`);
}
process.exitCode = bad ? 1 : 0;
