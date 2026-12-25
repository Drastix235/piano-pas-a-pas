// Joue des morceaux avec un « pianiste » simulé et vérifie la notation dans chaque mode.
global.Music = require('../android/assets/web/js/music.js'); global.Arrange = require('../android/assets/web/js/arrange.js');
const S = require('../android/assets/web/js/songs.js'), Session = require('../android/assets/web/js/session.js'), assert = require('assert');
function sim(a, o, { err = 0, jit = 0, lag = 0, wrong = 0, skipAfter = 1e9 } = {}) {
  let res = null, slow = 0; const s = new Session(a, { ...o, cb: { end: r => res = r, assist: d => { if (d < 0) slow++; } } }); let now = 0; const seen = new Set(), q = [];
  for (let i = 0; i < 6e5 && !res; i++) {
    now += 1000 / 60; s.tick(1 / 60, now);
    for (const g of s.g) if (!seen.has(g) && g.t <= s.pos + 1e-3) { seen.add(g); if (g.t > skipAfter) continue; for (const n of g.n) { if (Math.random() < err) { if (o.mode === 'flow') continue; } if (Math.random() < wrong) q.push([now + 5, n.m + 1]); q.push([now + lag + 20 + Math.random() * jit, n.m]); } }
    for (let k = 0; k < q.length; k++) if (q[k][0] <= now) { s.play({ m: q[k][1], t: q[k][0] - lag, conf: 1, src: o.src || 'touch' }, now); q.splice(k--, 1); }
  }
  assert(res, 'ne se termine pas : ' + a.id + JSON.stringify(o)); return { ...res, slow };
}
let n = 0;
for (const s of S) for (const k of Arrange.kinds(s)) { const a = Arrange.get(s, k); for (const mode of ['wait', 'flow']) for (const hands of a.hasL ? ['RL', 'R', 'L'] : ['RL']) { const r = sim(a, { mode, hands, speed: 1 }); assert(r.acc > .97, `${a.id} ${mode} ${hands} ${r.acc}`); n++; } }
console.log(n, 'passages parfaits : tous notés > 97 %');
const a = Arrange.get(S.find(s => s.id === 'ode'), 'bas'), f = (l, r) => console.log(l.padEnd(34), Math.round(r.acc * 100) + ' %', '★'.repeat(r.stars), `fautes ${r.wrongs}, ralentissements ${r.slow}, vitesse ${r.speed.toFixed(2)}, mesures faibles ${r.weak.slice(0, 4).map(w => w.b + 1)}`);
f('rythme, 15 % de notes oubliées', sim(a, { mode: 'flow' }, { err: .15 })); f('rythme, décalages jusqu’à 150 ms', sim(a, { mode: 'flow' }, { jit: 130 })); f('rythme, 65 % oubliées', sim(a, { mode: 'flow' }, { err: .65 })); f('attente, 30 % de fausses notes', sim(a, { mode: 'wait' }, { wrong: .3 })); f('micro, retard de 60 ms signalé', sim(a, { mode: 'flow', src: 'mic' }, { lag: 60 })); f('abandon au milieu', sim(a, { mode: 'flow' }, { skipAfter: 30 })); f('boucle mesures 5 à 8', sim(a, { mode: 'wait', from: 4, to: 8 }));
