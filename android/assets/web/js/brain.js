'use strict';
/* L'IA de niveau : un petit réseau de neurones récurrent (GRU) qui tourne sur le téléphone, sans connexion.
   Il relit tes passages dans l'ordre, s'en fait une idée de toi (son « état »), puis prévoit ta réussite sur n'importe quel morceau,
   à n'importe quelle vitesse, avec une main ou deux. Ses poids viennent de tools/train_brain.py. */
const Brain = (() => {
  const DIM = ['agilite', 'lecture', 'rythme', 'accords', 'deuxmains'], NX = 17, NC = 10, KEEP = 160, sig = x => 1 / (1 + Math.exp(-x));
  let M = null;
  const prof = d => { let w = 0; const v = DIM.map(k => { const x = (d[k] || 0) ** 1.5; w += x; return x; }); return v.map(x => w ? x / w : .2); };
  const seen = (id, mem) => { let k = 0; for (const x of mem) if (x.id === id) k++; return 1 - Math.exp(-k / 3); };
  /** Ce qu'on retient d'un passage. */
  function record(a, r) { const n = v => v == null ? null : +v.toFixed(3); return { id: a.id || '', f: +a.diff.toFixed(1), d: prof(a.dims).map(n), b: a.hasL && a.hasR ? 1 : 0, h: r.hands || 'RL', w: r.mode === 'wait' ? 1 : 0, s: r.speed ?? 1, p: n(r.part ?? 1), a: n(r.acc), l: n(r.handL), r: n(r.handR) }; }
  /** Passage → entrée du réseau. */
  const input = (x, mem) => [...x.d, x.f / 100, Math.min(1.2, x.s), x.b, x.h === 'R' && x.b ? 1 : 0, x.h === 'L' && x.b ? 1 : 0, x.w, 1, x.a, x.a * x.f / 50, x.l == null || x.r == null ? 0 : (x.r - x.l) * 4, x.l == null || x.r == null ? 0 : 1, seen(x.id, mem)];
  /** Question posée au réseau : la forme du morceau et la façon de le jouer (la difficulté et la vitesse sont traitées à part, pour que plus dur ou plus vite ne soit jamais jugé plus facile). */
  const shape = (a, o, mem, k) => { const b = a.hasL && a.hasR ? 1 : 0, h = o.hands || 'RL'; return [...prof(a.dims), b, h === 'R' && b ? 1 : 0, h === 'L' && b ? 1 : 0, o.mode === 'wait' ? 1 : 0, k ?? seen(a.id, mem)]; };
  function load(o) { const b = Uint8Array.from(atob(o.w), c => c.charCodeAt(0)), q = new Int16Array(b.buffer); let p = 0; M = { H: o.H, J: o.J }; for (const [k, n, s] of o.t) { M[k] = Float32Array.from(q.subarray(p, p + n), v => v * s); p += n; } }
  const affine = (W, b, x, n) => { const m = x.length, o = new Float32Array(n); for (let i = 0; i < n; i++) { let s = b[i]; for (let j = 0; j < m; j++) s += W[i * m + j] * x[j]; o[i] = s; } return o; };
  const first = lvl => affine(M.I, M.i, [lvl / 100], M.H).map(Math.tanh);
  function step(h, x) {
    const H = M.H, v = [...x, ...h], z = affine(M.Z, M.z, v, H).map(sig), r = affine(M.R, M.r, v, H).map(sig), c = affine(M.C, M.c, [...x, ...h.map((q, i) => q * r[i])], H).map(Math.tanh);
    return h.map((q, i) => q + z[i] * (c[i] - q));
  }
  /** État du joueur, recalculé seulement pour les nouveaux passages. */
  const cache = new WeakMap();
  function state(p) {
    const m = p.mem ||= []; p.start ??= p.g; let c = cache.get(p);
    if (!c || c.m !== m || c.start !== p.start || c.n > m.length || c.first !== m[0]) c = { m, start: p.start, first: m[0], n: 0, h: first(p.start), cnt: {} };
    for (; c.n < m.length; c.n++) { c.h = step(c.h, input(m[c.n], m.slice(0, c.n))); c.cnt[m[c.n].id] = (c.cnt[m[c.n].id] || 0) + 1; }
    cache.set(p, c); return c;
  }
  /** Sorties : niveau face à ce morceau, étalement, sensibilité à la vitesse, plus le lien avec la correction personnelle. */
  function read(h, q) { const o = affine(M.O, M.o, affine(M.Q, M.q, [...h, ...q], M.J).map(Math.tanh), 3); return { m: 50 + 50 * o[0], s: 7 * Math.exp(.6 * Math.tanh(o[1])), v: sig(o[2]) }; }
  const logit = (x, diff, sp) => (x.m - diff * (1 - x.v + x.v * Math.min(1.2, sp))) / x.s + 1.4;
  /** p.fit : décalage appris sur les vraies erreurs de prévision de CE joueur. */
  const ask = (p, a, o) => { const c = state(p), k = c.cnt[a.id], x = read(c.h, shape(a, o, null, k ? 1 - Math.exp(-k / 3) : 0)); x.m += p.nudge || 0; return x; };
  const predict = (p, a, o = {}) => sig(logit(ask(p, a, o), a.diff, o.speed ?? 1) + (p.fit || 0));
  function learn(p, a, r) {
    const e = predict(p, a, r); p.fit = Math.max(-1.2, Math.min(1.2, (p.fit || 0) * .97 + .25 * (r.acc - e))); p.nudge = (p.nudge || 0) * .8;
    p.mem.push(record(a, r)); if (p.mem.length > KEEP) { p.start = level(p); p.mem = p.mem.slice(-KEEP / 2); } return e;
  }
  const flat = { diff: 40, dims: { agilite: 40, lecture: 40, rythme: 40, accords: 28, deuxmains: 28 }, hasL: true, hasR: true };
  const one = k => ({ ...flat, dims: Object.fromEntries(DIM.map(d => [d, d === k ? 40 : 14])) });
  const cl = v => Math.max(1, Math.min(100, v)), level = p => { const x = ask(p, flat, {}); return cl(x.m + (p.fit || 0) * x.s); }, levels = p => Object.fromEntries(DIM.map(k => { const x = ask(p, one(k), {}); return [k, cl(x.m + (p.fit || 0) * x.s)]; }));
  if (typeof BRAIN !== 'undefined') load(BRAIN);
  return { DIM, NX, NC, record, input, shape, load, predict, learn, level, levels, state, get on() { return !!M; } };
})();
