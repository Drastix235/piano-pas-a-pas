'use strict';
/* Assemble android/assets/web/js/lib.js à partir de partitions libres de droits.
   node tools/build_library.js <dossier MIDI Mutopia> <leads.json (OpenEWLD)> <list.json> <ly.json>
   Sans argument : recalcule seulement les fiches (difficulté, durée, pochette) des morceaux déjà présents. */
const fs = require('fs'), path = require('path'), W = path.join(__dirname, '../android/assets/web/js/'), OUT = W + 'lib.js';
global.Music = require(W + 'music.js'); global.Arrange = require(W + 'arrange.js'); const SONGS = require(W + 'songs.js'), Midi = require(W + 'midi.js'), { title } = require('./library_titles.js');
const [dir, leads, listF, lyF] = process.argv.slice(2), G = 48; let lib = [], log = [], src = [], ew = [];
const vi = (o, v) => { v = Math.round(v); while (v > 127) { o.push(v & 127 | 128); v >>= 7; } o.push(v); };
function packNotes(R, L) { const a = [...R.map(n => ({ ...n, h: 0 })), ...L.map(n => ({ ...n, h: 128 }))].map(n => ({ T: Math.round(n.t * G), D: Math.max(1, Math.round(n.d * G)), m: n.m, h: n.h })).sort((x, y) => x.T - y.T || x.m - y.m); const o = []; let t = 0; for (const n of a) { o.push(n.h | n.m); vi(o, n.T - t); vi(o, n.D); t = n.T; } return Buffer.from(o).toString('base64'); }
const runs = l => { const o = []; for (const x of l) { const p = o[o.length - 1]; if (p && Math.abs(p[0] - x) < 1e-6) p[1]++; else o.push([x, 1]); } return o; };
const FK = ['Cb', 'Gb', 'Db', 'Ab', 'Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#'], REL = { Cb: 'Ab', Gb: 'Eb', Db: 'Bb', Ab: 'F', Eb: 'C', Bb: 'G', F: 'D', C: 'A', G: 'E', D: 'B', A: 'F#', E: 'C#', B: 'G#', 'F#': 'D#', 'C#': 'A#' };
const slug = s => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '').slice(0, 26);

function fromMidi(f, meta, ly) {
  const tt = title(f.slice(0, -4)); if (!tt || !tt.t) return null; const p = Midi.parse(new Uint8Array(fs.readFileSync(path.join(dir, f)))); let R = [], L = [];
  const tr = p.tracks; if (tr.length === 2) { [R, L] = tr[0].avg >= tr[1].avg - 5 ? [tr[0].notes, tr[1].notes] : [tr[1].notes, tr[0].notes]; }
  else if (tr.length > 2) tr.forEach(t => (/^(up|r|1:)/i.test(t.name) || !/^(low|down|l|2:)/i.test(t.name) && t.avg >= 60 ? R : L).push(...t.notes));
  else for (const n of tr[0].notes) (n.m >= 60 ? R : L).push(n);
  const clean = ns => {                                                        // les petites notes (appoggiatures) tombent hors grille : on les retire
    ns = [...ns].sort((a, b) => a.t - b.t || a.m - b.m); const odd = n => Math.abs(n.t * G - Math.round(n.t * G)) > .02, seen = new Map();
    for (let i = 0; i < ns.length; i++) { const n = ns[i]; if (odd(n) && n.d < .3 && ns.slice(i + 1, i + 8).some(x => !odd(x) && x.t - n.t < .5)) continue; const T = Math.round(n.t * G), D = Math.max(3, Math.round((n.t + n.d) * G) - T), k = T * 128 + n.m; seen.set(k, { t: T / G, d: Math.max(D, (seen.get(k)?.d || 0) * G) / G, m: n.m }); }
    return [...seen.values()];
  };
  R = clean(R); L = clean(L); if (!R.length) { R = L; L = []; } const both = [...R, ...L], n = both.length; if (n < 24) return log.push(`trop court : ${f}`), null; if (n > 9500) return log.push(`trop long (${n}) : ${f}`), null;
  // une note commune aux deux mains reste à la main droite
  const at = new Set(R.map(x => Math.round(x.t * G) * 128 + x.m)); L = L.filter(x => !at.has(Math.round(x.t * G) * 128 + x.m));
  const mt = p.meters.length ? p.meters : [{ t: 0, n: 4, d: 4 }], end = Math.max(...both.map(x => x.t + x.d)), lens = []; let pu = f.includes('@@') ? 0 : ly?.pickup || 0; const bl0 = mt[0].n * 4 / mt[0].d; if (pu >= bl0 - .01) pu = 0;
  let t = pu, mi = 0; while (t < end - .01 && lens.length < 900) { while (mt[mi + 1] && mt[mi + 1].t <= t + .01) mi++; let l = mt[mi].n * 4 / mt[mi].d; if (mt[mi + 1] && t + l > mt[mi + 1].t + .01) l = mt[mi + 1].t - t; lens.push(l); t += l; }
  let bpm = p.tempos.length ? p.tempos[0].bpm : 60; const def = Math.abs(bpm - 60) < .5; if (tt.o.b) bpm = +tt.o.b; else if (def || bpm < 34) { const g = [...new Set(R.map(x => Math.round(x.t * G)))], per = g.length / (end || 1); bpm = Math.max(60, Math.min(120, 60 * 4.2 / Math.max(1, per))); }
  const ks = p.keySig ? FK[p.keySig.f + 7] : null; let key = ks ? (p.keySig.minor ? REL[ks] + 'm' : ks) : Midi.guessKey(both); try { Music.keyInfo(key); if (isNaN(Music.keyInfo(key).fifths)) throw 0; } catch { key = Midi.guessKey(both); }
  const s = { id: slug(tt.by.split(' ').pop() + ' ' + tt.t), t: tt.t, by: tt.by, cat: tt.o.g ? 'jeux' : tt.o.c || (/Joplin|Turpin|Hunter/.test(tt.by) ? 'jazz' : 'classique'), key, m: mt[0].n + '/' + mt[0].d, bpm: Math.round(bpm), bl: runs(lens), b: packNotes(R, L) };
  if (tt.o.g) { s.game = tt.o.g; s.also = 'classique'; } if (tt.o.s) s.k = tt.o.s; if (pu) s.pu = pu; if (meta?.lic === 'CC-BY-4.0') s.lic = 'CC BY 4.0, ' + (meta.maint || 'Mutopia'); s.src = 'mutopia'; return s;
}
const TEMPO = { fascination: 132, lamarseillaise: 104, letempsdescerises: 100, boléro: 72, bolro: 72, radetzkymarsch: 108, flightofthebumblebee: 132, hungariandanceno5inf: 104, jesujoyofmansdesiring: 84, lacumparsita: 116, lapaloma: 108, avemaria: 66, liebestraumnr3: 120, intermezzo: 72, omiobabbinocaro: 54, dannyboy: 72, shenandoah: 76, scarboroughfair: 116, whatshallwedowithadrun: 120, colonelbogeymarch: 112, jerusalem: 76, rêverie: 72, rverie: 72, homesweethome: 88, beautifuldreamer: 100, sometimesifeellikeamo: 72, wereyoutherewhentheycr: 72, coventrycarol: 96, inthebleakmidwinter: 80 };
function fromLead(x) {
  if (/three.?kings/i.test(x.id)) return null; let key = x.key; const rel = REL[key] && REL[key] + 'm', l = x.ch[x.ch.length - 1]?.[1] || '', f = x.ch[0]?.[1] || ''; if (rel && !/m$/.test(key) && (l.startsWith(rel) || f.startsWith(rel) && !l.startsWith(key))) key = rel;
  const ch = []; for (const [t, c] of x.ch.sort((a, b) => a[0] - b[0])) { try { Music.chord(c); } catch { continue; } if (ch.length && Math.abs(ch[ch.length - 1][0] - t) < .01) ch.pop(); if (!ch.length || ch[ch.length - 1][1] !== c) ch.push([+t.toFixed(3), c]); }
  const lens = []; for (let i = x.pickup ? 1 : 0; i + 1 < x.bars.length; i++) lens.push(+(x.bars[i + 1] - x.bars[i]).toFixed(4)); const n = x.notes.filter(n => n.d > .05), ms = n.map(a => a.m).sort((a, b) => a - b), up = ms[ms.length >> 1] < 64 ? 0 : 0;
  const three = /^(3|6|9)/.test(x.m), per8 = n.length / x.bars.slice(-1)[0]; const bpm = x.bpm >= 50 ? x.bpm : TEMPO[x.id] || (/^6\/8/.test(x.m) ? 92 : three ? 112 : per8 > 1.7 ? 96 : 116);
  const s = { id: 'e' + slug(x.id), t: x.t, by: x.by, cat: x.cat, key, m: x.m, bpm, bl: runs(lens), b: packNotes(n.map(a => ({ ...a, m: a.m + up })), []), ch, pat: /^6\/8|^12\/8/.test(x.m) ? 'arp6' : three ? 'waltz' : /jazz|chansons/.test(x.cat) ? 'oom' : 'arp', src: 'ewld' }; if (x.pickup) s.pu = x.pickup; return s;
}
if (dir) {
  const list = JSON.parse(fs.readFileSync(listF, 'utf8')), ly = JSON.parse(fs.readFileSync(lyF, 'utf8')), by = {}; list.forEach(e => by[e.dir.slice(4).replace(/\//g, '__')] = e);
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.mid')).sort()) { const k = f.slice(0, -4).split('@@')[0], e = by[k]; try { const s = fromMidi(f, e, e && ly[e.dir]); if (s) { lib.push(s); src.push(`| ${s.t} | ${s.by} | ${e?.lic === 'CC-BY-4.0' ? 'CC BY 4.0' : 'CC0 / public domain'} | ${(e?.maint || '').replace(/[|<>]/g, ' ').replace(/\S+@\S+/g, '').trim() || 'Mutopia contributor'} | [source](https://www.mutopiaproject.org/${e?.dir || ''}/) |`); } } catch (x) { log.push(`${f} : ${x.message}`); } }
  for (const x of JSON.parse(fs.readFileSync(leads, 'utf8'))) { const s = fromLead(x); if (s) { lib.push(s); ew.push(`| ${s.t} | ${s.by} |`); } }
  const ids = new Set(SONGS.map(s => s.id)); for (const s of lib) { while (ids.has(s.id)) s.id += 'x'; ids.add(s.id); }
} else { global.SONGS = SONGS; lib = new Function(fs.readFileSync(OUT, 'utf8').split('\n').find(l => l.startsWith('const LIB=')) + ';return LIB')(); for (const s of lib) { delete s.v; delete s.w; } }
const card = s => { const v = {}, own = !s.src; for (const k of ['f', 'm', 'd']) { const a = Arrange.get(s, k), d = a.dims; v[k] = [a.diff, ...['agilite', 'lecture', 'rythme', 'accords', 'deuxmains'].map(x => Math.round(d[x])), (a.hasL ? 1 : 0) + (a.hasR ? 2 : 0), Math.round(a.len * 60 / a.bpm), a.bpm, a.key, a.bars.length - 1]; } return { v, w: Arrange.wave(s) }; };
const own = {}; for (const s of SONGS) own[s.id] = card(s); const keep = []; for (const s of lib) { try { Object.assign(s, card(s)); delete s._base; keep.push(s); } catch (e) { log.push(`${s.id} : ${e.message}`); } for (const k in Arrange.cache) delete Arrange.cache[k]; }
fs.writeFileSync(OUT, `'use strict';\n/* Généré par tools/build_library.js. Partitions : Mutopia Project (CC0 ou CC BY) et OpenEWLD (œuvres du domaine public). */\nconst LIB=${JSON.stringify(keep)}\nconst CARDS=${JSON.stringify(own)}\nfor(const s of SONGS)Object.assign(s,CARDS[s.id]);SONGS.push(...LIB);\nif(typeof module!=='undefined')module.exports=LIB;\n`);
if (dir) fs.writeFileSync(path.join(__dirname, '../SOURCES.md'), `# Sheet music sources\n\nEvery bundled piece is a public-domain composition. The digital scores come from two projects; the app converts them to its own compact format, and its *Easy* and *Medium* levels are simplified versions computed from them (these are changes in the sense of CC BY 4.0).\n\n## Mutopia Project\n\n| Piece (French title used in the app) | Composer | Licence | Typeset by | Link |\n|---|---|---|---|---|\n${src.join('\n')}\n\n## OpenEWLD\n\nMelody and chords from [OpenEWLD](https://github.com/00sapo/OpenEWLD), hand-picked among traditional songs and long-dead authors.\n\n| Piece | Author |\n|---|---|\n${ew.join('\n')}\n\n## Written for this app\n\nThe remaining ${SONGS.length} pieces were transcribed by hand from public-domain works or composed for the app.\n`);
console.log(keep.length + SONGS.length, 'morceaux,', Math.round(fs.statSync(OUT).size / 1024), 'Ko'); log.forEach(l => console.log(' -', l));
