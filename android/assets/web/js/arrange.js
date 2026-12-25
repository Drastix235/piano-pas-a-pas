'use strict';
/* Transforme un morceau en plusieurs versions, de la mélodie seule à la version complète,
   propose les doigtés et mesure la difficulté de chacune (échelle 1 à 100). */
const Arrange = (() => {
  const KINDS = {
    mel: { n: 'Mélodie', d: 'Main droite seule, dans une tonalité facile' },
    bas: { n: 'Mélodie et basses', d: 'Une note tenue à la main gauche' },
    acc: { n: 'Avec accords', d: 'Accords plaqués à la main gauche' },
    pat: { n: 'Arrangé', d: 'Accompagnement en mouvement' },
    orig: { n: 'Version complète', d: 'Les deux mains, au plus près de l’œuvre' },
  };
  const cache = {};
  const eps = 1e-4;

  function base(s) {
    if (s._base) return s._base;
    const o = { key: s.key, meter: s.m, L: s.L };
    const rh = [].concat(s.rh).map(x => Music.parse(x, o)), lh = [].concat(s.lh || []).map(x => Music.parse(x, o));
    return s._base = { rh, lh, p: rh[0] };
  }
  /** Garde la note la plus haute de chaque attaque. */
  function top(notes) {
    const o = [];
    for (const n of [...notes].sort((a, b) => a.t - b.t || b.m - a.m)) if (!o.length || n.t - o[o.length - 1].t > eps) o.push({ ...n });
    return o;
  }
  function easyShift(notes, key) {
    let best = 0, bc = 1e9;
    const lo = Math.min(...notes.map(n => n.m)), hi = Math.max(...notes.map(n => n.m));
    for (let s = -8; s <= 8; s++) {
      const bl = notes.filter(n => Music.isBlack(n.m + s)).length / notes.length;
      const c = bl * 60 + Math.abs(s) * .5 + Math.abs(Music.keyInfo(Music.transposeKey(key, s)).fifths) * 3 + Math.max(0, 57 - lo - s) * 3 + Math.max(0, hi + s - 81) * 3;
      if (c < bc) { bc = c; best = s; }
    }
    return best;
  }

  function leftHand(s, p, kind) {
    const out = [], chords = p.chords;
    if (!chords.length) return out;
    const [mn, md] = s.m.split('/').map(Number), compound = md === 8 && mn % 3 === 0;
    let prev = null;
    for (let b = 0; b < p.bars.length - 1; b++) {
      const b0 = p.bars[b], b1 = p.bars[b + 1];
      const cur = chords.filter(c => c.t <= b0 + eps).pop();
      const segs = [];
      if (cur) segs.push({ t: b0, sym: cur.sym });
      for (const c of chords) if (c.t > b0 + eps && c.t < b1 - eps) segs.push({ t: c.t, sym: c.sym });
      segs.forEach((g, i) => {
        const end = i + 1 < segs.length ? segs[i + 1].t : b1, len = end - g.t, c = Music.chord(g.sym);
        const mel = p.notes.filter(n => n.t < end - eps && n.t + n.d > g.t + eps).map(n => n.m);
        const ceil = Math.min(60, ...(mel.length ? mel : [72])) - 1;         // reste sous la mélodie
        let bass = 36 + c.bass; while (bass < 41) bass += 12; while (bass > ceil - 1) bass -= 12;
        const add = (t, d, ...ms) => { if (t < end - eps) for (const m of ms) out.push({ t, d: Math.min(d, end - t), m }); };
        if (kind === 'bas') { add(g.t, len, bass); return; }
        // accord serré, le plus proche du précédent
        const voic = lowLimit => {
          let best = null, bc = 1e9;
          const tones = c.tones.length > 3 ? [c.tones[0], c.tones[1], c.tones[3]] : c.tones;
          for (let inv = 0; inv < 3; inv++) for (let o = 3; o <= 4; o++) {
            const v = []; let m = 12 * o + tones[inv] + 0;
            for (let k = 0; k < 3; k++) { const pc = tones[(inv + k) % 3]; while (m % 12 !== pc) m++; v.push(m); m++; }
            if (v[2] > ceil || v[0] < lowLimit) continue;
            const cost = (prev ? v.reduce((a, m, k) => a + Math.abs(m - prev[k]), 0) : 0) + Math.abs(v[1] - 53) * .7 + (inv ? 1.5 : 0);
            if (cost < bc) { bc = cost; best = v; }
          }
          return best;
        };
        const v = voic(43) || voic(36) || [bass, bass + (c.iv[1]), bass + c.iv[2]].map(m => m > ceil ? m - 12 : m).sort((a, b) => a - b);
        prev = v;
        if (kind === 'acc') { add(g.t, len, ...v); return; }
        const pat = s.pat || 'alb', r = bass, f = bass + c.iv[2], third = bass + 12 + c.iv[1], cl = m => m > ceil ? m - 12 : m;
        const run = (step, seq) => { for (let k = 0, t = g.t; t < end - eps; k++, t += step) add(t, step, ...[].concat(seq[k % seq.length])); };
        if (compound) {
          if (pat === 'waltz8') run(.5, [r, v, v]);
          else run(.5, [r, f, cl(r + 12), cl(third), cl(r + 12), f]);
        } else if (pat === 'waltz') run(1, [r, v, v]);
        else if (pat === 'arp3') run(.5, [r, f, cl(r + 12), cl(third), cl(r + 12), f]);
        else if (pat === 'arp') run(.5, [r, f, cl(r + 12), cl(third), cl(r + 12), cl(third), cl(r + 12), f]);
        else if (pat === 'oom') { const st = barBeats(s) <= 2 ? .5 : 1; run(st, [r, v, f > ceil ? r : (bass - 12 + c.iv[2] >= 36 ? bass - 12 + c.iv[2] : r), v]); }
        else if (pat === 'pulse') run(.5, [r, r, cl(r + 12), r]);
        else run(.5, [v[0], v[2], v[1], v[2]]);
      });
    }
    return out;
  }
  const barBeats = s => { const [n, d] = s.m.split('/').map(Number); return n * 4 / d; };

  /** Doigtés probables : programmation dynamique main droite ; la main gauche est traitée en miroir. */
  function finger(notes, left) {
    const groups = [];
    for (const n of notes) { const g = groups[groups.length - 1]; if (g && Math.abs(g.t - n.t) < eps) g.n.push(n); else groups.push({ t: n.t, n: [n] }); }
    const ref = g => left ? -Math.min(...g.n.map(n => n.m)) : Math.max(...g.n.map(n => n.m));
    const singles = [];
    for (const g of groups) {
      g.n.sort((a, b) => left ? b.m - a.m : a.m - b.m);                 // du pouce vers le petit doigt
      const k = g.n.length, span = Math.abs(g.n[k - 1].m - g.n[0].m);
      if (k === 1) { singles.push(g); continue; }
      const f = k === 2 ? (span <= 2 ? [2, 3] : span <= 4 ? [1, 3] : span <= 6 ? [1, 4] : [1, 5]) : k === 3 ? (span > 7 && Math.abs(g.n[1].m - g.n[0].m) >= 5 ? [1, 4, 5] : [1, span <= 7 && Math.abs(g.n[1].m - g.n[0].m) <= 2 ? 2 : 3, 5]) : k === 4 ? [1, 2, 3, 5] : [1, 2, 3, 4, 5];
      g.n.forEach((n, i) => n.f = f[i]);
    }
    const REST = [0, 0, 2, 4, 5, 7];                                        // écart naturel depuis le pouce
    let cost = null, back = [];
    singles.forEach((g, i) => {
      const m = ref(g), blk = Music.isBlack(g.n[0].m), nc = [], bk = [];
      for (let f = 1; f <= 5; f++) {
        const own = (blk && f === 1 ? 2.5 : 0) + (blk && f === 5 ? 1 : 0) + (f === 4 ? .25 : 0) + (f === 5 ? .15 : 0);
        if (!cost) { nc[f] = own; continue; }
        let b = 1e9;
        const pg = singles[i - 1], d = m - ref(pg), gap = g.t - pg.t, pb = Music.isBlack(pg.n[0].m);
        for (let q = 1; q <= 5; q++) {
          const want = REST[f] - REST[q];
          let c;
          if (d === 0) c = f === q ? 0 : 2;
          else if (f === q) c = 3 + Math.abs(d) * .3;
          else if (d > 0 === want > 0) c = Math.abs(Math.abs(d) - Math.abs(want)) * (Math.abs(d) > Math.abs(want) ? .75 : 1);
          else if (d > 0 && f === 1 && q > 1 && q < 5 && d <= 3) c = 1.6 + (blk ? 2 : 0);   // passage du pouce
          else if (d < 0 && q === 1 && f > 1 && f < 5 && d >= -3) c = 1.6 + (pb ? 2 : 0);
          else c = 7 + Math.abs(d) * .3;
          c *= gap > 1.5 ? .5 : 1;
          if (cost[q] + c + own < b) { b = cost[q] + c + own; bk[f] = q; }
        }
        nc[f] = b;
      }
      cost = nc; back.push(bk);
    });
    if (singles.length) {
      let f = [1, 2, 3, 4, 5].reduce((a, b) => cost[b] < cost[a] ? b : a);
      for (let i = singles.length - 1; i >= 0; i--) { singles[i].n[0].f = f; f = back[i][f] || f; }
    }
  }

  /** Difficulté de 1 à 100, et son détail par compétence. */
  function rate(a) {
    const spb = 60 / a.bpm, secs = Math.max(4, a.len * spb), H = { R: [], L: [] };
    for (const h of 'RL') for (const n of a.notes.filter(n => n.h === h)) { const g = H[h][H[h].length - 1]; if (g && Math.abs(g.t - n.t) < eps) g.n.push(n); else H[h].push({ t: n.t, n: [n] }); }
    const pct = (v, p) => { if (!v.length) return 0; v = [...v].sort((x, y) => x - y); return v[Math.min(v.length - 1, Math.floor(p * v.length))]; };
    const speed = g => { const r = []; for (let i = 4; i < g.length; i++) r.push(4 / Math.max(.05, (g[i].t - g[i - 4].t) * spb)); return r.length ? .5 * pct(r, .5) + .5 * pct(r, .9) : g.length / secs; };
    const jump = g => { const r = []; for (let i = 1; i < g.length; i++) { const d = Math.abs(g[i].n[0].m - g[i - 1].n[0].m); r.push(Math.max(0, d - 4) / Math.max(.25, (g[i].t - g[i - 1].t) * spb)); } return r.length ? r.reduce((x, y) => x + y, 0) / r.length : 0; };
    const vR = speed(H.R), vL = speed(H.L), jR = jump(H.R), jL = jump(H.L);
    const all = a.notes.length || 1, blk = a.notes.filter(n => Music.isBlack(n.m)).length / all;
    const pol = g => g.length ? g.reduce((x, y) => x + y.n.length - 1, 0) / g.length : 0;
    const ms = a.notes.map(n => n.m), range = Math.max(...ms) - Math.min(...ms), pitches = new Set(ms).size;
    const durs = new Set(a.notes.map(n => Math.round(n.d * 24))).size;
    const off = a.notes.filter(n => Math.abs(n.t - a.pickup - Math.round(n.t - a.pickup)) > .05).length / all;
    const fine = a.notes.filter(n => { const q = ((n.t - a.pickup) * 2); return Math.abs(q - Math.round(q)) > .05; }).length / all;
    const rt = new Set(H.R.map(g => Math.round(g.t * 48))), lt = new Set(H.L.map(g => Math.round(g.t * 48)));
    const solo = H.L.length ? [...lt].filter(t => !rt.has(t)).length / lt.size : 0;
    const d = {
      agilite: 3 + 7.5 * Math.max(vR, vL * 1.15) + 1.6 * jR + 2 * jL,
      lecture: 2 + pitches * 1.15 + blk * 45 + Math.max(0, range - 12) * .35,
      rythme: 2 + durs * 2.6 + off * 26 + fine * 22,
      accords: (pol(H.R) * 16 + pol(H.L) * 11) * (1 + blk * .8),
      deuxmains: H.L.length ? 14 + Math.min(vL, 5) * 7 + solo * 14 + jL * 1.6 : 0,
    };
    for (const k in d) d[k] = Math.max(0, Math.min(100, d[k]));
    const v = Object.values(d).sort((x, y) => y - x);
    let total = .34 * v[0] + .26 * v[1] + .2 * v[2] + .12 * v[3] + .08 * v[4];
    total *= .9 + Math.min(.15, a.len / 600);
    return { total: Math.max(1, Math.min(100, Math.round(total * 1.25))), dims: d };
  }

  function kinds(s) {
    if (s.user) return s.kinds;
    const k = [];
    k.push('mel');
    if (!s.noarr && base(s).p.chords.length) k.push('bas', 'acc', 'pat');
    if (s.lh) k.push('orig');
    return k;
  }

  function get(s, kind) {
    const id = s.id + ':' + kind;
    if (cache[id]) return cache[id];
    if (s.user) return cache[id] = finish({ ...s.arr[kind], song: s, kind, id });
    const b = base(s), p = b.p;
    let R, L = [], key = s.key;
    if (kind === 'orig') { R = b.rh.flatMap(x => x.notes); L = b.lh.flatMap(x => x.notes); }
    else {
      const src = s.id === 'moonlight' ? b.rh.flatMap(x => x.notes) : p.notes;
      R = kind === 'pat' ? p.notes.map(n => ({ ...n })) : top(src);
      if (kind !== 'mel') L = leftHand(s, p, kind);
      const sh = kind === 'pat' && !s.user ? 0 : easyShift(R, s.key);
      R = R.map(n => ({ ...n, m: n.m + sh })); L = L.map(n => ({ ...n, m: n.m + sh }));
      key = Music.transposeKey(s.key, sh);
    }
    const notes = [...R.map(n => ({ ...n, h: 'R' })), ...L.map(n => ({ ...n, h: 'L' }))];
    const slow = { mel: .85, bas: .85, acc: .9, pat: 1, orig: 1 }[kind];
    return cache[id] = finish({ id, song: s, kind, notes, key, meter: s.m, bpm: Math.round(s.bpm * slow), bars: p.bars, len: p.len, pickup: p.pickup, barLen: p.barLen });
  }
  /** Tri, dédoublonnage, doigtés, difficulté : commun aux morceaux, exercices et imports. */
  function finish(a) {
    const seen = new Map();
    a.notes = a.notes.filter(n => n.m >= 21 && n.m <= 108).map(n => ({ t: n.t, d: n.d, m: n.m, h: n.h || 'R', f: n.f })).sort((x, y) => x.t - y.t || x.m - y.m);
    a.notes = a.notes.filter(n => { const k = Math.round(n.t * 96) + ':' + n.m; if (seen.has(k)) { const o = seen.get(k); o.d = Math.max(o.d, n.d); return false; } seen.set(k, n); return true; });
    a.notes.forEach((n, i) => n.i = i);
    if (!a.notes.some(n => n.f)) { finger(a.notes.filter(n => n.h === 'R'), false); finger(a.notes.filter(n => n.h === 'L'), true); }
    a.pickup = a.pickup || 0;
    a.hasL = a.notes.some(n => n.h === 'L'); a.hasR = a.notes.some(n => n.h === 'R');
    const r = rate(a); a.diff = r.total; a.dims = r.dims;
    return a;
  }
  /** Petit exercice à partir de texte ABC. */
  function quick(abc, o = {}) {
    const q = { key: o.key || 'C', meter: o.m || '4/4', L: o.L || 1 / 4 }, p = Music.parse(abc || 'z4|', q), l = o.lh ? Music.parse(o.lh, q) : null;
    const len = Math.max(p.len, l ? l.len : 0);
    const notes = [...(abc ? p.notes : []).map(n => ({ ...n, h: 'R' })), ...(l ? l.notes : []).map(n => ({ ...n, h: 'L' }))];
    return finish({ id: o.id || 'ex', kind: 'ex', title: o.t || 'Exercice', notes, key: q.key, meter: q.meter, bpm: o.bpm || 70, bars: abc ? p.bars : l.bars, len, pickup: p.pickup, barLen: p.barLen });
  }
  const level = d => Math.max(1, Math.min(10, Math.ceil(d / 8)));
  return { KINDS, kinds, get, quick, finish, level, finger, rate, leftHand, easyShift, cache };
})();
if (typeof module !== 'undefined') module.exports = Arrange;
