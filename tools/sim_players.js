'use strict';
/* Pianistes simulés, tous différents : niveau par compétence, main faible, sensibilité à la vitesse, régularité, vitesse d'apprentissage.
   Sert à entraîner l'IA de niveau (train_brain.py) et à la contrôler (check_brain.js).
   En ligne de commande : node sim_players.js <joueurs> <graine> <sortie.bin>  */
const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const K = ['agilite', 'lecture', 'rythme', 'accords', 'deuxmains'], clip = (v, a, b) => Math.max(a, Math.min(b, v)), sig = x => 1 / (1 + Math.exp(-x));
function player(r) {
  const N = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.2832 * r()), g = 2 + 86 * r() ** 1.5;
  const eq = r() < .2 ? 0 : 1, z = { N, g, d: {}, s: 7 * Math.exp(N() * .35), b: 1.4 + N() * .35, a: clip(.5 + N() * .15, .15, .85), one: clip(.62 + N() * .12, .35, .95), wait: clip(.8 + N() * .08, .55, 1), hand: N() * 7, learn: r() < .25 ? 0 : .5 * Math.exp(N() * .8), rep: r() < .3 ? .75 : .35, hear: r() < .7, noise: .02 + r() * .07, fam: r() < .3 ? 0 : 8 * r(), day: 1 + r() * 3 };
  for (const k of K) z.d[k] = clip(g * (k === 'accords' ? 1 - eq * .15 : k === 'deuxmains' ? 1 - eq * .25 : 1) + N() * (2 + g * .15) * eq, 1, 100);
  z.start = clip(g + N() * 9, 3, 80); z.seen = {}; return z;
}
/** Réussite moyenne attendue sur une carte de morceau. */
function truth(z, a, o) {
  let w = 0, s = 0; for (const k in a.dims) { const x = a.dims[k] ** 1.5; w += x; s += x * z.d[k]; }
  let d = a.diff * (1 - z.a + z.a * Math.min(1.2, o.speed)), m = .35 * z.g + .65 * (w ? s / w : z.g); if (a.hasL && a.hasR && o.hands !== 'RL') d *= z.one; if (o.mode === 'wait') d *= z.wait;
  if (o.hands !== 'RL') m += (o.hands === 'R' ? 1 : -1) * z.hand * .6; m += z.fam * (1 - Math.exp(-(z.seen[a.id] || 0) / 3));
  return sig((m - d) / z.s + z.b);
}
/** Le joueur joue : renvoie le résultat mesuré et progresse un peu. */
function play(z, a, o) {
  const e = truth(z, a, o), form = z.form = (z.form || 0) * .6 + z.N() * z.day * .5, l = Math.log(clip(e, .001, .999) / (1 - clip(e, .001, .999))), acc = clip(sig(l + form / z.s) + z.N() * z.noise, 0, 1), both = o.hands === 'RL' && a.hasL && a.hasR && z.hear, sp = both ? clip(z.hand / z.s * .12 + z.N() * .03, -.3, .3) : 0;
  z.seen[a.id] = (z.seen[a.id] || 0) + 1; const gain = z.learn * 4 * e * (1 - e) * clip(1 - (z.g - a.diff) / 30, 0, 1.2) * (1 - z.g / 110); z.g = Math.min(100, z.g + gain * .6); const mx = Math.max(1, ...Object.values(a.dims)); for (const k of K) z.d[k] = Math.min(100, z.d[k] + gain * (a.dims[k] || 0) / mx);
  return { ...o, part: 1, acc, handL: both ? clip(acc - sp, 0, 1) : null, handR: both ? clip(acc + sp, 0, 1) : null };
}
/** Choix d'un morceau comme dans la vraie vie : souvent proche du niveau, parfois une reprise ou un coup de tête. */
function choose(z, r, cards, last) {
  const x = r(), sp = r() < .5 ? 1 : .4 + .05 * Math.floor(r() * 12), h = r() < .68 ? 'RL' : r() < .6 ? 'R' : 'L', o = { speed: sp, hands: h, mode: r() < .2 ? 'wait' : 'flow' };
  let a; if (last && x < z.rep) a = last; else if (r() < .2) a = cards[Math.floor(r() * cards.length)]; else { const t = z.g + (r() - .4) * 24; for (let i = 0; i < 40; i++) { const c = cards[Math.floor(r() * cards.length)]; if (!a || Math.abs(c.diff - t) < Math.abs(a.diff - t)) a = c; if (Math.abs(a.diff - t) < 2) break; } }
  if (!a.hasL || !a.hasR) o.hands = 'RL'; return [a, o];
}
module.exports = { rng, player, truth, play, choose, K };
if (require.main === module) {
  require('./lib_env.js')(); const Brain = global.Brain, [, , n, seed, out] = process.argv, r = rng(+seed), T = 40, cards = SONGS.flatMap(s => ['f', 'm', 'd'].map(k => Arrange.info(s, k)));
  /* par pas : entrée mémoire (NX), puis deux questions = forme (NC) + difficulté + vitesse + réponse */
  const { NX, NC } = Brain, W = NX + 2 * (NC + 3), F = new Float32Array(n * (T * W + 1)); let p = 0;
  for (let i = 0; i < n; i++) {
    const z = player(r), mem = []; let last; F[p++] = z.start / 100;
    for (let t = 0; t < T; t++) {
      const [a, o] = choose(z, r, cards, last), [b, q] = choose(z, r, cards, r() < .3 ? a : null), tb = truth(z, b, q), cb = Brain.shape(b, q, mem), ca = Brain.shape(a, o, mem), res = play(z, a, o), rec = Brain.record(a, res); last = a;
      F.set(Brain.input(rec, mem), p); p += NX; for (const [c, x, y, u] of [[ca, a, o, res.acc], [cb, b, q, tb]]) { F.set(c, p); p += NC; F[p++] = x.diff / 100; F[p++] = Math.min(1.2, y.speed); F[p++] = u; } mem.push(rec);
    }
  }
  require('fs').writeFileSync(out, Buffer.from(F.buffer)); console.log(n, 'joueurs', NX, NC, T);
}
