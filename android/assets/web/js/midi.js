'use strict';
/* Import de fichiers MIDI : lecture, séparation des mains, puis création de plusieurs versions de difficulté. */
const Midi = (() => {
  function parse(u8) {
    let p = 0; const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    const str = n => { let s = ''; for (let i = 0; i < n; i++) s += String.fromCharCode(u8[p++]); return s; };
    const vlq = () => { let v = 0, b; do { b = u8[p++]; v = v * 128 + (b & 127); } while (b & 128 && p < u8.length); return v; };
    if (str(4) !== 'MThd') throw Error('Ce fichier n’est pas un fichier MIDI.');
    const hl = dv.getUint32(p); p += 4; const start = p; p += 2; const nt = dv.getUint16(p); p += 2; const div = dv.getUint16(p); p = start + hl;
    if (div & 0x8000) throw Error('Ce type de fichier MIDI (temps SMPTE) n’est pas pris en charge.');
    const tracks = [], tempos = [], meters = []; let keySig = null;
    for (let k = 0; k < nt && p < u8.length - 8; k++) {
      const id = str(4), len = dv.getUint32(p); p += 4; const end = Math.min(p + len, u8.length);
      if (id !== 'MTrk') { p = end; continue; }
      let t = 0, run = 0, name = ''; const on = {}, notes = [];
      while (p < end) {
        t += vlq(); let st = u8[p]; if (st & 128) p++; else st = run;
        if (st === 0xff) {
          const ty = u8[p++], l = vlq(), q = p; p += l;
          if (ty === 0x51) tempos.push({ t: t / div, bpm: 6e7 / ((u8[q] << 16) | (u8[q + 1] << 8) | u8[q + 2]) });
          else if (ty === 0x58) meters.push({ t: t / div, n: u8[q], d: 2 ** u8[q + 1] });
          else if (ty === 0x59 && !keySig) keySig = { f: (u8[q] << 24) >> 24, minor: u8[q + 1] };
          else if (ty === 3) name = new TextDecoder().decode(u8.slice(q, q + l));
          else if (ty === 0x2f) break;
          continue;
        }
        if (st === 0xf0 || st === 0xf7) { p += vlq(); continue; }
        run = st; const c = st & 15, e = st >> 4;
        if (e === 9 || e === 8) {
          const m = u8[p++], v = u8[p++], id2 = c * 128 + m;
          if (e === 9 && v) (on[id2] ||= []).push({ t: t / div, m, v, c });
          else { const o = on[id2] && on[id2].shift(); if (o) notes.push({ t: o.t, d: Math.max(.06, t / div - o.t), m, v: o.v, c }); }
        } else p += e === 12 || e === 13 ? 1 : 2;
      }
      p = end;
      for (const c of new Set(notes.map(n => n.c))) if (c !== 9) { const ns = notes.filter(n => n.c === c); tracks.push({ name, notes: ns, avg: ns.reduce((a, n) => a + n.m, 0) / ns.length }); }
    }
    if (!tracks.length) throw Error('Aucune note de piano trouvée dans ce fichier.');
    return { tracks, tempos, meters, keySig };
  }

  function guessKey(notes) {
    const maj = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88], min = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
    const h = Array(12).fill(0); notes.forEach(n => h[n.m % 12] += Math.min(2, n.d));
    const cor = (a, b) => { const ma = a.reduce((x, y) => x + y) / 12, mb = b.reduce((x, y) => x + y) / 12; let s = 0, sa = 0, sb = 0; for (let i = 0; i < 12; i++) { s += (a[i] - ma) * (b[i] - mb); sa += (a[i] - ma) ** 2; sb += (b[i] - mb) ** 2; } return s / Math.sqrt(sa * sb || 1); };
    let best = ['C', -9];
    for (let r = 0; r < 12; r++) { const hh = h.map((_, i) => h[(i + r) % 12]); const a = cor(hh, maj), b = cor(hh, min); if (a > best[1]) best = [Music.MAJ[r], a]; if (b > best[1]) best = [Music.MIN[r], b]; }
    return best[0];
  }
  const quant = v => { const a = Math.round(v * 4) / 4, b = Math.round(v * 3) / 3; return Math.abs(v - b) < Math.abs(v - a) - .02 ? b : a; };

  /** Fichier MIDI → morceau de la bibliothèque, avec ses versions. */
  function toSong(u8, title) {
    const f = parse(u8); let R, L;
    const tr = f.tracks.filter(t => t.notes.length > 3).sort((a, b) => b.avg - a.avg), all = f.tracks.flatMap(t => t.notes);
    if (tr.length === 2 && tr[0].avg - tr[1].avg > 5) { R = tr[0].notes; L = tr[1].notes; }
    else {                                                                       // partage selon la hauteur, en suivant le mouvement
      R = []; L = []; let sp = 60; const s = [...all].sort((a, b) => a.t - b.t || a.m - b.m);
      for (let i = 0; i < s.length;) {
        let j = i; while (j < s.length && s[j].t - s[i].t < .06) j++;
        const g = s.slice(i, j).map(n => n.m), lo = Math.min(...g), hi = Math.max(...g);
        if (hi - lo > 11) sp += ((lo + hi) / 2 - sp) * .3; sp = Math.max(54, Math.min(66, sp));
        for (const n of s.slice(i, j)) (n.m >= sp ? R : L).push(n); i = j;
      }
    }
    const t0 = Math.min(...all.map(n => n.t)), me = f.meters.filter(m => m.t <= t0 + .01).pop() || f.meters[0] || { n: 4, d: 4 }, barLen = me.n * 4 / me.d;
    const off = Math.floor(t0 / barLen + 1e-6) * barLen;
    const clean = (ns, max) => {
      const g = new Map();
      for (const n of ns) { const t = Math.max(0, quant(n.t - off)); const k = Math.round(t * 96); if (!g.has(k)) g.set(k, []); if (!g.get(k).some(x => x.m === n.m)) g.get(k).push({ t, d: Math.max(.25, quant(n.d)), m: n.m }); }
      return [...g.values()].map(a => a.sort((x, y) => x.m - y.m)).map(a => { if (max === 'R') { const h = a[a.length - 1].m; a = a.filter(n => h - n.m <= 12).slice(-4); } else { const l = a[0].m; a = a.filter(n => n.m - l <= 12).slice(0, 4); } return a; }).flat();
    };
    R = clean(R, 'R'); L = clean(L, 'L');
    if (!R.length) { R = L; L = []; }
    const len = Math.ceil(Math.max(...[...R, ...L].map(n => n.t + n.d)) / barLen - 1e-6) * barLen, bars = []; for (let t = 0; t <= len + 1e-6; t += barLen) bars.push(t);
    let tw = 0, bpm = 0; const te = f.tempos.length ? f.tempos : [{ t: 0, bpm: 120 }];
    te.forEach((x, i) => { const w = Math.max(.01, Math.min(off + len, te[i + 1]?.t ?? 1e9) - x.t); if (w > tw) { tw = w; bpm = x.bpm; } });
    const key = guessKey([...R, ...L]), sky = []; for (const n of [...R].sort((a, b) => a.t - b.t || b.m - a.m)) if (!sky.length || n.t - sky[sky.length - 1].t > .01) sky.push({ ...n });
    sky.forEach((n, i) => { if (sky[i + 1]) n.d = Math.min(n.d, sky[i + 1].t - n.t); });
    const bass = []; for (const b of bars.slice(0, -1)) for (const h of (barLen >= 4 ? [0, barLen / 2] : [0])) { const c = L.filter(n => n.t >= b + h - .01 && n.t < b + h + .55); if (c.length) { const m = c.reduce((a, n) => n.m < a.m ? n : a).m; bass.push({ t: b + h, d: barLen >= 4 ? barLen / 2 : barLen, m: m < 36 ? m + 12 : m }); } }
    const sh = Arrange.easyShift(sky, key), mv = (ns, h, s = 0) => ns.map(n => ({ t: n.t, d: n.d, m: n.m + s, h })), com = { bpm: Math.round(Math.max(40, Math.min(220, bpm))), meter: me.n + '/' + me.d, bars, len, pickup: 0, barLen };
    const arr = { mel: { ...com, bpm: Math.round(com.bpm * .85), key: Music.transposeKey(key, sh), notes: mv(sky, 'R', sh) } }, kinds = ['mel'];
    if (bass.length) { arr.bas = { ...com, bpm: Math.round(com.bpm * .9), key: Music.transposeKey(key, sh), notes: [...mv(sky, 'R', sh), ...mv(bass, 'L', sh)] }; kinds.push('bas'); }
    if (L.length || R.length > sky.length) { arr.orig = { ...com, key, notes: [...mv(R, 'R'), ...mv(L, 'L')] }; kinds.push('orig'); }
    return { id: 'u' + Date.now().toString(36), t: title, by: 'Importé', cat: 'perso', user: true, key, m: com.meter, bpm: com.bpm, arr, kinds };
  }
  return { parse, toSong, guessKey };
})();
if (typeof module !== 'undefined') module.exports = Midi;
