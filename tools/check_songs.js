// Vérifie toutes les partitions : durée des mesures, main gauche alignée, accord/mélodie.
const M = global.Music = require('../android/assets/web/js/music.js'), S = require('../android/assets/web/js/songs.js');
let bad = 0;
for (const s of S) {
  const o = { key: s.key, meter: s.m, L: s.L }, rhs = [].concat(s.rh).map(r => M.parse(r, o)), lhs = [].concat(s.lh || []).map(r => M.parse(r, o));
  for (const [n, p] of [...rhs.map(p => ['MD', p]), ...lhs.map(p => ['MG', p])]) {
    p.errors.forEach(e => { bad++; console.log(s.id, n, e); });
    if (Math.abs(p.len - rhs[0].len) > 1e-3 || p.bars.length !== rhs[0].bars.length) { bad++; console.log(s.id, n, 'longueur', p.len, 'au lieu de', rhs[0].len, p.bars.length, rhs[0].bars.length); }
  }
  const r = rhs[0], odd = [];
  let i = 0;
  for (const n of r.notes) {                      // notes longues sur temps fort étrangères à l'accord
    const c = r.chords.filter(c => c.t <= n.t + 1e-6).pop(); if (!c) continue;
    const bar = r.bars.filter(b => b <= n.t + 1e-6).length;
    if (r.bars.some(b => Math.abs(b - n.t) < 1e-6) && n.d >= 1 && !M.chord(c.sym).tones.includes(n.m % 12)) odd.push(`m${bar}:${M.name(n.m, s.key)}/${c.sym}`);
  }
  const ms = r.notes.map(n => n.m);
  console.log(s.id.padEnd(15), String(r.bars.length - 1).padStart(3), 'mes.', `${M.name(Math.min(...ms), s.key, 'en', true)}-${M.name(Math.max(...ms), s.key, 'en', true)}`.padEnd(9), odd.join(' '));
}
console.log(S.length, 'morceaux,', bad, 'erreurs');
process.exit(bad ? 1 : 0);
