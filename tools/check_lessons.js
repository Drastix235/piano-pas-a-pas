global.Music = require('../android/assets/web/js/music.js'); global.Arrange = require('../android/assets/web/js/arrange.js'); const S = require('../android/assets/web/js/songs.js'), D = require('../android/assets/web/js/drills.js'), C = require('../android/assets/web/js/lessons.js');
let bad = 0, nl = 0, ns = 0; for (const c of C) for (const l of c.l) { nl++; for (const s of l.s) { ns++; try {
  if (s.k === 'play' || s.k === 'rhythm') { const q = { key: s.key || 'C', meter: s.m || '4/4', L: s.L || .25 }; for (const x of [s.abc, s.lh]) if (x) { const p = Music.parse(x, q); if (p.errors.length || p.pickup) throw Error(p.errors.join() || 'levée ' + p.pickup); } Arrange.quick(s.abc, { ...s }); }
  if (s.k === 'info') { for (const x of [s.lay || s.staff, s.lh]) if (x) Arrange.quick(x, { key: s.key, m: s.m }); }
  if (s.k === 'song') { const g = S.find(x => x.id === s.id); if (!g) throw Error('morceau ' + s.id); if (!Arrange.kinds(g).includes(s.kind)) throw Error('version ' + s.id + s.kind); const a = Arrange.get(g, s.kind); if ((s.to || 1) > a.bars.length - 1) throw Error(`mesures ${s.id} ${s.to} > ${a.bars.length - 1}`); }
} catch (e) { bad++; console.log(c.t, '/', l.t, ':', e.message); } } }
console.log(nl, 'leçons,', ns, 'étapes,', bad, 'erreurs');
for (const t of [6, 14, 22, 32, 42, 52]) { const a = Array.from({ length: 12 }, () => D.phrase(t).diff); console.log('lecture à vue visée', t, '-> obtenue', Math.min(...a), 'à', Math.max(...a)); }
for (const k of ['C', 'G', 'D', 'A', 'E', 'F', 'Bb', 'Eb', 'Am', 'Em', 'Dm', 'Gm']) for (const h of ['R', 'L', 'RL']) { D.scale(k, h); if (h !== 'RL') { D.chords(k, h); D.chords(k, h, true); } } for (let l = 1; l < 6; l++) for (let i = 0; i < 20; i++) { const a = D.rhythm(l); if (a.bars.length !== 5) { bad++; console.log('rythme', l, a.bars); } }
process.exit(bad ? 1 : 0);
