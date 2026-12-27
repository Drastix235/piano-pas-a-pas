'use strict';
/* Contrôle toute la bibliothèque : lecture, trois niveaux croissants, notes jouables, mesures. */
const fs = require('fs'), W = __dirname + '/../android/assets/web/js/'; const { Music, Arrange, SONGS } = new Function(['music', 'songs', 'arrange', 'lib'].map(f => fs.readFileSync(W + f + '.js', 'utf8').replace(/^'use strict';/, '').replace(/if ?\(typeof module.*$/m, '')).join('\n') + ';return{Music,Arrange,SONGS}')();
let bad = 0, inv = 0, hist = { f: {}, m: {}, d: {} }; const E = m => { bad++; if (bad < 25) console.log('ERREUR', m); }, ids = new Set();
for (const s of SONGS) {
  if (ids.has(s.id)) E('id en double ' + s.id); ids.add(s.id); let pd = 0;
  for (const k of ['f', 'm', 'd']) {
    const a = Arrange.get(s, k), n = `${s.t} [${k}]`, i = Arrange.info(s, k); hist[k][Arrange.level(a.diff)] = (hist[k][Arrange.level(a.diff)] || 0) + 1; if (Math.abs(i.diff - a.diff) > 0) E(n + ` fiche périmée ${i.diff} ≠ ${a.diff}`);
    if (a.notes.length < 8) E(n + ' vide'); if (!a.hasL || !a.hasR) E(n + ' : une seule main'); if (a.notes.some(x => !(x.t >= 0 && x.d > 0 && x.f >= 1 && x.f <= 5))) E(n + ' note invalide'); if (a.notes[a.notes.length - 1].t >= a.bars[a.bars.length - 1]) E(n + ' note après la fin');
    for (let b = 1; b < a.bars.length; b++) if (!(a.bars[b] > a.bars[b - 1])) { E(n + ' mesures'); break; }
    if (k === 'f') { const g = {}; for (const x of a.notes) { const q = x.h + Math.round(x.t * 96); g[q] = (g[q] || 0) + 1; } if (Object.values(g).some(v => v > 1)) E(n + ' : accord dans une version facile'); }
    if (a.diff < pd - 1) { inv++; if (inv < 12) console.log('ordre', n, pd, '>', a.diff); } pd = a.diff;
  }
  for (const k in Arrange.cache) delete Arrange.cache[k];
}
console.log(SONGS.length, 'morceaux,', bad, 'erreurs,', inv, 'niveaux dans le désordre'); for (const k in hist) console.log(k, 'par niveau 1–10 :', Array.from({ length: 10 }, (_, i) => hist[k][i + 1] || 0).join(' ')); process.exitCode = bad ? 1 : 0;
