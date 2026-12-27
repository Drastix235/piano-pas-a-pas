'use strict';
/* Moteur de jeu, sans affichage : fait avancer le morceau, compare ce qui est joué à ce qui est attendu, note.
   mode 'wait' : le morceau attend chaque note. mode 'flow' : il avance en rythme ; avec rewind, une note oubliée
   le fait revenir en arrière, autant de fois qu'il faut, jusqu'à ce qu'elle soit jouée. mode 'listen' : écoute. */
class Session {
  /** o : mode, rewind, speed, hands, from/to (mesures), assist, latency, src, cb{note, hit, wrong, miss, beat, assist, rewind, end} */
  constructor(arr, o = {}) {
    Object.assign(this, { mode: 'wait', rewind: false, speed: 1, hands: 'RL', assist: true, latency: 0, src: 'touch', cb: {} }, o); this.a = arr;
    if (!arr.hasL || !arr.hasR) this.hands = 'RL';
    this.b0 = o.from ?? 0; this.b1 = o.to ?? arr.bars.length - 1; this.t0 = arr.bars[this.b0]; this.t1 = arr.bars[this.b1];
    const inR = n => n.t >= this.t0 - 1e-3 && n.t < this.t1 - 1e-3; this.mine = n => this.mode !== 'listen' && this.hands.includes(n.h) && (this.src !== 'mic' || n.m >= Session.LOW && n.m <= Session.HIGH); this.g = []; this.auto = [];
    for (const n of arr.notes.filter(inR)) { if (!this.mine(n)) { this.auto.push(n); continue; } const l = this.g[this.g.length - 1]; if (l && n.t - l.t < .04) l.n.push(n); else this.g.push({ t: n.t, n: [n], hit: new Map(), wrong: 0, fail: 0, done: false }); }
    this.factor = 1; this.wrongs = 0; this.rewinds = 0; this.offs = []; this.recent = []; this.bars = {}; this.noteStat = {}; this.elapsed = 0; this.reset();
  }
  reset() {
    this.gi = 0; this.ai = 0; this.ended = false; this.paused = false; this.waitT = 0; this.rw = null; this.hold = -1; this.grace = 0; this.quiet = -1e9; this.g.forEach(g => { g.hit.clear(); g.done = false; g.wrong = 0; g.fail = 0; g.val = null; });
    const lead = this.mode === 'flow' ? Math.max(2, Math.min(4, this.a.barLen)) : this.mode === 'listen' ? .5 : 1; this.pos = this.t0 - lead; this.lastBeat = Math.ceil(this.pos - this.a.pickup - 1e-6) - 1;
  }
  get bps() { return this.a.bpm / 60 * this.speed * this.factor; }
  winBeats() { const w = this.src === 'mic' ? .26 : .2; return Math.min(w * this.bps, .75); }
  expected() {                                                                    // notes à montrer / écouter
    const o = []; if (this.rw) return o; for (let i = this.gi; i < this.g.length; i++) { const g = this.g[i]; if (g.done) continue; if (this.mode === 'flow') { if (g.t > this.pos + this.winBeats()) break; } else if (i > this.gi) break; for (const n of g.n) if (!g.hit.has(n.m)) o.push(n); } return o;
  }
  /** Assez de notes reconnues ? Au micro, un gros accord passe avec les deux tiers de ses notes. */
  enough(g) { return g.hit.size === g.n.length || this.src === 'mic' && g.n.length >= 3 && g.hit.size >= Math.ceil(g.n.length * .66); }
  tick(dt, now) {
    if (this.paused || this.ended) return; this.elapsed += dt;
    if (this.rw) {                                                                 // glisse jusqu'au point de reprise
      const r = this.rw; r.k = Math.min(1, r.k + dt / r.d); const e = r.k < .5 ? 2 * r.k * r.k : 1 - (2 - 2 * r.k) ** 2 / 2; this.pos = r.from + (r.to - r.from) * e;
      if (r.k >= 1) { this.pos = r.to; this.rw = null; this.quiet = now; this.lastBeat = Math.ceil(this.pos - this.a.pickup - 1e-6) - 1; } return;
    }
    let p = this.pos + dt * this.bps, lag = 0; const h = this.g[this.hold];
    if (h && this.gi < this.hold && p >= h.t) { p = h.t; this.grace += dt; lag = this.grace * this.bps; }    // laisse finir les notes d'avant, sans dépasser celle qu'on attend
    if (h && this.gi === this.hold) { this.grace = 0; if (h.hit.size === h.n.length) this.finish(h); }       // jouée un peu en avance : on repart
    if (this.mode === 'wait' || this.hold === this.gi) {
      const g = this.g[this.gi]; if (g && p >= g.t) { p = g.t; if (this.pos >= g.t - 1e-6) this.waitT += dt; if (g.first && now - g.first > 420 && g.hit.size < g.n.length && this.enough(g)) this.finish(g); }
    }
    this.pos = p;
    while (this.ai < this.auto.length && this.auto[this.ai].t <= p + this.bps * .09) { const n = this.auto[this.ai]; if (this.mode === 'wait' && this.g[this.gi] && n.t >= this.g[this.gi].t - 1e-3 && p < n.t - 1e-3) break; this.ai++; this.cb.note?.(n, Math.max(0, (n.t - p) / this.bps), n.d / this.bps); }
    const b = Math.floor(p - this.a.pickup + 1e-6); if (b > this.lastBeat) { this.lastBeat = b; const bl = this.a.barLen; this.cb.beat?.(((b % bl) + bl) % bl < .5, b, p < this.t0); }
    if (this.mode === 'flow') {
      const w = this.winBeats(), late = this.src === 'mic' ? .2 * this.bps : .03;
      while (this.gi < this.g.length && this.hold !== this.gi && this.g[this.gi].t + w + late < p + lag) { const g = this.g[this.gi]; if (this.src === 'mic' && !g.done && !this.enough(g)) for (const n of g.n) if (!g.hit.has(n.m) && this.cb.heard?.(n.m)) { g.hit.set(n.m, .72); this.cb.hit?.(n, .72, g); }
        if (this.rewind && !g.done && !this.enough(g)) { this.back(g, now); return; } this.close(g); this.gi++; }
    }
    if (p >= this.t1 + (this.mode === 'wait' ? 0 : .3) && this.gi >= this.g.length) this.end();
  }
  /** Note oubliée : on revient quelques temps avant elle. Au troisième échec, le morceau s'arrête dessus et l'attend. */
  back(g, now) {
    g.fail++; this.rewinds++; g.missing = g.n.filter(n => !g.hit.has(n.m)); for (const n of g.missing) this.cb.miss?.(n); if (this.assist && g.fail > 1) this.factor = Math.max(.55, this.factor * .88);
    const beats = Math.max(g.fail > 2 ? 1 : 2, Math.min(4, 1.5 * this.bps)); let to = Math.max(this.t0 - 1, g.t - beats), i = this.gi;
    while (i > 0 && (this.g[i - 1].t >= to || g.t - this.g[i - 1].t < .01)) i--; if (i === this.gi && i > 0 && g.t - this.g[i - 1].t <= 4) i--;
    const at = this.g[i].t; to = Math.min(to, at - Math.min(1, .55 * this.bps));
    for (let k = i; k <= this.gi; k++) { const q = this.g[k]; q.done = false; q.hit.clear(); if (q !== g) q.redo = true; }
    const target = this.gi; this.gi = i; this.ai = this.auto.findIndex(n => n.t >= to); if (this.ai < 0) this.ai = this.auto.length;
    this.hold = g.fail > 2 ? target : -1; this.waitT = 0; this.grace = 0; this.recent = []; this.rw = { from: this.pos, to, k: 0, d: .55 }; this.cb.rewind?.(g, to, g.fail, this.hold >= 0);
  }
  /** Saute la note sur laquelle on est bloqué (piano sans cette touche, micro qui ne l'entend pas…). */
  skip() { const g = this.g[this.gi]; if (!g || this.rw) return; g.skipped = true; g.done = true; g.val = 0; this.hold = -1; this.waitT = 0; this.gi++; if (this.pos < g.t) this.pos = g.t; }
  get stuck() { return !this.rw && this.gi < this.g.length && (this.mode === 'wait' || this.hold === this.gi) && this.waitT > 9; }
  /** e = { m, t (ms), conf, src } ; renvoie 'hit' | 'wrong' | 'ignored'. */
  play(e, now) {
    if (this.paused || this.ended || this.mode === 'listen' || this.rw || e.t < this.quiet - 30) return 'ignored';
    const mic = e.src === 'mic', same = n => n.m === e.m || (mic && n.m < 48 && Math.abs(n.m - e.m) === 12), at = this.pos - Math.max(0, now - e.t) / 1000 * this.bps - this.latency / 1000 * this.bps;
    const held = this.hold === this.gi && this.g[this.gi] && this.g[this.gi].t - at < this.winBeats() + .01;
    if (this.mode === 'wait' || held) {
      const g = this.g[this.gi]; if (!g || this.mode === 'wait' && g.t - this.pos > .9) return 'ignored'; const n = g.n.find(n => same(n) && !g.hit.has(n.m));
      if (n) { g.hit.set(n.m, 1); g.first ||= now; this.cb.hit?.(n, 1, g); if (g.hit.size === g.n.length) { this.pos = Math.max(this.pos, g.t); this.finish(g); } return 'hit'; }
      if (g.n.some(same)) return 'ignored'; return this.bad(e, g, mic);
    }
    const w = this.winBeats(); let best = null;
    for (let i = Math.max(0, this.gi - 1); i < this.g.length && this.g[i].t < at + w + .01; i++) { const g = this.g[i]; if (g.done || Math.abs(g.t - at) > w) continue; const n = g.n.find(n => same(n) && !g.hit.has(n.m)); if (n && (!best || Math.abs(g.t - at) < Math.abs(best.g.t - at))) best = { g, n }; }
    if (best) {
      const off = (at - best.g.t) / this.bps * 1000, ab = Math.abs(off), tol = mic ? 1.35 : 1, q = ab < 65 * tol ? 1 : ab < 120 * tol ? .9 : .72; best.g.hit.set(best.n.m, q); this.offs.push(off); this.cb.hit?.(best.n, q, best.g, off); return 'hit';
    }
    const near = this.g.filter(g => Math.abs(g.t - at) < w * 2.2); if (near.some(g => g.n.some(same))) return 'ignored'; if (at < this.t0 - w) return 'ignored';
    return this.bad(e, near.sort((x, y) => Math.abs(x.t - at) - Math.abs(y.t - at))[0], mic);
  }
  bad(e, g, mic) {
    // au micro, une harmonique ou la résonance d'une note voisine ne compte pas comme une faute
    if (mic) { const around = this.g.slice(Math.max(0, this.gi - 2), this.gi + 2).flatMap(x => x.n.map(n => n.m)); if (e.conf < .45 || around.some(m => [0, 12, 19, 24, 28, 31, 7].includes(Math.abs(m - e.m)))) return 'ignored'; }
    this.wrongs++; if (g) g.wrong++; this.cb.wrong?.(e.m); return 'wrong';
  }
  finish(g) { const hes = this.waitT * this.a.bpm / 60; if (this.hold === this.gi) this.hold = -1; g.done = true; this.waitT = 0; this.score(g, Math.max(.25, 1 - g.wrong * .3 - (hes > 3.5 ? .25 : hes > 2 ? .1 : 0)) * (g.hit.size / g.n.length)); this.gi++; }
  close(g) { if (g.done) return; g.done = true; let s = 0; for (const n of g.n) { const q = g.hit.get(n.m); if (q) s += q; else if (!this.enough(g)) this.cb.miss?.(n); else s += .7; } const r = Math.max(0, s / g.n.length - Math.min(.3, g.wrong * .12)); this.score(g, r); if (this.assist) this.adapt(r); }
  /** Une note reprise compte moins ; une note déjà réussie avant un retour garde sa valeur. */
  score(g, r) { if (g.val == null) g.val = r * (g.fail ? Math.max(.3, 1 - .35 * g.fail) : 1); }
  /** Ralentit quand ça déraille, réaccélère quand tout va bien. */
  adapt(res) {
    this.recent.push(res); if (this.recent.length > 8) this.recent.shift(); const r = this.recent, m = r.reduce((a, b) => a + b, 0) / r.length;
    if (r.length >= 5 && m < .5 && this.factor > .55) { this.factor = Math.max(.55, this.factor * .86); this.recent = []; this.cb.assist?.(-1, this.factor); }
    else if (r.length >= 8 && m > .9 && this.factor < 1) { this.factor = Math.min(1, this.factor * 1.08); this.recent = []; this.cb.assist?.(1, this.factor); }
  }
  get acc() { let p = 0, n = 0; for (const g of this.g) if (g.val != null) { p += g.val * g.n.length; n += g.n.length; } return n ? p / n * (1 - Math.min(.25, 1.1 * this.rewinds / this.g.length)) : 0; }
  end() {
    if (this.ended) return; if (this.mode !== 'listen') for (; this.gi < this.g.length; this.gi++) this.close(this.g[this.gi]); this.ended = true; let b = 0;
    for (const g of this.g) { if (g.val == null) continue; while (b + 2 < this.a.bars.length && this.a.bars[b + 1] <= g.t + 1e-3) b++; const x = this.bars[b] ||= { p: 0, n: 0, f: 0 }; x.p += g.val; x.n++; x.f += g.skipped ? 2 : g.fail; if (!g.skipped) for (const n of g.n) { const s = this.noteStat[n.m] ||= [0, 0]; s[!g.fail && !g.wrong && g.val > .5 ? 0 : 1]++; } }
    this.cb.end?.(this.result());
  }
  result() {
    const w = Object.entries(this.bars).map(([b, x]) => ({ b: +b, a: Session.bar(x) })).filter(x => x.a < .75).sort((x, y) => x.a - y.a), o = [...this.offs].sort((a, b) => a - b), med = o.length ? o[o.length >> 1] : 0, spread = o.length ? o.reduce((s, x) => s + Math.abs(x - med), 0) / o.length : 0, total = this.g.reduce((s, g) => s + g.n.length, 0) || 1, all = this.a.notes.filter(n => this.hands.includes(n.h)).length || 1, acc = this.acc, clean = this.g.filter(g => !g.fail && !g.wrong && !g.skipped && g.val > .3), hand = h => { let p = 0, n = 0; for (const g of this.g) if (g.val != null) for (const q of g.n) if (q.h === h) { p += g.val; n++; } return n ? p / n : null; };
    return { acc, right: this.g.length ? clean.length / this.g.length : 0, rhythm: this.mode === 'flow' && o.length ? Math.max(0, Math.min(1, 1.12 - spread / 190)) : null, strip: this.g.map(g => g.val ?? 0), wrongs: this.wrongs, rewinds: this.rewinds, skipped: this.g.filter(g => g.skipped).length, handR: hand('R'), handL: hand('L'), notes: total, weak: w, med, n: o.length, spread, speed: this.speed * (1 + this.factor) / 2, hands: this.hands, mode: this.mode, part: total / all, secs: this.elapsed, stars: acc >= .93 ? 3 : acc >= .8 ? 2 : acc >= .6 ? 1 : 0 };
  }
}
/** Solidité d'une mesure : la moyenne de ses notes, moins un malus par retour en arrière. */
Session.bar = x => Math.max(0, x.p / x.n - Math.min(.5, .13 * x.f));
Session.LOW = 33; Session.HIGH = 100;                                              // ce que le micro sait reconnaître
if (typeof module !== 'undefined') module.exports = Session;
