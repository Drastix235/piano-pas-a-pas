'use strict';
/* Exercices générés : gammes, accords, rythmes, et lecture à vue calibrée sur le niveau du joueur. */
const Drills = (() => {
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const SC = { maj: [0, 2, 4, 5, 7, 9, 11, 12], min: [0, 2, 3, 5, 7, 8, 11, 12] };
  const FIN = { R: { def: [1, 2, 3, 1, 2, 3, 4, 5], F: [1, 2, 3, 4, 1, 2, 3, 4], Bb: [2, 1, 2, 3, 1, 2, 3, 4], Eb: [2, 1, 2, 3, 4, 1, 2, 3] }, L: { def: [5, 4, 3, 2, 1, 3, 2, 1], Bb: [3, 2, 1, 4, 3, 2, 1, 2], Eb: [3, 2, 1, 4, 3, 2, 1, 2] } };
  function mk(notes, o) { const len = Math.ceil(Math.max(...notes.map(n => n.t + n.d)) / o.bl) * o.bl, bars = []; for (let t = 0; t <= len + 1e-6; t += o.bl) bars.push(t); return Arrange.finish({ id: o.id, kind: 'ex', title: o.title, key: o.key || 'C', meter: o.meter || '4/4', bpm: o.bpm || 80, notes, bars, len, pickup: 0, barLen: o.bl }); }
  function scale(key, hand = 'R', bpm = 80) {
    const k = Music.keyInfo(key), s = SC[k.minor ? 'min' : 'maj'], ns = [], up = s.map((x, i) => [x, i]), seq = [...up, ...up.slice(0, -1).reverse()];
    for (const h of hand === 'RL' ? 'RL' : hand) { let r = 60 + k.pc; if (k.pc > 7) r -= 12; if (h === 'L') r -= 12; const f = FIN[h][key] || FIN[h].def; seq.forEach(([x, i], j) => ns.push({ t: j * .5, d: j === seq.length - 1 ? 1 : .5, m: r + x, h, f: f[i] })); }
    return mk(ns, { id: `ex:gamme:${key}:${hand}`, title: `Gamme de ${Music.name(k.pc + 60, key).toLowerCase()}${k.minor ? ' mineur' : ' majeur'}`, key, bpm, bl: 4 });
  }
  function chords(key = 'C', hand = 'R', broken = false) {
    const k = Music.keyInfo(key), deg = k.minor ? [[0, 'm'], [8, ''], [3, ''], [10, ''], [0, 'm']] : [[0, ''], [7, ''], [9, 'm'], [5, ''], [0, '']], ns = []; let t = 0, prev = null;
    for (const [d, q] of deg) {
      const iv = q ? [0, 3, 7] : [0, 4, 7], root = (k.pc + d) % 12, c0 = hand === 'R' ? 62 : 50; let best = null, bc = 1e9;
      for (let inv = 0; inv < 3; inv++) for (let o = 3; o < 6; o++) { const v = [0, 1, 2].map(i => o * 12 + root + iv[(i + inv) % 3] + (i + inv > 2 ? 12 : 0)), c = prev ? v.reduce((a, m, i) => a + Math.abs(m - prev[i]), 0) + Math.abs(v[1] - c0) * .2 : Math.abs(v[0] - c0) + inv * 20; if (c < bc) { bc = c; best = v; } }
      prev = best; if (broken) [0, 1, 2, 1, 0, 1, 2, 1].forEach((i, j) => ns.push({ t: t + j * .5, d: .5, m: best[i], h: hand })); else best.forEach(m => ns.push({ t, d: 4, m, h: hand })); t += 4;
    }
    return mk(ns, { id: `ex:accords:${key}:${hand}:${+broken}`, title: `${broken ? 'Arpèges' : 'Accords'} en ${Music.name(k.pc + 60, key).toLowerCase()}`, key, bpm: broken ? 72 : 84, bl: 4 });
  }
  const RH = [[], ['GGGG|', 'G2GG|', 'GGG2|', 'G2G2|', 'GzGG|'], ['GG/G/GG|', 'G/G/GG2|', 'GGG/G/G|', 'GzG/G/G|', 'G/G/G/G/GG|'], ['G3/2G/GG|', 'G3/2G/G2|', 'z/G/GG/G/G|', 'G/GG/GG|', 'G3/2G/G/G/G|'], ['G/G//G//GGG|', 'G//G//G//G//GG2|', 'G/GG/z/G/G|', 'G3/4G//GG3/4G//G|', '(3G/G/G/GGG|'], ['z//G//G/z/G/G/GG/|', 'G//G/G//GG/G//G//G|', '(3G/G/G/(3G/G/G/G2|', 'G/GG/-G/GG/|', 'G3/4G//z/G/GG|']];
  const rhythm = l => Arrange.quick(Array.from({ length: 4 }, (_, i) => i === 3 ? 'G4|' : pick(RH[Math.max(1, Math.min(5, l - (Math.random() < .3 ? 1 : 0)))])).join(''), { t: `Rythme, niveau ${l}`, bpm: 70 + l * 5, id: 'ex:rythme:' + l });

  /** Phrase inédite, d'une difficulté proche de « target ». */
  function phrase(target, bars = 4) {
    let best = null, bd = 1e9; for (let i = 0; i < 40; i++) { const a = one(target * (.6 + Math.random() * .9), bars), d = Math.abs(a.diff - target); if (d < bd) { bd = d; best = a; } } best.id = 'ex:lecture'; best.title = 'Lecture à vue'; return best;
  }
  function one(lv, bars) {
    const key = lv < 16 ? 'C' : lv < 30 ? pick(['C', 'G', 'F', 'Am']) : lv < 45 ? pick(['G', 'F', 'D', 'Am', 'Em', 'Dm']) : pick(['D', 'Bb', 'A', 'Eb', 'Gm', 'Bm', 'Cm']), k = Music.keyInfo(key), sc = SC[k.minor ? 'min' : 'maj'].slice(0, 7);
    const scale = []; for (let m = 48; m < 90; m++) if (sc.includes((m - k.pc + 120) % 12)) scale.push(m); const root = scale.findIndex(m => m >= 60 && m % 12 === k.pc), span = lv < 12 ? 4 : lv < 25 ? 7 : 10;
    const three = lv > 14 && Math.random() < .3, bl = three ? 3 : 4, cells = lv < 12 ? [[1], [1], [2]] : lv < 28 ? [[1], [1], [2], [.5, .5]] : lv < 45 ? [[1], [.5, .5], [.5, .5], [1.5, .5]] : [[.5, .5], [.5, .25, .25], [.25, .25, .25, .25], [1.5, .5], [1]], prog = pick(k.minor ? [[0, 3, 4, 0], [0, 5, 3, 4]] : [[0, 3, 4, 0], [0, 5, 3, 4], [0, 4, 5, 3]]);
    const ns = []; let i = root + pick([0, 2, 4]);
    for (let b = 0; b < bars; b++) {
      const deg = b === bars - 1 ? 0 : prog[b % 4]; let t = b * bl; const end = t + bl;
      if (b === bars - 1) ns.push({ t, d: bl, m: scale[root + (i > root + 4 ? 7 : 0)], h: 'R' });
      else while (t < end - .01) { let c = pick(cells); if (c.reduce((x, y) => x + y) > end - t + .01) c = [1]; for (const d of c) { ns.push({ t, d, m: scale[i], h: 'R' }); t += d; const mv = lv < 12 ? pick([-1, 1, 1, -1, 0]) : pick([-1, 1, -1, 1, 2, -2, lv > 30 ? 3 : 1, lv > 30 ? -4 : -1]); i = Math.max(root - (lv > 25 ? 3 : 0), Math.min(root + span, i + mv)); } }
      if (lv >= 15) { const r = root - 7 + deg - (deg > 3 ? 7 : 0), T = b * bl, tri = [0, 2, 4].map(q => scale[Math.max(0, r + q)]); if (lv < 28) ns.push({ t: T, d: bl, m: tri[0], h: 'L' }); else if (lv < 42) tri.forEach(m => ns.push({ t: T, d: bl, m, h: 'L' })); else for (let q = 0; q < bl; q += .5) ns.push({ t: T + q, d: .5, m: tri[[0, 2, 1, 2][(q * 2) % 4]], h: 'L' }); }
    }
    return mk(ns, { id: 'ex', title: '', key, meter: bl + '/4', bl, bpm: Math.round(62 + lv * .6) });
  }
  return { scale, chords, rhythm, phrase, pick };
})();
if (typeof module !== 'undefined') module.exports = Drills;
