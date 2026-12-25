'use strict';
/* Théorie musicale : lecture de la notation ABC, accords, noms de notes. Le temps est compté en noires. */
const Music = (() => {
  const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const LET = 'CDEFGAB', FR = ['Do', 'Ré', 'Mi', 'Fa', 'Sol', 'La', 'Si'];
  const FIFTHS = { C: 0, G: 1, D: 2, A: 3, E: 4, B: 5, 'F#': 6, 'C#': 7, F: -1, Bb: -2, Eb: -3, Ab: -4, Db: -5, Gb: -6 };
  const SHARPS = 'FCGDAEB';
  const isBlack = m => [1, 3, 6, 8, 10].includes(((m % 12) + 12) % 12);

  function keyInfo(key) {
    const minor = /m$/.test(key), tonic = key.replace(/m$/, '');
    let f = FIFTHS[tonic];
    if (minor) f = ({ 'G#': 5, 'D#': 6, 'A#': 7 })[tonic] ?? f - 3;
    const acc = {};
    for (let i = 0; i < Math.abs(f); i++) acc[f > 0 ? SHARPS[i] : SHARPS[6 - i]] = Math.sign(f);
    const pc = (STEP[tonic[0]] + (tonic[1] === '#' ? 1 : tonic[1] === 'b' ? -1 : 0) + 12) % 12;
    return { fifths: f, minor, acc, pc };
  }
  const MAJ = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
  const MIN = ['Cm', 'C#m', 'Dm', 'Ebm', 'Em', 'Fm', 'F#m', 'Gm', 'G#m', 'Am', 'Bbm', 'Bm'];
  function transposeKey(key, st) {
    const k = keyInfo(key), pc = (k.pc + st + 120) % 12;
    return k.minor ? MIN[pc] : MAJ[pc];
  }

  /** Écrit une note MIDI dans une tonalité : lettre, altération et position sur la portée (do4 = 28). */
  function spell(m, key) {
    const k = keyInfo(key), pc = ((m % 12) + 12) % 12;
    let best = null;
    for (let i = 0; i < 7; i++) for (const a of [0, 1, -1]) {
      const L = LET[i];
      if ((STEP[L] + a + 12) % 12 !== pc) continue;
      const inKey = (k.acc[L] || 0) === a;
      let cost = inKey ? 0 : 2 + Math.abs(a);
      if (!inKey && a) cost += (a > 0) === (k.fifths >= 0 || k.minor) ? 0 : 0.5;
      if (!inKey && a && 'CFEB'.includes(L) && (STEP[L] + a + 12) % 12 in { 0: 1, 5: 1, 4: 1, 11: 1 }) cost += 2;
      if (k.minor && !inKey && (pc - k.pc + 12) % 12 === 11 && LET[(LET.indexOf(tonicOf(key)) + 6) % 7] === L) cost -= 3;
      if (!best || cost < best.cost) best = { L, a, cost, i };
    }
    const oct = Math.floor((m - best.a) / 12) - 1;
    return { letter: best.L, acc: best.a, step: oct * 7 + best.i, oct };
  }
  const tonicOf = key => key[0];

  function name(m, key = 'C', style = 'fr', oct = false) {
    const s = spell(m, key), a = s.acc > 0 ? '♯' : s.acc < 0 ? '♭' : '';
    return (style === 'fr' ? FR[LET.indexOf(s.letter)] : s.letter) + a + (oct ? (style === 'fr' ? s.oct - 1 : s.oct) : '');
  }
  const CH = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], dim: [0, 3, 6], dim7: [0, 3, 6, 9], sus4: [0, 5, 7], m7b5: [0, 3, 6, 10], aug: [0, 4, 8] };
  function chord(sym) {
    const r = /^([A-G])([#b]?)([^/]*)(?:\/([A-G])([#b]?))?$/.exec(sym);
    if (!r || !CH[r[3]]) throw Error('accord inconnu : ' + sym);
    const pc = (L, a) => (STEP[L] + (a === '#' ? 1 : a === 'b' ? -1 : 0) + 12) % 12;
    const root = pc(r[1], r[2]);
    return { sym, root, tones: CH[r[3]].map(i => (root + i) % 12), iv: CH[r[3]], bass: r[4] ? pc(r[4], r[5]) : root };
  }
  function chordName(pcs, key = 'C', style = 'fr') {
    const set = [...new Set(pcs.map(p => p % 12))];
    if (set.length < 3) return '';
    const label = { '': ' majeur', m: ' mineur', 7: ' 7', m7: ' mineur 7', maj7: ' majeur 7', dim: ' diminué', dim7: ' diminué 7', sus4: ' sus4', aug: ' augmenté', m7b5: ' mineur 7♭5' };
    for (const bass of [pcs[0] % 12, ...set]) for (const q in CH) {
      if (CH[q].length === set.length && CH[q].every(i => set.includes((bass + i) % 12))) return name(60 + bass, key, style) + label[q];
    }
    return '';
  }

  /** ABC → { notes:[{t,d,m}], chords:[{t,sym}], bars:[t…], len, pickup, errors } */
  function parse(abc, { key = 'C', meter = '4/4', L = 1 / 8 } = {}) {
    const [mn, md] = meter.split('/').map(Number), barLen = mn * 4 / md, unit = L * 4;
    const kacc = keyInfo(key).acc, notes = [], chords = [], bars = [0], errors = [];
    let t = 0, barStart = 0, bacc = {}, i = 0, trip = 0, tripF = 1, broken = 0, pickup = 0, nBar = 0, last = [], tied = [];
    const len = () => {
      const r = /^(\d*)(\/*)(\d*)/.exec(abc.slice(i)); i += r[0].length;
      let v = r[1] ? +r[1] : 1;
      if (r[2]) v /= r[3] ? +r[3] : 2 ** r[2].length;
      return v;
    };
    const pitch = () => {
      const r = /^(\^\^|__|\^|_|=)?([A-Ga-g])([,']*)/.exec(abc.slice(i));
      if (!r) return null;
      i += r[0].length;
      const up = r[2].toUpperCase();
      let o = r[2] === up ? 4 : 5;
      for (const c of r[3]) o += c === ',' ? -1 : 1;
      const id = up + o;
      if (r[1]) bacc[id] = { '^': 1, _: -1, '=': 0, '^^': 2, __: -2 }[r[1]];
      return 12 * (o + 1) + STEP[up] + (id in bacc ? bacc[id] : kacc[up] || 0);
    };
    const closeBar = end => {
      const l = t - barStart;
      if (l < 1e-6) return;
      if (Math.abs(l - barLen) > 1e-4) {
        if (nBar === 0 && l < barLen) pickup = l;
        else if (!(end && pickup && l < barLen)) errors.push(`mesure ${nBar + 1} : ${l} temps au lieu de ${barLen}`);
      }
      nBar++; barStart = t; bacc = {}; bars.push(t);
    };
    while (i < abc.length) {
      const c = abc[i];
      if (/[\s:]/.test(c)) { i++; continue; }
      if (c === '|') { i++; closeBar(!abc.slice(i).trim()); continue; }
      if (c === '"') { const e = abc.indexOf('"', i + 1); chords.push({ t, sym: abc.slice(i + 1, e) }); i = e + 1; continue; }
      if (c === '(' && abc[i + 1] === '3') { trip = 3; tripF = 2 / 3; i += 2; continue; }
      if (c === '>' || c === '<') {
        const f = c === '>' ? 1.5 : 0.5, d0 = last[0] ? last[0].d : 0, add = d0 * f - d0;
        last.forEach(n => n.d += add); t += add; broken = 2 - f; i++; continue;
      }
      if (c === '-') { tied = last.map(n => n); i++; continue; }
      let ps;
      if (c === '[') { i++; ps = []; while (abc[i] !== ']') { const p = pitch(); if (p == null) throw Error('accord ABC mal écrit : ' + abc.slice(i, i + 12)); ps.push(p); } i++; }
      else if (c === 'z') { i++; ps = []; }
      else { const p = pitch(); if (p == null) throw Error('ABC illisible : ' + abc.slice(i, i + 12)); ps = [p]; }
      let d = len() * unit;
      if (trip) { d *= tripF; trip--; }
      if (broken) { d *= broken; broken = 0; }
      last = [];
      for (const m of ps) {
        const pr = tied.find(n => n.m === m && Math.abs(n.t + n.d - t) < 1e-6);
        if (pr) { pr.d += d; last.push(pr); } else { const n = { t, d, m }; notes.push(n); last.push(n); }
      }
      tied = [];
      t += d;
    }
    closeBar(true);
    return { notes, chords, bars, len: t, pickup, barLen, errors };
  }
  return { parse, chord, chordName, name, spell, keyInfo, transposeKey, isBlack, MAJ, MIN, LET, FR };
})();
if (typeof module !== 'undefined') module.exports = Music;
