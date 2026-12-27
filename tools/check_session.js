'use strict';
/* Joue des morceaux avec un pianiste simulé : notation, retour en arrière, attente, micro. */
require('./lib_env.js')(); const assert = require('assert');
function sim(a, o, { err = 0, jit = 0, lag = 0, wrong = 0, skipAfter = 1e9, forget = null, never = null, max = 6e5 } = {}) {
  let res = null, slow = 0, now = 0, log = []; const q = [], tries = new Map(); const s = new Session(a, { ...o, cb: { end: r => res = r, assist: d => { if (d < 0) slow++; }, rewind: (g, to, k, hold) => { log.push([g.t, to, k, hold]); q.length = 0; seen.clear(); } } }); const seen = new Set();
  for (let i = 0; i < max && !res; i++) {
    now += 1000 / 60; s.tick(1 / 60, now); if (s.rw) continue; if (s.hold === s.gi && s.waitT > 1 && !never) { s.waitT = 0; seen.delete(s.g[s.gi]); }
    for (let j = s.gi; j < s.g.length && s.g[j].t <= s.pos + 1e-3; j++) { const g = s.g[j]; if (seen.has(g)) continue; seen.add(g); if (g.t > skipAfter || g === never?.(s)) continue; const k = tries.get(g) || 0; tries.set(g, k + 1); if (forget && s.g.indexOf(g) === forget[0] && k < forget[1]) continue; for (const n of g.n) { if (Math.random() < err && o.mode === 'flow') continue; if (Math.random() < wrong) q.push([now + 5, n.m + 1]); q.push([now + lag + 20 + Math.random() * jit, n.m]); } }
    for (let k = 0; k < q.length; k++) if (q[k][0] <= now) { s.play({ m: q[k][1], t: q[k][0] - lag, conf: 1, src: o.src || 'touch' }, now); q.splice(k--, 1); }
  }
  return { ...(res || {}), done: !!res, slow, log, s };
}
const part = +process.argv[2] || 0, of = +process.argv[3] || 1; let n = 0; const T = Date.now();
const pick = SONGS.filter((s, i) => !s.src || i % 9 === 0).filter((_, i) => i % of === part);
for (const s of pick) { for (const k of Arrange.kinds(s)) { const a = Arrange.get(s, k); if (a.notes.length > 1500) continue; for (const [mode, rewind] of [['wait', false], ['flow', false], ['flow', true]]) for (const hands of ['RL', 'R', 'L']) { const r = sim(a, { mode, rewind, hands }); assert(r.done, `ne finit pas : ${a.id} ${mode} ${hands}`); assert(r.acc > .97, `${a.id} ${mode} ${hands} ${r.acc}`); assert(!r.rewinds, a.id + ' retour sans raison'); n++; } } for (const k in Arrange.cache) delete Arrange.cache[k]; }
console.log(n, 'passages parfaits : tous notés plus de 97 %, sans retour en arrière', Date.now() - T, 'ms');
if (part === 0) {
  const a = Arrange.get(SONGS.find(s => s.id === 'ode'), 'f'), N = 14;
  for (const src of ['touch', 'midi', 'mic']) for (const k of [1, 2, 3, 5]) { const r = sim(a, { mode: 'flow', rewind: true, src }, { forget: [N, k] }); assert(r.done, `${src} : bloqué après ${k} oublis`); assert(r.rewinds >= Math.min(k, 3), `${src} ${k} oublis -> ${r.rewinds} retours`); assert(r.log.every(l => l[1] < l[0])); assert(r.acc < 1 && r.acc > .8); if (src === 'touch') console.log(`note oubliée ${k} fois : ${r.rewinds} retours, arrêt sur la note : ${r.log.some(l => l[3]) ? 'oui' : 'non'}, score ${Math.round(r.acc * 100)} %`); }
  const r = sim(a, { mode: 'flow', rewind: true }, { never: s => s.g[N], max: 60 * 240 }); assert(!r.done && r.s.gi === N, 'le morceau doit attendre la note'); assert(r.s.stuck); r.s.skip(); assert(r.s.gi === N + 1); console.log('note jamais jouée : le morceau ne la dépasse pas (4 minutes), puis « Passer » le débloque');
  const c = Arrange.get(SONGS.find(s => s.id === 'ode'), 'm'), mic = new Session(c, { mode: 'flow', rewind: true, src: 'mic' }); const g = mic.g.find(g => g.n.length >= 4); g.n.slice(0, 3).forEach(n => g.hit.set(n.m, 1)); assert(mic.enough(g)); const usb = new Session(c, { mode: 'flow', rewind: true, src: 'midi' }), g2 = usb.g.find(g => g.n.length >= 4); g2.n.slice(0, 3).forEach(n => g2.hit.set(n.m, 1)); assert(!usb.enough(g2)); console.log('accord incomplet : accepté au micro, refusé en USB');
  const f = (l, r) => console.log(l.padEnd(34), Math.round(r.acc * 100) + ' %', '★'.repeat(r.stars), `fautes ${r.wrongs}, retours ${r.rewinds}, ralentissements ${r.slow}, rythme ${r.rhythm == null ? '-' : Math.round(r.rhythm * 100)}, justesse ${Math.round(r.right * 100)}, mesures faibles ${r.weak.slice(0, 4).map(w => w.b + 1)}`);
  f('retour auto, 15 % de notes oubliées', sim(a, { mode: 'flow', rewind: true }, { err: .15 })); f('concert, 15 % oubliées', sim(a, { mode: 'flow' }, { err: .15 })); f('concert, décalages jusqu’à 130 ms', sim(a, { mode: 'flow' }, { jit: 130 })); f('concert, 65 % oubliées', sim(a, { mode: 'flow' }, { err: .65 })); f('attente, 30 % de fausses notes', sim(a, { mode: 'wait' }, { wrong: .3 })); f('micro, retard de 60 ms', sim(a, { mode: 'flow', rewind: true, src: 'mic' }, { lag: 60 })); f('mesures 5 à 8', sim(a, { mode: 'wait', from: 4, to: 8 }));
}
