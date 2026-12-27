'use strict';
/* Transforme un morceau en trois niveaux (facile, moyen, difficile), propose les doigtés et
   mesure la difficulté de chacun (échelle 1 à 100). Les anciennes versions (mel, bas, acc, pat, orig)
   restent disponibles : les leçons s'en servent et elles composent les niveaux des chansons à accords. */
const Arrange = (() => {
  const KINDS = {
    mel: { n: 'Mélodie', d: 'Main droite seule, dans une tonalité facile' },
    bas: { n: 'Mélodie et basses', d: 'Une note tenue à la main gauche' },
    acc: { n: 'Avec accords', d: 'Accords plaqués à la main gauche' },
    pat: { n: 'Arrangé', d: 'Accompagnement en mouvement' },
    orig: { n: 'Version complète', d: 'Les deux mains, au plus près de l’œuvre' },
  };
  const LEVELS = {
    f: { n: 'Facile', d: 'L’essentiel de l’air, avec de simples basses' },
    m: { n: 'Moyen', d: 'Plus de notes et de vrais accords' },
    d: { n: 'Difficile', d: 'Le morceau complet, à la vraie vitesse' },
  };
  Object.assign(KINDS, LEVELS);
  const cache = {};
  const eps = 1e-4;

  /** Notes compactées par tools/build_library.js : [main + hauteur, écart, durée], temps en 1/48 de noire. */
  function unpack(b64) {
    const x = atob(b64), R = [], L = []; let i = 0, t = 0;
    const v = () => { let r = 0, k = 0, c; do { c = x.charCodeAt(i++); r |= (c & 127) << k; k += 7; } while (c & 128); return r; };
    while (i < x.length) { const c = x.charCodeAt(i++); t += v(); const d = v(); (c & 128 ? L : R).push({ t: t / 48, d: d / 48, m: c & 127 }); }
    return { R, L };
  }
  /** L'inverse de unpack, pour les morceaux importés. */
  function pack64(R, L) {
    const a = [...R.map(n => [n, 0]), ...L.map(n => [n, 128])].map(([n, h]) => ({ T: Math.round(n.t * 48), D: Math.max(1, Math.round(n.d * 48)), c: h | n.m })).sort((x, y) => x.T - y.T || (x.c & 127) - (y.c & 127)); let o = '', t = 0;
    const v = x => { while (x > 127) { o += String.fromCharCode(x & 127 | 128); x >>= 7; } o += String.fromCharCode(x); };
    for (const n of a) { o += String.fromCharCode(n.c); v(n.T - t); v(n.D); t = n.T; } return btoa(o);
  }
  /** Calcule une fois pour toutes les fiches des trois niveaux d'un morceau. */
  function card(s) {
    const v = {}; for (const k of ['f', 'm', 'd']) { const a = get(s, k), d = a.dims; v[k] = [a.diff, ...['agilite', 'lecture', 'rythme', 'accords', 'deuxmains'].map(x => Math.round(d[x])), (a.hasL ? 1 : 0) + (a.hasR ? 2 : 0), Math.round(a.len * 60 / a.bpm), a.bpm, a.key, a.bars.length - 1]; delete cache[s.id + ':' + k]; }
    s.v = v; wave(s); delete s._base; return s;
  }
  /** Forme commune : les deux mains, les mesures et les accords éventuels. */
  function base(s) {
    if (s._base) return s._base;
    if (s.b || s.raw) {
      const u = s.b ? unpack(s.b) : { R: s.raw.R.map(([t, d, m]) => ({ t, d, m })), L: s.raw.L.map(([t, d, m]) => ({ t, d, m })) }, bars = [0], barLen = barBeats(s);
      if (s.pu) bars.push(s.pu); for (const [l, n] of s.bl) for (let k = 0; k < n; k++) bars.push(bars[bars.length - 1] + l);
      const p = { notes: u.R, chords: (s.ch || []).map(([t, sym]) => ({ t, sym })), bars, len: bars[bars.length - 1], pickup: s.pu || 0, barLen };
      return s._base = { R: u.R, L: u.L, p };
    }
    const o = { key: s.key, meter: s.m, L: s.L };
    const rh = [].concat(s.rh).map(x => Music.parse(x, o)), lh = [].concat(s.lh || []).map(x => Music.parse(x, o));
    return s._base = { rh, lh, p: rh[0], R: rh.flatMap(x => x.notes), L: lh.flatMap(x => x.notes) };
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
      g.n.forEach((n, i) => n.f = f[Math.min(4, i)]);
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
    total *= 1.25; if (total > 55) total = 55 + (total - 55) * .6;              // garde de la place pour classer les morceaux virtuoses
    return { total: Math.max(1, Math.min(100, Math.round(total))), dims: d };
  }

  const ORDER = ['f', 'm', 'd'];
  const kinds = () => ORDER;

  /* ---------- allègement d'une partition à deux mains ---------- */
  const groupsOf = ns => { const g = []; for (const n of [...ns].sort((a, b) => a.t - b.t || a.m - b.m)) { const l = g[g.length - 1]; if (l && Math.abs(l.t - n.t) < eps) l.n.push(n); else g.push({ t: n.t, n: [n] }); } return g; };
  /** Garde les attaques les plus importantes (temps forts d'abord), espacées d'au moins gap noires. */
  function thin(gs, gap, p, up, grid) {
    const bi = t => { let a = 0, b = p.bars.length - 1; while (a < b) { const c = (a + b + 1) >> 1; if (p.bars[c] <= t + eps) a = c; else b = c - 1; } return a; }, av = gs.reduce((s, g) => s + (up ? g.n[g.n.length - 1].m : g.n[0].m), 0) / (gs.length || 1);
    if (grid) { const f = gs.filter(g => { const b = bi(g.t); let x = g.t - p.bars[b]; if (b === 0 && p.pickup) x += p.barLen - p.pickup; return Math.abs(x / grid - Math.round(x / grid)) < .01; }); if (f.length > 7) gs = f; }
    const w = gs.map((g, i) => { const b = bi(g.t); let x = g.t - p.bars[b]; if (b === 0 && p.pickup) x += p.barLen - p.pickup; const on = q => Math.abs(x / q - Math.round(x / q)) < .01, h = up ? g.n[g.n.length - 1].m - av : av - g.n[0].m;
      return (x < .01 ? 8 : on(p.barLen / 2) ? 6 : on(1) ? 4.5 : on(.5) ? 2.5 : on(.25) ? 1 : .4) + Math.max(-1, Math.min(1.2, h / 9)) + Math.min(1.5, ((gs[i + 1] ? gs[i + 1].t : g.t + 1) - g.t) * .8); });
    const keep = [], ts = []; const free = t => { let a = 0, b = ts.length; while (a < b) { const c = (a + b) >> 1; if (ts[c] < t) a = c + 1; else b = c; } if (a < ts.length && ts[a] - t < gap - eps || a > 0 && t - ts[a - 1] < gap - eps) return -1; return a; };
    for (const i of gs.map((_, i) => i).sort((a, b) => w[b] - w[a] || a - b)) { const k = free(gs[i].t); if (k >= 0) { ts.splice(k, 0, gs[i].t); keep.push(gs[i]); } }
    return keep.sort((a, b) => a.t - b.t);
  }
  /** Prolonge chaque note jusqu'à la suivante, sans traverser les vrais silences. */
  function hold(gs, all, len) {
    const end = all.map(n => n.t + n.d).sort((a, b) => a - b);
    return gs.flatMap((g, i) => { const nx = gs[i + 1] ? gs[i + 1].t : len; let e = Math.max(...g.n.map(n => n.t + n.d)); for (const x of end) if (x > e && x <= nx + eps && x - e < 1.01) e = x; const d = Math.max(.25, Math.min(nx, e, g.t + 4) - g.t); return g.n.map(n => ({ t: n.t, d, m: n.m })); });
  }
  // [écart main droite, écart main gauche (secondes), grille rythmique (noires)]
  const LADDER = { f: [[.36, .8, .5], [.46, 1, .5], [.55, 1.3, 1], [.8, 1.7, 1], [1.05, 2.2, 1], [1.4, 2.8, 2]], m: [[.12, .2, 0], [.17, .27, 0], [.23, .36, .25], [.3, .46, .25], [.4, .62, .5], [.52, .85, .5]] };
  /** Début du morceau, coupé à une mesure : une version facile n'a pas à durer dix minutes. */
  function crop(b, secs, bpm) { const p = b.p, max = secs * bpm / 60; if (p.len <= max * 1.3) return b; let i = p.bars.findIndex(t => t >= max); i = Math.min(p.bars.length - 1, Math.max(8, Math.round((i - (p.pickup ? 1 : 0)) / 8) * 8 + (p.pickup ? 1 : 0))); const len = p.bars[i], cut = ns => ns.filter(n => n.t < len - eps).map(n => ({ ...n, d: Math.min(n.d, len - n.t) })); return { R: cut(b.R), L: cut(b.L), p: { ...p, bars: p.bars.slice(0, i + 1), len } }; }
  const snap = d => [4, 3, 2, 1.5, 1, .5].find(v => v <= d + .02) || d;
  function lighten(b, s, lvl, step, bpm) {
    const [gr, gl, grid] = LADDER[lvl][step], q = bpm / 60, p = b.p, easy = lvl === 'f'; let R = b.R, L = b.L; if (!R.length) { R = L; L = []; }
    const rg = thin(groupsOf(R), gr * q, p, true, grid).map(g => { const h = g.n[g.n.length - 1]; if (easy || g.n.length < 2) return { t: g.t, n: [h] }; const o = g.n.filter(n => h.m - n.m <= 9 && h.m - n.m >= 3)[0]; return { t: g.t, n: o ? [o, h] : [h] }; });
    const lg = thin(groupsOf(L), gl * q, p, false, grid).map(g => { const l = g.n[0]; if (easy || g.n.length < 2) return { t: g.t, n: [l] }; const o = g.n.filter(n => n.m - l.m <= 12).pop(); return { t: g.t, n: o === l ? [l] : [l, o] }; });
    const RR = hold(rg, R, p.len), LL = hold(lg, L, p.len);
    if (easy) { for (const n of [...RR, ...LL]) n.d = snap(n.d); for (const n of LL) while (n.m < 40) n.m += 12; for (const n of RR) { while (n.m > 86) n.m -= 12; while (n.m < 55) n.m += 12; } const at = RR.sort((a, b) => a.t - b.t); for (const n of LL) { const c = at.filter(x => x.t < n.t + n.d - eps && x.t + x.d > n.t + eps); while (c.some(x => x.m <= n.m) && n.m > 40) n.m -= 12; } }
    return { R: RR, L: LL };
  }
  const pack = (s, id, kind, b, R, L, key, bpm) => finish({ id, song: s, kind, notes: [...R.map(n => ({ ...n, h: 'R' })), ...L.map(n => ({ ...n, h: 'L' }))], key, meter: s.m, bpm: Math.max(30, Math.round(bpm)), bars: b.p.bars, len: b.p.len, pickup: b.p.pickup, barLen: b.p.barLen });
  const shiftAll = (ns, k) => ns.map(n => ({ ...n, m: n.m + k }));
  function build(s, k) {
    const b = base(s), id = s.id + ':' + k, lead = b.p.chords.length > 0 && !s.noarr;
    if (k === 'd') return lead && !b.L.length ? pack(s, id, k, b, b.R, leftHand(s, b.p, 'pat'), s.key, s.bpm) : pack(s, id, k, b, b.R, b.L, s.key, s.bpm);
    const top_ = get(s, 'd').diff, goal = k === 'f' ? Math.max(9, Math.min(24, top_ * .5)) : Math.max(14, Math.min(52, top_ * .76)); let best = null;
    if (lead) {
      const T = top(b.R), sh = easyShift(T, s.key), key = Music.transposeKey(s.key, sh), L = shiftAll(leftHand(s, b.p, k === 'f' ? 'bas' : 'acc'), sh), bpm = s.bpm * (k === 'f' ? .82 : .9);
      best = pack(s, id, k, b, shiftAll(T, sh), L, key, bpm); if (k === 'm' || best.diff <= 26) return best;
      for (const g of [.2, .3, .4]) { best = pack(s, id, k, b, shiftAll(hold(thin(groupsOf(T), g * bpm / 60, b.p, true), T, b.p.len), sh), L, key, bpm); if (best.diff <= 24) break; } return best;
    }
    const bpm = s.bpm * (k === 'f' ? .78 : .9), c = crop(b, k === 'f' ? 100 : 220, bpm);
    for (let i = 0; i < 6; i++) { const r = lighten(c, s, k, i, bpm), sh = k === 'f' ? easyShift(r.R.length ? r.R : r.L, s.key) : 0, a = pack(s, id, k, c, shiftAll(r.R, sh), shiftAll(r.L, sh), Music.transposeKey(s.key, sh), bpm); if (!best || a.diff < best.diff) best = a; if (a.diff <= goal) break; }
    return best;
  }
  /** Fiche d'un niveau (difficulté, durée…) sans décoder les notes quand la bibliothèque l'a déjà calculée. */
  const INF = {};
  function info(s, k) {
    const id = s.id + ':' + k; if (INF[id]) return INF[id]; const v = s.v && s.v[k];
    if (!v) { const a = get(s, k); return INF[id] = { id, song: s, kind: k, diff: a.diff, dims: a.dims, hasL: a.hasL, hasR: a.hasR, secs: a.len * 60 / a.bpm, bpm: a.bpm, key: a.key, nb: a.bars.length - 1 }; }
    const [diff, a, l, r, c, d, h, secs, bpm, key, nb] = v; return INF[id] = { id, song: s, kind: k, diff, dims: { agilite: a, lecture: l, rythme: r, accords: c, deuxmains: d }, hasL: (h & 1) > 0, hasR: (h & 2) > 0, secs, bpm, key, nb };
  }
  /** Silhouette de la mélodie : 48 hauteurs de 0 à 9, dessinées sur la pochette. */
  function wave(s) { if (s.w) return s.w; const b = base(s), r = groupsOf(b.R.length ? b.R : b.L).map(g => g.n[g.n.length - 1].m), n = 48, o = []; for (let i = 0; i < n; i++) o.push(r[Math.floor(i * Math.min(r.length, 96) / n)] || 60); const lo = Math.min(...o), hi = Math.max(...o, lo + 1); return s.w = o.map(m => Math.round((m - lo) / (hi - lo) * 9)).join(''); }

  function get(s, kind) {
    const id = s.id + ':' + kind;
    if (cache[id]) return cache[id];
    if (LEVELS[kind]) return cache[id] = build(s, kind);
    const b = base(s), p = b.p;
    let R, L = [], key = s.key;
    if (kind === 'orig') { R = b.R; L = b.L; }
    else {
      const src = s.id === 'moonlight' ? b.R : p.notes;
      R = kind === 'pat' ? p.notes.map(n => ({ ...n })) : top(src);
      if (kind !== 'mel') L = leftHand(s, p, kind);
      const sh = kind === 'pat' ? 0 : easyShift(R, s.key);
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
  const STEPS = [13, 17, 21, 26, 32, 40, 49, 59, 69];
  const level = d => 1 + STEPS.filter(x => d >= x).length;
  return { KINDS, LEVELS, kinds, get, info, wave, base, quick, finish, level, finger, rate, leftHand, easyShift, pack64, card, cache };
})();
if (typeof module !== 'undefined') module.exports = Arrange;
