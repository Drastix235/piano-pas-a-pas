'use strict';
/* Rayons : chaque titre cité doit exister, et la reconnaissance des fichiers doit être sûre. */
require('./lib_env.js')(); const C = Catalog, T = new Set(SONGS.map(s => s.t)); let bad = 0; const no = m => { bad++; console.log(m); };
for (const t of [...Object.keys(C.FILMS), ...C.INTROS]) if (!T.has(t)) no('titre absent : ' + t);
for (const w of C.WISH) { const m = C.match(w.t + ' - ' + w.by); if (!m || m.t !== w.t && C.norm(m.by) !== C.norm(w.by)) no(`${w.t} reconnu comme ${m && m.t}`); }
for (const [f, t] of [['Megalovania', 'Megalovania'], ['undertale megalovania piano', 'Megalovania'], ['Super Mario Bros Theme', 'Super Mario Bros., thème'], ['zelda_song_of_storms', 'Song of Storms'], ['Imagine Dragons Believer', 'Believer'], ['coldplay clocks v2', 'Clocks'], ['Time', 'Time'], ['time to say goodbye', null], ['golden hour', null], ['mon menuet', null], ['Fresh Prince', null], ['let it go frozen', 'Libérée, délivrée'], ['River flows in you', 'River Flows in You'], ['imagine', 'Imagine']]) { const m = C.match(f.replace(/_/g, ' ')); if ((m && m.t) !== t && !(m == null && t == null)) no(`${f} -> ${m && m.t}, attendu ${t}`); }
/* un titre libre de la bibliothèque ne doit pas être pris pour un titre protégé */
for (const s of SONGS) { const m = C.match(s.t); if (m) no(`${s.t} confondu avec ${m.t}`); }
console.log(`${Object.keys(C.FILMS).length} airs de films, ${C.INTROS.size} intros, ${C.WISH.length} titres à ajouter, ${bad} problèmes`); process.exitCode = bad ? 1 : 0;
