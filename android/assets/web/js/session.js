'use strict';
/* Moteur de jeu, sans affichage : fait avancer le morceau, compare ce qui est joué à ce qui est attendu, note. */
class Session {
  /** o : mode 'wait' | 'flow' | 'listen', speed, hands, from/to (mesures), assist, latency, src, cb{note, hit, wrong, miss, beat, assist, end} */
  constructor(arr, o = {}) {
    Object.assign(this, { mode: 'wait', speed: 1, hands: 'RL', assist: true, latency: 0, src: 'touch', loop: false, cb: {} }, o); this.a = arr;
    if (!arr.hasL || !arr.hasR) this.hands = 'RL';
    this.b0 = o.from ?? 0; this.b1 = o.to ?? arr.bars.length - 1; this.t0 = arr.bars[this.b0]; this.t1 = arr.bars[this.b1];
    const inR = n => n.t >= this.t0 - 1e-3 && n.t < this.t1 - 1e-3; this.mine = n => this.mode !== 'listen' && this.hands.includes(n.h); this.g = []; this.auto = [];
    for (const n of arr.notes.filter(inR)) { if (!this.mine(n)) { this.auto.push(n); continue; } const l = this.g[this.g.length - 1]; if (l && n.t - l.t < .04) l.n.push(n); else this.g.push({ t: n.t, n: [n], hit: new Map(), wrong: 0, done: false }); }
    this.factor = 1; this.wrongs = 0; this.offs = []; this.recent = []; this.bars = {}; this.noteStat = {}; this.elapsed = 0; this.reset();
  }
  reset() {
    this.gi = 0; this.ai = 0; this.ended = false; this.paused = false; this.waitT = 0; this.g.forEach(g => { g.hit.clear(); g.done = false; g.wrong = 0; g.res = null; g.late = 0; g.old = false; });
    const lead = this.mode === 'flow' ? Math.max(2, Math.min(4, this.a.barLen)) : this.mode === 'listen' ? .5 : 1; this.pos = this.t0 - lead; this.lastBeat = Math.ceil(this.pos - this.a.pickup - 1e-6) - 1; this.sum = { p: 0, n: 0 };
  }
  get bps() { return this.a.bpm / 60 * this.speed * this.factor; }
  winBeats() { const w = this.src === 'mic' ? .24 : .19; return Math.min(w * this.bps, .75); }
  expected() {                                                                    // indices des notes à montrer / écouter
    const o = []; for (let i = this.gi; i < this.g.length; i++) { const g = this.g[i]; if (g.done) continue; if (this.mode === 'flow') { if (g.t > this.pos + this.winBeats()) break; } else if (i > this.gi) break; for (const n of g.n) if (!g.hit.has(n.m)) o.push(n); } return o;
  }
  tick(dt, now) {
    if (this.paused || this.ended) return; this.elapsed += dt; let p = this.pos + dt * this.bps;
    if (this.mode === 'wait') { const g = this.g[this.gi]; if (g && p >= g.t) { p = g.t; if (this.pos >= g.t - 1e-6) this.waitT += dt; if (g.first && now - g.first > 420 && g.n.length >= 3 && this.src === 'mic' && g.hit.size >= Math.ceil(g.n.length * .66)) this.finish(g); } }
    this.pos = p;
    while (this.ai < this.auto.length && this.auto[this.ai].t <= p + this.bps * .09) { const n = this.auto[this.ai]; if (this.mode === 'wait' && this.g[this.gi] && n.t >= this.g[this.gi].t - 1e-3 && p < n.t - 1e-3) break; this.ai++; this.cb.note?.(n, Math.max(0, (n.t - p) / this.bps), n.d / this.bps); }
    const b = Math.floor(p - this.a.pickup + 1e-6); if (b > this.lastBeat) { this.lastBeat = b; const bl = this.a.barLen; this.cb.beat?.(((b % bl) + bl) % bl < .5, b, p < this.t0); }
    if (this.mode === 'flow') { const w = this.winBeats(), late = this.src === 'mic' ? .22 * this.bps : .03; while (this.gi < this.g.length && this.g[this.gi].t + w + late < p) { this.close(this.g[this.gi]); this.gi++; } }
    if (p >= this.t1 + (this.mode === 'wait' ? 0 : .3) && this.gi >= this.g.length) this.end();
  }
  /** e = { m, t (ms), conf, src } ; renvoie 'hit' | 'wrong' | 'ignored'. */
  play(e, now) {
    if (this.paused || this.ended || this.mode === 'listen') return 'ignored';
    const mic = e.src === 'mic', same = n => n.m === e.m || (mic && n.m < 48 && Math.abs(n.m - e.m) === 12), at = this.pos - Math.max(0, now - e.t) / 1000 * this.bps - this.latency / 1000 * this.bps;
    if (this.mode === 'wait') {
      const g = this.g[this.gi]; if (!g || g.t - this.pos > .9) return 'ignored'; const n = g.n.find(n => same(n) && !g.hit.has(n.m));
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
  finish(g) { const hes = this.waitT * this.a.bpm / 60; g.done = true; g.res = Math.max(.25, 1 - g.wrong * .3 - (hes > 3.5 ? .25 : hes > 2 ? .1 : 0)) * (g.hit.size / g.n.length); this.waitT = 0; this.score(g); this.gi++; }
  close(g) { if (g.done) return; g.done = true; let s = 0; for (const n of g.n) { const q = g.hit.get(n.m); if (q) s += q; else this.cb.miss?.(n); } g.res = Math.max(0, s / g.n.length - Math.min(.3, g.wrong * .12)); this.score(g); if (this.assist) this.adapt(g); }
  score(g) {
    this.sum.p += g.res * g.n.length; this.sum.n += g.n.length; let b = this.a.bars.findIndex(t => t > g.t + 1e-3) - 1; const x = this.bars[b] ||= { p: 0, n: 0 }; x.p += g.res; x.n++;
    for (const n of g.n) { const s = this.noteStat[n.m] ||= [0, 0]; s[g.hit.has(n.m) && !g.wrong ? 0 : 1]++; }
  }
  /** Ralentit quand ça déraille, réaccélère quand tout va bien. */
  adapt(g) {
    this.recent.push(g.res); if (this.recent.length > 8) this.recent.shift(); const r = this.recent, m = r.reduce((a, b) => a + b, 0) / r.length;
    if (r.length >= 5 && m < .5 && this.factor > .55) { this.factor = Math.max(.55, this.factor * .86); this.recent = []; this.cb.assist?.(-1, this.factor); }
    else if (r.length >= 8 && m > .9 && this.factor < 1) { this.factor = Math.min(1, this.factor * 1.08); this.recent = []; this.cb.assist?.(1, this.factor); }
  }
  get acc() { return this.sum.n ? this.sum.p / this.sum.n : 0; }
  end() { if (this.ended) return; if (this.mode !== 'listen') for (; this.gi < this.g.length; this.gi++) this.close(this.g[this.gi]); this.ended = true; this.cb.end?.(this.result()); }
  result() {
    const w = Object.entries(this.bars).map(([b, x]) => ({ b: +b, a: x.p / x.n })).filter(x => x.a < .75).sort((x, y) => x.a - y.a), o = [...this.offs].sort((a, b) => a - b), med = o.length ? o[o.length >> 1] : 0, total = this.g.reduce((s, g) => s + g.n.length, 0) || 1, all = this.a.notes.filter(n => this.hands.includes(n.h)).length || 1;
    return { acc: this.acc, wrongs: this.wrongs, notes: this.sum.n, weak: w, med, n: o.length, spread: o.length ? o.reduce((s, x) => s + Math.abs(x - med), 0) / o.length : 0, speed: this.speed * (1 + this.factor) / 2, hands: this.hands, mode: this.mode, part: total / all, secs: this.elapsed, stars: this.acc >= .93 ? 3 : this.acc >= .8 ? 2 : this.acc >= .6 ? 1 : 0 };
  }
}
if (typeof module !== 'undefined') module.exports = Session;
