global.Music = require('../android/assets/web/js/music.js'); global.Arrange = require('../android/assets/web/js/arrange.js');
const S = require('../android/assets/web/js/songs.js'), K = require('../android/assets/web/js/skill.js');
const all = S.flatMap(s => Arrange.kinds(s).map(k => Arrange.get(s, k)));
for (const s of S) console.log(s.id.padEnd(15), Arrange.kinds(s).map(k => { const a = Arrange.get(s, k); return `${k}:${a.diff}(${a.key})`; }).join('  '));
const h = Array(11).fill(0); all.forEach(a => h[Arrange.level(a.diff)]++); console.log(all.length, 'versions ; par niveau 1..10 :', h.slice(1).join(' '));
for (const a of all) { // garde-fous de jouabilité
  for (const H of 'RL') { const g = {}; a.notes.filter(n => n.h === H).forEach(n => (g[Math.round(n.t * 96)] ||= []).push(n.m)); for (const t in g) { const sp = Math.max(...g[t]) - Math.min(...g[t]); if (sp > 14 || g[t].length > 5) console.log('!! injouable', a.id, H, t / 96, g[t]); } }
  if (a.notes.some(n => !n.f)) console.log('!! doigté manquant', a.id);
  const cross = a.notes.filter(n => n.h === 'L' && a.notes.some(r => r.h === 'R' && Math.abs(r.t - n.t) < .01 && r.m <= n.m)).length; if (cross > 2) console.log('!  mains croisées', a.id, cross);
}
// joueurs simulés : le profil doit converger vers leur vrai niveau et les propositions rester jouables
for (const real of [8, 25, 45, 65]) {
  const p = K.fresh(6), hist = {}; let now = Date.now(), log = [], ok = 0, N = 40;
  for (let i = 0; i < N; i++) {
    const r = K.recommend(p, S, hist, { now })[0], x = real - r.a.diff, acc = Math.max(0, Math.min(1, 1 / (1 + Math.exp(-(x / 7 + 1.4))) + (Math.random() - .5) * .12));
    K.update(p, r.a, { acc, speed: 1, hands: 'RL', mode: 'flow' }); const h = hist[r.a.id] ||= { best: 0 }; h.best = Math.max(h.best, acc); h.last = now; now += 864e5 / 2;
    if (i >= 15) ok += acc > .6 && acc < .97; if (i % 8 === 0) log.push(`${r.a.id}(${r.a.diff}) ${Math.round(acc * 100)}%`);
  }
  console.log(`joueur ${real} -> estimé ${p.g.toFixed(1)}, propositions bien dosées ${ok}/${N - 15} | ${log.join(' ')}`);
}
