'use strict';
/* anciens moteurs web sans roundRect */
if (!CanvasRenderingContext2D.prototype.roundRect) CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h) { this.rect(x, y, w, h); };
/* Dessin de la scène de jeu : portée défilante, notes qui tombent, clavier. */
class Stage {
  constructor(cv, opt = {}) { this.cv = cv; this.c = cv.getContext('2d'); this.o = { view: 'fall', names: true, fingers: true, keys: 'all', lang: 'fr', hint: true, ...opt }; this.pressed = new Map(); this.marks = []; this.parts = []; this.glow = null; this.pos = 0; this.st = []; this.target = new Set(); this.ptr = new Map(); this.resize(); }
  resize() { const r = this.cv.getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1); this.W = r.width; this.H = r.height; this.cv.width = Math.round(r.width * k); this.cv.height = Math.round(r.height * k); this.c.setTransform(k, 0, 0, k, 0, 0); this.css(); this.layout(); }
  css() { const g = getComputedStyle(this.cv), v = n => g.getPropertyValue(n).trim(); this.col = { R: v('--rh'), L: v('--lh'), R2: v('--rh2'), L2: v('--lh2'), ok2: v('--ok2'), glow: v('--glow'), ink: v('--ink'), paper: v('--paper'), dim: v('--dim'), line: v('--staff'), ok: v('--ok'), bad: v('--bad'), stage: v('--stage'), lane: v('--lane') }; }
  load(arr, range) {
    this.a = arr; this.st = new Uint8Array(arr.notes.length); this.g = null; this.maxD = Math.max(...arr.notes.map(n => n.d));
    let lo = Math.min(...arr.notes.map(n => n.m)), hi = Math.max(...arr.notes.map(n => n.m)); if (range) { lo = Math.min(lo, range[0]); hi = Math.max(hi, range[1]); }
    this.setRange(lo, hi); this.layout();
  }
  setRange(lo, hi) {
    const W = m => !Music.isBlack(m), cnt = (a, b) => { let k = 0; for (let m = a; m <= b; m++) k += W(m); return k; };
    while (!W(lo)) lo--; while (!W(hi)) hi++;
    const min = this.W > 700 ? 17 : 12; let s = 0;
    while (cnt(lo, hi) < min) { if (s++ % 2 ? hi < 108 : lo <= 21) { hi++; while (!W(hi)) hi++; } else { lo--; while (!W(lo)) lo--; } }
    this.lo = lo; this.hi = hi; this.nw = cnt(lo, hi);
  }
  layout() {
    if (!this.a && !this.lo) this.setRange(48, 84);
    const { W, H } = this, v = this.o.view; this.kh = v === 'keys' ? H : Math.max(78, Math.min(200, H * (H > W ? .24 : .31)));
    this.ky = H - this.kh; this.kw = W / this.nw;
    const top = this.ky, grand = this.a && this.a.hasL && this.a.hasR; this.grand = grand;
    this.sh = v === 'staff' ? top : v === 'both' ? Math.min(top * (grand ? .56 : .46), grand ? 330 : 200) : 0; this.fy = this.sh; this.fh = top - this.sh;
    const units = grand ? 23 : 13.5; this.sp = Math.min(13, this.sh / units); const mid = this.sh / 2;
    if (grand) { this.yT = mid - 2.9 * this.sp; this.yB = mid + 2.9 * this.sp; } else { this.yT = mid + 1.6 * this.sp; this.yB = mid - 2.2 * this.sp; }
    this.kx = {}; let x = 0; for (let m = this.lo; m <= this.hi; m++) { if (Music.isBlack(m)) this.kx[m] = { x: x - this.kw * .3, w: this.kw * .6, b: true }; else { this.kx[m] = { x, w: this.kw }; x += this.kw; } }
    if (this.a) { const k = Music.keyInfo(this.a.key), ds = this.a.notes.map(n => n.d), mn = Math.max(.2, [...ds].sort((a, b) => a - b)[Math.floor(ds.length * .1)] || 1); this.left = this.sp * (4.6 + Math.abs(k.fifths) * .95 + 2.6); this.x0 = this.left + Math.max(34, W * .08); this.ppb = Math.max(this.sp * 4.6, Math.min(150, Math.max(this.sp * 2.2, 25) / mn)); this.fpb = Math.max(46, Math.min(140, Math.max(this.fh / 4.5, 20 / mn))); }
  }
  /* --- préparation de la gravure : regroupement, ligatures, silences, altérations --- */
  prep() {
    const a = this.a, comp = /\/8$/.test(a.meter) && a.barLen % 1.5 < .01, beat = comp ? 1.5 : 1; this.g = []; this.rests = [];
    const barOf = t => { let i = 0; while (i + 1 < a.bars.length && a.bars[i + 1] <= t + 1e-4) i++; return i; };
    for (const h of 'RL') {
      const ns = a.notes.filter(n => n.h === h); if (!ns.length) continue;
      const map = new Map(); for (const n of ns) { const k = Math.round(n.t * 96) + ':' + Math.round(n.d * 24); if (!map.has(k)) map.set(k, { h, t: n.t, d: n.d, n: [], bar: barOf(n.t) }); map.get(k).n.push(n); }
      const gs = [...map.values()].sort((x, y) => x.t - y.t || x.d - y.d), key = Music.keyInfo(a.key).acc, mem = {}; let mb = -1;
      for (const g of gs) {
        if (g.bar !== mb) { mb = g.bar; for (const k in mem) delete mem[k]; }
        g.p = g.n.map(n => { const s = Music.spell(n.m, a.key), id = s.letter + s.oct, cur = id in mem ? mem[id] : key[s.letter] || 0; mem[id] = s.acc; return { n, s: s.step, acc: cur !== s.acc ? s.acc : null }; }).sort((x, y) => x.s - y.s);
        g.v = Stage.value(g.d); const mid = h === 'R' ? 34 : 22, av = (g.p[0].s + g.p[g.p.length - 1].s) / 2; g.up = av < mid;
      }
      let run = []; const flush = () => { if (run.length > 1) { const mid = h === 'R' ? 34 : 22, up = run.reduce((s, g) => s + (g.p[0].s + g.p[g.p.length - 1].s) / 2 - mid, 0) < 0; run.forEach(g => { g.up = up; g.beam = run; }); } run = []; };
      for (const g of gs) {
        const b = Math.floor((g.t - a.pickup) / beat + 1e-4), l = run[run.length - 1];
        if (!g.v.fl) { if (!l || g.t > l.t + 1e-3) flush(); continue; }
        if (l && (b !== run.b || Math.abs(l.t + l.d - g.t) > .02)) flush(); run.b = b; run.push(g);
      }
      flush(); this.g.push(...gs);
      for (let b = 0; b + 1 < a.bars.length; b++) {                             // silences
        let c = a.bars[b]; const e = a.bars[b + 1], add = (t, d) => { if (d >= e - a.bars[b] - 1e-3 && t === a.bars[b]) { this.rests.push({ h, t: t + d / 2, v: 4 }); return; } for (const v of [2, 1, .5, .25]) while (d >= v - 1e-3) { this.rests.push({ h, t, v }); t += v; d -= v; } };
        for (const n of ns) { if (n.t >= e - 1e-3) break; if (n.t + n.d <= c + 1e-3) continue; if (n.t > c + .2) add(c, n.t - c); c = Math.max(c, n.t + n.d); }
        if (e - c > .2) add(c, e - c);
      }
    }
    this.g.sort((x, y) => x.t - y.t);
  }
  static value(d) { let b = null, e = 9; for (const [v, dot, fl] of [[4, 0, 0], [3, 1, 0], [2, 0, 0], [1.5, 1, 0], [1, 0, 0], [.75, 1, 1], [2 / 3, 0, 0], [.5, 0, 1], [.375, 1, 2], [1 / 3, 0, 1], [.25, 0, 2], [1 / 6, 0, 2], [.125, 0, 3]]) { const x = Math.abs(Math.log(d / v)); if (x < e) { e = x; b = { v, dot, fl, open: v >= 2, stem: v < 4, tri: Math.abs(v * 3 - Math.round(v * 3)) < .01 && v < 1 }; } } return b; }
  yOf(step, h) { return h === 'R' ? this.yT - (step - 30) * this.sp / 2 : this.yB - (step - 26) * this.sp / 2; }

  draw() {
    const { c, W, H, col } = this; c.clearRect(0, 0, W, H);
    if (this.a && this.fh > 8 && this.o.view !== 'keys') this.fall();
    if (this.a && this.sh > 8) this.staff();
    this.keys();
    const t = performance.now(); this.marks = this.marks.filter(m => t - m.t < 650);
    for (const m of this.marks) { const k = (t - m.t) / 650; c.globalAlpha = 1 - k; c.strokeStyle = m.c; c.lineWidth = 3 * (1 - k) + .5; c.beginPath(); c.arc(m.x, m.y, 8 + 26 * k, 0, 7); c.stroke(); c.globalAlpha = 1; }
    this.parts = this.parts.filter(p => t - p.t < p.l); c.fillStyle = col.ok; for (const p of this.parts) { const s = (t - p.t) / 1000; c.globalAlpha = 1 - (t - p.t) / p.l; c.beginPath(); c.arc(p.x + p.vx * s, this.ky + p.vy * s + 220 * s * s, p.r, 0, 7); c.fill(); } c.globalAlpha = 1;
  }
  mark(m, ok) {
    const k = this.kx[m]; if (!k) return; const x = k.x + k.w / 2, t = performance.now(); this.marks.push({ x, y: this.ky, t, c: ok ? this.col.ok : this.col.bad });
    if (ok && this.parts.length < 90) for (let i = 0; i < 9; i++) this.parts.push({ x: x + (Math.random() - .5) * k.w, vx: (Math.random() - .5) * 90, vy: -60 - Math.random() * 170, t, l: 380 + Math.random() * 380, r: 1.2 + Math.random() * 2.2 });
  }
  colorOf(n) { const s = this.st[n.i]; return s === 1 ? this.col.ok : s === 2 ? this.col.bad : this.col[n.h]; }

  staff() {
    if (!this.g) this.prep();
    const { c, W, sp, a, col } = this, hands = [a.hasR && 'R', a.hasL && 'L'].filter(Boolean); c.fillStyle = col.paper; c.fillRect(0, 0, W, this.sh);
    const X = t => this.x0 + (t - this.pos) * this.ppb, vis = (t, d = 0) => { const x = X(t); return x < W + 60 && X(t + d) > -40; };
    const top = h => this.yOf(h === 'R' ? 38 : 26, h), bot = h => this.yOf(h === 'R' ? 30 : 18, h);
    if (this.loop) { c.fillStyle = col.L; c.globalAlpha = .09; c.fillRect(X(this.loop[0]), 0, X(this.loop[1]) - X(this.loop[0]), this.sh); c.globalAlpha = 1; }
    c.fillStyle = col.R; c.globalAlpha = .13; c.fillRect(this.x0 - sp * 1.1, 4, sp * 2.2, this.sh - 8); c.globalAlpha = 1;
    c.strokeStyle = col.line; c.lineWidth = 1; c.beginPath(); for (const h of hands) for (let i = 0; i < 5; i++) { const y = Math.round(top(h) + i * sp) + .5; c.moveTo(0, y); c.lineTo(W, y); }
    const y0 = top(hands[0]), y1 = bot(hands[hands.length - 1]); a.bars.forEach((b, i) => { if (!vis(b)) return; const x = Math.round(X(b) - sp * 1.3) + .5; c.moveTo(x, y0); c.lineTo(x, y1); }); c.stroke();
    c.fillStyle = col.dim; c.font = `${Math.round(sp * .95)}px sans-serif`; c.textAlign = 'left'; a.bars.forEach((b, i) => { if (vis(b) && i < a.bars.length - 1 && (i || !a.pickup)) c.fillText(i + (a.pickup ? 0 : 1), X(b) - sp * 1.1, y0 - sp * 1.9); });
    for (const r of this.rests) if (vis(r.t)) this.rest(X(r.t), (top(r.h) + bot(r.h)) / 2, r.v);
    const nameY = {}; for (const h of hands) { let y = bot(h) + sp * 2.1; for (const g of this.g) if (g.h === h) { const q = this.yOf(g.p[0].s, h) + (g.up ? 1.9 : 0) * sp; if (q > y) y = q; } nameY[h] = h === 'R' && hands.length > 1 ? Math.min(y, top('L') - sp * .9) : Math.min(y, this.sh - 3); }
    const done = new Set(); let lastX = { R: -99, L: -99 };
    for (const g of this.g) {
      if (!vis(g.t, 1.5)) continue; const x = X(g.t), y = g.p.map(p => this.yOf(p.s, g.h)), lo = Math.max(...y), hi = Math.min(...y);
      const past = g.n.every(n => this.st[n.i]), now = g.n.some(n => this.target.has(n.i)), base = past ? null : now ? col[g.h] : col.ink;
      c.lineWidth = Math.max(1.2, sp * .13);
      const tl = top(g.h), bl = bot(g.h); c.strokeStyle = col.line; c.beginPath(); for (let q = tl - sp; q >= hi - 1; q -= sp) { c.moveTo(x - sp, q); c.lineTo(x + sp, q); } for (let q = bl + sp; q <= lo + 1; q += sp) { c.moveTo(x - sp, q); c.lineTo(x + sp, q); } c.stroke();
      const cg = base || this.colorOf(g.n[0]);
      if (g.v.stem) {
        let ye; const sx = x + (g.up ? 1 : -1) * sp * .6;
        if (g.beam) { ye = this.beamY(g, X); } else ye = g.up ? hi - sp * 3.4 : lo + sp * 3.4;
        c.strokeStyle = cg; c.beginPath(); c.moveTo(sx, g.up ? lo - sp * .15 : hi + sp * .15); c.lineTo(sx, ye); c.stroke();
        if (g.v.fl && !g.beam) for (let f = 0; f < g.v.fl; f++) { const q = ye + (g.up ? 1 : -1) * f * sp * .85, s = g.up ? 1 : -1; c.lineWidth = sp * .22; c.beginPath(); c.moveTo(sx, q); c.quadraticCurveTo(sx + sp * .2, q + s * sp * .9, sx + sp * .95, q + s * sp * 1.25); c.quadraticCurveTo(sx + sp * 1.1, q + s * sp * 1.7, sx + sp * .75, q + s * sp * 2.3); c.stroke(); c.lineWidth = Math.max(1.2, sp * .13); }
        if (g.beam && !done.has(g.beam)) { done.add(g.beam); this.beam(g.beam, X); }
      }
      g.p.forEach((p, i) => {
        const cc = base || this.colorOf(p.n), shift = i && p.s - g.p[i - 1].s === 1 && !g.p[i - 1].sh; p.sh = shift; const nx = x + (shift ? (g.up ? 1 : -1) * sp * 1.15 : 0);
        c.fillStyle = c.strokeStyle = cc; c.save(); c.translate(nx, y[i]); c.rotate(-.35); c.beginPath(); c.ellipse(0, 0, sp * .66, sp * (g.v.open ? .42 : .47), 0, 0, 7); if (g.v.open) { c.lineWidth = sp * .22; c.stroke(); } else c.fill(); c.restore();
        if (g.v.dot) { c.beginPath(); c.arc(nx + sp * 1.15, y[i] - (p.s % 2 === (g.h === 'R' ? 0 : 0) ? sp * .5 : 0), sp * .17, 0, 7); c.fill(); }
        if (p.acc !== null) this.accidental(nx - sp * (1.35 + (i % 2) * .55), y[i], p.acc);
      });
      if (this.o.names && x - lastX[g.h] > sp * 1.75) { c.fillStyle = base || cg; c.font = `600 ${Math.max(9, sp * .92)}px sans-serif`; c.textAlign = 'center'; const pp = g.h === 'R' ? g.p[g.p.length - 1] : g.p[0]; c.fillText(Music.name(pp.n.m, a.key, this.o.lang), x, nameY[g.h]); lastX[g.h] = x; }
      if (this.o.fingers && !past) { c.fillStyle = col.dim; c.font = `${Math.max(9, sp * .85)}px sans-serif`; c.textAlign = 'center'; const n = g.h === 'R' ? g.p[g.p.length - 1].n : g.p[0].n, yy = (g.up && g.v.stem ? (g.beam ? this.beamY(g, X) : hi - sp * 3.4) : hi) - sp * .7; if (n.f) c.fillText(n.f, x, Math.min(yy, tl - sp * .5)); }
    }
    // clés, armure et mesure : fixes à gauche
    const gr = c.createLinearGradient(this.left - sp, 0, this.left + sp * 1.4, 0); gr.addColorStop(0, col.paper); gr.addColorStop(1, col.paper + '00'); c.fillStyle = gr; c.fillRect(0, 0, this.left + sp * 1.4, this.sh);
    c.strokeStyle = col.line; c.lineWidth = 1; c.beginPath(); for (const h of hands) for (let i = 0; i < 5; i++) { const y = Math.round(top(h) + i * sp) + .5; c.moveTo(sp * .6, y); c.lineTo(this.left, y); } c.stroke();
    const k = Music.keyInfo(a.key); if (hands.length > 1) { c.fillStyle = col.ink; c.fillRect(sp * .45, y0, sp * .3, y1 - y0); }
    for (const h of hands) {
      c.fillStyle = c.strokeStyle = col.ink; h === 'R' ? Stage.treble(c, sp * 2.3, this.yOf(32, 'R'), sp) : Stage.bass(c, sp * 1.2, this.yOf(24, 'L'), sp);
      const sh = k.fifths > 0 ? [38, 35, 39, 36, 33, 37, 34] : [34, 37, 33, 36, 32, 35, 31]; for (let i = 0; i < Math.abs(k.fifths); i++) this.accidental(sp * (4.6 + i * .95), this.yOf(sh[i] - (h === 'L' ? 14 : 0), h), Math.sign(k.fifths));
      const [n, d] = a.meter.split('/'); c.font = `800 ${sp * 2.3}px "Noto Serif", Georgia, serif`; c.textAlign = 'center'; const mx = sp * (5.4 + Math.abs(k.fifths) * .95); c.fillStyle = col.ink; c.fillText(n, mx, top(h) + sp * 1.85); c.fillText(d, mx, top(h) + sp * 3.85);
    }
    if (this.fh > 8) { c.fillStyle = col.line; c.fillRect(0, this.sh - 1, W, 1); }
  }
  beamY(g, X) {
    const b = g.beam, sp = this.sp, f = b[0], l = b[b.length - 1], up = g.up, ext = q => up ? this.yOf(q.p[q.p.length - 1].s, q.h) : this.yOf(q.p[0].s, q.h), s = up ? -1 : 1;
    let y1 = ext(f) + s * sp * 3.2, y2 = ext(l) + s * sp * 3.2; const mx = sp * 1.2; if (y2 - y1 > mx) y2 = y1 + mx; if (y1 - y2 > mx) y2 = y1 - mx;
    const at = q => y1 + (y2 - y1) * (l.t > f.t ? (q.t - f.t) / (l.t - f.t) : 0); let sh = 0; for (const q of b) { const need = ext(q) + s * sp * 2.5; sh = up ? Math.min(sh, need - at(q)) : Math.max(sh, need - at(q)); } return at(g) + sh;
  }
  beam(b, X) {
    const { c, sp } = this, up = b[0].up, sx = g => X(g.t) + (up ? 1 : -1) * sp * .6, bar = (p, q, k) => { const o = (up ? 1 : -1) * k * sp * .75, x1 = sx(p), x2 = q.x ?? sx(q), y1 = this.beamY(p, X) + o, y2 = q.x ? y1 : this.beamY(q, X) + o; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.lineTo(x2, y2 + (up ? 1 : -1) * sp * .48); c.lineTo(x1, y1 + (up ? 1 : -1) * sp * .48); c.fill(); };
    c.fillStyle = b.every(g => g.n.every(n => this.st[n.i])) ? this.colorOf(b[0].n[0]) : this.col.ink; bar(b[0], b[b.length - 1], 0);
    for (let i = 0; i < b.length; i++) if (b[i].v.fl > 1) { if (b[i + 1] && b[i + 1].v.fl > 1) bar(b[i], b[i + 1], 1); else if (!(b[i - 1] && b[i - 1].v.fl > 1)) bar(b[i], { x: sx(b[i]) + (i ? -1 : 1) * sp * .9 }, 1); }
    if (b[0].v.tri && b.length === 3) { const m = b[1]; c.font = `italic 600 ${sp}px serif`; c.textAlign = 'center'; c.fillText('3', X(m.t), this.beamY(m, X) + (up ? -sp * .4 : sp * 1.2)); }
  }
  rest(x, y, v) {
    const { c, sp, col } = this; c.fillStyle = c.strokeStyle = col.dim;
    if (v === 4) c.fillRect(x - sp * .6, y - sp, sp * 1.2, sp * .5); else if (v === 2) c.fillRect(x - sp * .6, y - sp * .5, sp * 1.2, sp * .5);
    else if (v === 1) { c.lineWidth = sp * .26; c.beginPath(); c.moveTo(x - sp * .3, y - sp * 1.4); c.lineTo(x + sp * .35, y - sp * .6); c.quadraticCurveTo(x - sp * .5, y, x + sp * .4, y + sp * .7); c.quadraticCurveTo(x - sp * .7, y + sp * .3, x, y + sp * 1.4); c.stroke(); }
    else for (let i = 0; i < (v === .5 ? 1 : 2); i++) { const q = y - sp * .5 + i * sp, o = -i * sp * .25; c.beginPath(); c.arc(x - sp * .3 + o, q, sp * .24, 0, 7); c.fill(); c.lineWidth = sp * .16; c.beginPath(); c.moveTo(x - sp * .3 + o, q + sp * .15); c.quadraticCurveTo(x + sp * .2 + o, q + sp * .2, x + sp * .45 + o, q - sp * .15); if (!i) c.lineTo(x - (v === .5 ? 0 : sp * .15), y + sp * (v === .5 ? 1.2 : 2)); c.stroke(); }
  }
  accidental(x, y, a) {
    const { c, sp } = this; c.lineWidth = Math.max(1, sp * .12); c.beginPath();
    if (a > 0) { c.moveTo(x - sp * .2, y - sp * 1.2); c.lineTo(x - sp * .2, y + sp * 1.3); c.moveTo(x + sp * .2, y - sp * 1.3); c.lineTo(x + sp * .2, y + sp * 1.2); c.stroke(); c.lineWidth = sp * .3; c.beginPath(); c.moveTo(x - sp * .5, y - sp * .28); c.lineTo(x + sp * .5, y - sp * .55); c.moveTo(x - sp * .5, y + sp * .55); c.lineTo(x + sp * .5, y + sp * .28); c.stroke(); }
    else if (a < 0) { c.lineWidth = sp * .15; c.moveTo(x - sp * .3, y - sp * 1.9); c.lineTo(x - sp * .3, y + sp * .6); c.stroke(); c.lineWidth = sp * .24; c.beginPath(); c.moveTo(x - sp * .3, y - sp * .2); c.bezierCurveTo(x + sp * .2, y - sp * .75, x + sp * .75, y - sp * .2, x - sp * .3, y + sp * .6); c.stroke(); }
    else { c.moveTo(x - sp * .28, y - sp * 1.3); c.lineTo(x - sp * .28, y + sp * .6); c.moveTo(x + sp * .28, y - sp * .6); c.lineTo(x + sp * .28, y + sp * 1.3); c.stroke(); c.lineWidth = sp * .28; c.beginPath(); c.moveTo(x - sp * .28, y - sp * .4); c.lineTo(x + sp * .28, y - sp * .6); c.moveTo(x - sp * .28, y + sp * .6); c.lineTo(x + sp * .28, y + sp * .4); c.stroke(); }
  }
  /* Clés dessinées à la main ; y = ligne du sol (clé de sol) ou du fa (clé de fa). */
  static treble(c, x, y, s) {
    const P = (a, b) => [x + a * s, y + b * s], cv = (a, b, d, e, f, g) => c.bezierCurveTo(...P(a, b), ...P(d, e), ...P(f, g)); c.save(); c.lineCap = 'round';
    c.beginPath(); c.moveTo(...P(-.1, .55)); cv(-.75, .35, -.7, -.62, .12, -.66); cv(.95, -.66, 1.25, .15, .95, .62); cv(.6, 1.2, -.5, 1.25, -1.05, .62); cv(-1.75, -.25, -1.3, -1.3, -.55, -2.05);
    cv(.25, -2.85, .85, -3.4, .72, -4.35); cv(.65, -5.0, .35, -5.2, .1, -4.9); cv(-.45, -4.3, -.4, -3.3, -.25, -2.5); c.lineWidth = s * .2; c.stroke();
    c.beginPath(); c.moveTo(...P(-.25, -2.5)); c.lineTo(...P(.52, 1.75)); cv(.62, 2.5, .1, 2.85, -.35, 2.65); c.lineWidth = s * .17; c.stroke();
    c.beginPath(); c.moveTo(...P(-1.12, .5)); cv(-1.75, -.3, -1.25, -1.35, -.5, -2.1); c.lineWidth = s * .34; c.stroke(); c.beginPath(); c.moveTo(...P(.2, -.62)); cv(.95, -.55, 1.15, .1, .92, .55); c.lineWidth = s * .34; c.stroke(); c.beginPath(); c.moveTo(...P(-.05, -2.6)); cv(.55, -3.2, .8, -3.6, .68, -4.3); c.lineWidth = s * .3; c.stroke();
    c.beginPath(); c.arc(...P(-.4, 2.35), s * .34, 0, 7); c.fill(); c.restore();
  }
  static bass(c, x, y, s) {
    const P = (a, b) => [x + a * s, y + b * s], cv = (a, b, d, e, f, g) => c.bezierCurveTo(...P(a, b), ...P(d, e), ...P(f, g)); c.save(); c.lineCap = 'round';
    c.beginPath(); c.arc(...P(.3, 0), s * .36, 0, 7); c.fill(); c.beginPath(); c.moveTo(...P(0, -.1)); cv(.05, -1.25, 1.95, -1.35, 1.95, .1); cv(1.95, 1.2, 1.1, 1.95, 0, 2.5); c.lineWidth = s * .18; c.stroke(); c.beginPath(); c.moveTo(...P(1.25, -.85)); cv(2.1, -.6, 2.05, .8, 1.35, 1.5); c.lineWidth = s * .34; c.stroke();
    for (const q of [-.5, .5]) { c.beginPath(); c.arc(...P(2.6, q), s * .19, 0, 7); c.fill(); } c.restore();
  }

  /** Première note qui peut encore être visible (les notes sont triées par temps). */
  first(t) { const n = this.a.notes; let a = 0, b = n.length; while (a < b) { const c = (a + b) >> 1; if (n[c].t < t) a = c + 1; else b = c; } return a; }
  fall() {
    const { c, W, a, col } = this, y0 = this.fy, yb = this.ky, Y = t => yb - (t - this.pos) * this.fpb; c.save(); c.beginPath(); c.rect(0, y0, W, this.fh); c.clip(); c.fillStyle = col.stage; c.fillRect(0, y0, W, this.fh);
    c.fillStyle = col.lane; for (let m = this.lo; m <= this.hi; m++) if (Music.isBlack(m)) c.fillRect(this.kx[m].x, y0, this.kx[m].w, this.fh);
    c.strokeStyle = col.lane; c.lineWidth = 1; c.beginPath(); for (let m = this.lo; m <= this.hi; m++) if (m % 12 === 0 || m % 12 === 5) { c.moveTo(this.kx[m].x, y0); c.lineTo(this.kx[m].x, yb); } c.stroke();
    const gh = Math.min(150, this.fh * .5), g = c.createLinearGradient(0, yb - gh, 0, yb); g.addColorStop(0, col.glow + '00'); g.addColorStop(1, col.glow + '3d'); c.fillStyle = g; c.fillRect(0, yb - gh, W, gh);
    if (this.loop) { c.fillStyle = col.glow; c.globalAlpha = .07; const u = Math.max(y0, Y(this.loop[1])), v = Math.min(yb, Y(this.loop[0])); if (v > u) c.fillRect(0, u, W, v - u); c.globalAlpha = 1; }
    c.strokeStyle = 'rgba(255,235,215,.13)'; c.beginPath(); for (const b of a.bars) { const y = Y(b); if (y > y0 && y < yb) { c.moveTo(0, y); c.lineTo(W, y); } } c.stroke();
    const r = Math.min(8, this.kw * .2), tMax = this.pos + this.fh / this.fpb + .1, N = a.notes;
    for (let i = this.first(this.pos - this.maxD - .2); i < N.length; i++) {
      const n = N[i]; if (n.t > tMax) break; const y1 = Y(n.t), y2 = Y(n.t + n.d) + 2; if (y2 > yb + 2) continue; const k = this.kx[n.m]; if (!k) continue;
      const x = k.x + (k.b ? 0 : k.w * .08), w = k.b ? k.w : k.w * .84, h = Math.max(7, y1 - y2 - 1), ghost = this.ghost && this.ghost(n), s = this.st[n.i], base = s === 1 ? (k.b ? col.ok2 : col.ok) : s === 2 ? col.bad : k.b ? col[n.h + '2'] : col[n.h];
      if (!ghost && (s === 1 && y1 >= yb || this.target.has(i))) { c.globalAlpha = .28; c.fillStyle = base; c.beginPath(); c.roundRect(x - 5, y1 - h - 5, w + 10, h + 10, r + 5); c.fill(); }
      c.globalAlpha = ghost ? .3 : 1; c.fillStyle = base; c.beginPath(); c.roundRect(x, y1 - h, w, h, r); c.fill();
      if (!ghost) {
        c.fillStyle = 'rgba(255,255,255,.28)'; c.beginPath(); c.roundRect(x + 2.5, y1 - h + 2, Math.max(1, w - 5), 2.5, 2); c.fill();
        const fs = Math.max(9, Math.min(16, w * .44)); c.textAlign = 'center'; c.fillStyle = '#170a03'; let y = y1 - 6;
        if (this.o.names && h > fs + 5 && w > 15) { c.font = `800 ${fs}px sans-serif`; c.fillText(Music.name(n.m, a.key, this.o.lang), x + w / 2, y); y -= fs + 3; }
        if (this.o.fingers && n.f && w > 11 && h > y1 - y + fs) { c.font = `700 ${fs * .92}px sans-serif`; c.globalAlpha = .72; c.fillText(n.f, x + w / 2, y); }
      }
      c.globalAlpha = 1;
    }
    c.restore();
  }
  keys() {
    const { c, col, ky, kh } = this, hint = new Map(), t = performance.now(); if (this.o.hint && this.a) for (const i of this.target) { const n = this.a.notes[i]; hint.set(n.m, n); } if (this.hintKeys) for (const m of this.hintKeys) hint.set(m, { h: 'R', m });
    if (kh < 8) return; const lip = Math.max(5, kh * .075), pulse = .5 + .5 * Math.sin(t / 170); c.fillStyle = '#0a0605'; c.fillRect(0, ky, this.W, kh); c.fillStyle = col.glow; c.fillRect(0, ky, this.W, 2.5);
    const key = (m, k) => {
      const p = this.pressed.get(m), on = p && (!p.until || p.until > t), n = hint.get(m), wait = this.glow && this.glow.has(m), dn = on ? 3 : 0; if (p && !on) this.pressed.delete(m);
      const h = (k.b ? (kh - 4) * .62 : kh - 5) - lip, y = ky + 3 + dn, x = k.x + (k.b ? 0 : .8), w = k.w - (k.b ? 0 : 1.6), f = on ? (p.c || col.ok) : n ? (k.b ? col[n.h + '2'] : col[n.h]) : null, rd = k.b ? 3 : 5;
      if (wait) { c.globalAlpha = .25 + .45 * pulse; c.fillStyle = col.glow; c.beginPath(); c.roundRect(x - 5, y, w + 10, h + lip + 3, 9); c.fill(); c.globalAlpha = 1; }
      c.fillStyle = k.b ? '#050404' : '#b9a892'; c.beginPath(); c.roundRect(x, y, w, h + lip - dn, [0, 0, rd, rd]); c.fill();                                      // tranche avant : donne le relief
      if (f) c.fillStyle = f; else { const g = c.createLinearGradient(0, y, 0, y + h); if (k.b) { g.addColorStop(0, '#1b1614'); g.addColorStop(.85, '#38302b'); g.addColorStop(1, '#5a4d45'); } else { g.addColorStop(0, '#d9cdbd'); g.addColorStop(.14, '#fbf6ee'); g.addColorStop(1, '#f1e9dc'); } c.fillStyle = g; }
      c.beginPath(); c.roundRect(x + (k.b ? w * .08 : 0), y, k.b ? w * .84 : w, h, [0, 0, rd, rd]); c.fill();
      if (wait) { c.globalAlpha = f ? pulse * .45 : .3 + pulse * .5; c.fillStyle = f ? '#fff' : col.glow; c.fill(); c.globalAlpha = 1; }
      if (!k.b) { const oct = m % 12 === 0; if (this.o.keys === 'all' || this.o.keys === 'c' && oct || n) { const nm = Music.name(m, 'C', this.o.lang), fs = Math.max(9, Math.min(16, k.w * .36)); if (Stage.fit(nm, k.w, fs)) { c.fillStyle = f ? '#170a03' : oct ? '#b2430f' : '#84766a'; c.font = `${oct || f ? 800 : 500} ${fs}px sans-serif`; c.textAlign = 'center'; c.fillText(nm, k.x + k.w / 2, y + h - 7); } } }
      if (n && n.f && this.o.fingers && !on) { c.fillStyle = '#170a03'; c.font = `800 ${Math.min(18, k.w * .5)}px sans-serif`; c.textAlign = 'center'; c.fillText(n.f, k.x + k.w / 2, y + h - (k.b ? 8 : 26)); }
    };
    for (let m = this.lo; m <= this.hi; m++) if (!Music.isBlack(m)) key(m, this.kx[m]); for (let m = this.lo; m <= this.hi; m++) if (Music.isBlack(m)) key(m, this.kx[m]);
  }
  static fit(s, w, fs) { return s.length * fs * .56 < w; }
  keyAt(x, y) { if (y < this.ky) return null; let r = null; for (let m = this.lo; m <= this.hi; m++) { const k = this.kx[m]; if (x >= k.x && x < k.x + k.w && (!k.b || y < this.ky + this.kh * .63)) { if (k.b) return m; r = m; } } return r; }
  press(m, c, ms) { this.pressed.set(m, { c, until: ms ? performance.now() + ms : 0 }); } release(m) { this.pressed.delete(m); }
  /** Branche le clavier tactile (plusieurs doigts). */
  touchable(on, off) {
    const at = e => { const r = this.cv.getBoundingClientRect(); return this.keyAt(e.clientX - r.left, e.clientY - r.top); }, end = e => { const m = this.ptr.get(e.pointerId); if (m != null) { this.ptr.delete(e.pointerId); off(m); } };
    this.cv.addEventListener('pointerdown', e => { const m = at(e); if (m != null) { e.preventDefault(); this.ptr.set(e.pointerId, m); on(m); } }); this.cv.addEventListener('pointermove', e => { if (!this.ptr.has(e.pointerId)) return; const m = at(e), p = this.ptr.get(e.pointerId); if (m != null && m !== p) { off(p); this.ptr.set(e.pointerId, m); on(m); } });
    for (const x of ['pointerup', 'pointercancel', 'pointerleave']) this.cv.addEventListener(x, end);
  }
}
