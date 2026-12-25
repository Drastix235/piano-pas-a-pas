'use strict';
/* Piano de synthèse, calculé au premier lancement (aucun fichier son dans l'appli). */
const Synth = (() => {
  let ctx, master, dry, bank = {}, ready = null, vol = .8, live = new Set();
  const SR = 32000, STEP = 4, LO = 24, HI = 104;
  function boot() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ready; }
    ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.connect(ctx.destination);
    master = ctx.createGain(); master.gain.value = vol; master.connect(comp);
    dry = ctx.createGain(); dry.connect(master);
    const n = Math.floor(ctx.sampleRate * 1.3), ir = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let y = 0; for (let i = 0; i < n; i++) { y += ((Math.random() * 2 - 1) - y) * .35; d[i] = y * Math.exp(-i / n * 6.5) * Math.min(1, i / 300); } }
    const rv = ctx.createConvolver(); rv.buffer = ir; const wet = ctx.createGain(); wet.gain.value = .2; dry.connect(rv); rv.connect(wet); wet.connect(master);
    ready = (async () => { for (const m of order()) { bank[m] = render(m); await new Promise(r => setTimeout(r, 0)); } })();
    return ready;
  }
  const order = () => { const o = []; for (let m = LO; m <= HI; m += STEP) o.push(m); return o.sort((a, b) => Math.abs(a - 62) - Math.abs(b - 62)); };

  function render(m) {
    const f0 = 440 * 2 ** ((m - 69) / 12), secs = m < 60 ? 4 : m < 80 ? 3 : 1.8, n = Math.floor(secs * SR), out = new Float32Array(n);
    const B = .00013 * 2 ** ((Math.abs(m - 45)) / 13), bright = m < 48 ? .74 : m < 72 ? .56 : .4;
    for (let p = 1; p <= 26; p++) {
      const f = p * f0 * Math.sqrt(1 + B * p * p); if (f > SR * .45) break;
      const hammer = Math.abs(Math.sin(Math.PI * p / 7.6)) * .85 + .15;          // le marteau frappe au 1/8 de la corde
      const a = Math.pow(bright, p - 1) * hammer * (f0 < 110 && p === 1 ? .55 : 1);
      const dk = .55 + 2 ** ((m - 60) / 14) * .75 + p * .34 * 2 ** ((m - 60) / 30);
      for (const [cents, g] of [[-.7, .5], [.9, .5]]) {
        const w = 2 * Math.PI * f * 2 ** (cents / 1200) / SR, k = 2 * Math.cos(w), ph = Math.random() * 6.28;
        let y1 = Math.sin(ph - w), y2 = Math.sin(ph - 2 * w), e = a * g * .7, e2 = a * g * .3;
        const r = Math.exp(-dk * 1.7 / SR), r2 = Math.exp(-dk * .42 / SR);
        for (let i = 0; i < n; i++) { const y = k * y1 - y2; y2 = y1; y1 = y; out[i] += y * (e + e2); e *= r; e2 *= r2; }
      }
    }
    let lp = 0, mx = 0; const c = .06 + m / 500;
    for (let i = 0; i < 1400; i++) { lp += ((Math.random() * 2 - 1) - lp) * c; out[i] += lp * .5 * Math.exp(-i / 260); }
    for (let i = 0; i < n; i++) { if (i < 40) out[i] *= i / 40; if (i > n - 3000) out[i] *= (n - i) / 3000; mx = Math.max(mx, Math.abs(out[i])); }
    const buf = ctx.createBuffer(1, n, SR), d = buf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = out[i] / mx;
    return buf;
  }
  /** Joue une note ; when = retard en secondes. */
  function play(m, dur = .8, vel = .7, when = 0) {
    boot();
    let k = LO + Math.round((m - LO) / STEP) * STEP; k = Math.max(LO, Math.min(HI, k));
    if (!bank[k]) k = Object.keys(bank).map(Number).sort((a, b) => Math.abs(a - m) - Math.abs(b - m))[0];
    if (k == null) { ready.then(() => play(m, dur, vel)); return null; }
    const s = ctx.createBufferSource(), g = ctx.createGain(), lp = ctx.createBiquadFilter(), t = ctx.currentTime + Math.max(0, when);
    s.buffer = bank[k]; s.playbackRate.value = 2 ** ((m - k) / 12);
    lp.type = 'lowpass'; lp.frequency.value = 900 + 9000 * vel * vel;
    g.gain.setValueAtTime(vel * .5, t); g.gain.setValueAtTime(vel * .5, t + dur); g.gain.exponentialRampToValueAtTime(.0005, t + dur + .22);
    s.connect(lp); lp.connect(g); g.connect(dry); s.start(t); s.stop(t + dur + .3);
    const h = { stop() { try { const n = ctx.currentTime; g.gain.cancelScheduledValues(n); g.gain.setTargetAtTime(0, n, .06); s.stop(n + .35); } catch (e) { } } };
    live.add(h); s.onended = () => live.delete(h);
    return h;
  }
  function click(strong, when = 0) {
    boot(); const t = ctx.currentTime + Math.max(0, when), o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'triangle'; o.frequency.value = strong ? 7200 : 6100;                  // au-dessus de la zone écoutée par le micro
    g.gain.setValueAtTime(strong ? .5 : .3, t); g.gain.exponentialRampToValueAtTime(.001, t + .03); o.connect(g); g.connect(master); o.start(t); o.stop(t + .04);
  }
  const chime = ok => (ok ? [76, 79, 84] : [57, 56]).forEach((m, i) => play(m, .3, .45, i * .09));
  return { boot, play, click, chime, stopAll() { live.forEach(h => h.stop()); live.clear(); }, setVolume(v) { vol = v; if (master) master.gain.value = v; }, get ready() { return ready; }, suspend() { ctx && ctx.suspend(); } };
})();
