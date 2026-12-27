'use strict';
/* Extraits de vrais morceaux (25 secondes) pour le banc d'essai du micro. */
require('./lib_env.js')(); const out = []; for (const [id, ks] of [['ode', 'fm'], ['korobeiniki', 'fmd'], ['greensleeves', 'fmd'], ['sprint', 'fd'], ['neige', 'md'], ['satiegymnopedien1enentier', 'fmd'], ['joplinmapleleafrag', 'fm'], ['bachmenuetenfa', 'fmd'], ['beethovenlettreaeliseenen', 'fmd'], ['debussyclairdelune', 'fm'], ['saints', 'fmd'], ['burgmullerlarabesque', 'fmd']]) {
  const s = SONGS.find(x => x.id === id) || SONGS.find(x => x.id.startsWith(id.slice(0, 12))); if (!s) { console.error('absent', id); continue; }
  for (const k of ks) { const a = Arrange.get(s, k), q = 60 / a.bpm; out.push({ id: s.id, k, ev: a.notes.filter(n => n.t * q < 25).map(n => [n.t * q, n.d * q, n.m, n.h === 'R' ? .7 : .55]) }); }
}
console.log(JSON.stringify(out));
