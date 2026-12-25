'use strict';
/* Écrans d'explication et de questions : info, trouver une touche, lire une note, reconnaître à l'oreille. */
const Quiz = (() => {
  const Q = document.getElementById('quiz'); let st = null, off = null, raf = 0, done = null, tm = 0, cur = null;
  const lang = () => Store.d.set.names, nm = (m, k = 'C') => Music.name(m, k, lang());
  function shell(title, i, n, body, foot = '') { Q.hidden = false; Q.innerHTML = `<header style="display:flex;align-items:center;gap:8px;padding:6px 10px;background:var(--card)"><button class="ib" data-q="quit" aria-label="Quitter">${ic('x')}</button><b class="gr t">${esc(title)}</b>${n ? `<span class="soft num" style="padding-right:8px">${i} / ${n}</span>` : ''}</header><div style="height:4px;background:var(--edge)"><i style="display:block;height:100%;width:${n ? 100 * (i - 1) / n : 0}%;background:var(--rh)"></i></div><div class="body">${body}</div>${foot}`; }
  function stage(id, h, arr, o, keys) {
    const cv = document.getElementById(id); cv.style.height = h + 'px'; st = new Stage(cv, { lang: lang(), fingers: false, hint: true, ...o });
    if (arr) { st.load(arr); st.layout(); if (o.view === 'staff') { st.kh = 0; st.ky = h; st.sh = h; st.fh = 0; const u = st.grand ? 23 : 13.5; st.sp = Math.min(13, h / u); st.yT = h / 2 + 2 * st.sp; st.yB = h / 2 - 2 * st.sp; } } if (keys) { st.setRange(...keys); st.layout(); }
    const lp = () => { st.draw(); raf = requestAnimationFrame(lp); }; cancelAnimationFrame(raf); lp(); return st;
  }
  const H = () => innerHeight, sz = f => Math.round(Math.min(f * H(), 230));
  function stop() { cancelAnimationFrame(raf); clearTimeout(tm); if (off) off(); off = null; Input.listen(false); Synth.stopAll(); }
  function end(r) { stop(); Q.hidden = true; const d = done; done = null; d && d(r); }
  function open(o, cb) { stop(); done = cb; cur = o; if (Input.native) Native.keepOn(true); Synth.boot(); ({ info, find, read, ear })[o.k](o); }

  function info(o) {
    const has = o.staff || o.lh, small = H() < 480; shell(o.title || '', o.i || 0, o.n || 0, `<h2 style="font-size:26px">${o.h}</h2><p class="txt">${o.x}</p>${has ? '<canvas id="qs"></canvas>' : ''}${o.keys && !(has && small) ? '<canvas id="qk"></canvas>' : ''}`, `<div class="row" style="padding:10px 16px calc(12px + env(safe-area-inset-bottom));justify-content:center">${has || o.keys ? `<button class="btn alt" data-q="hear">${ic('ear')}Écouter</button>` : ''}<button class="btn red" style="min-width:180px" data-q="next">Compris</button></div>`);
    let a = null; if (has) { a = Arrange.quick(o.lay || o.staff || '', { lh: o.lh, key: o.key, m: o.m, L: 1 / 4 }); stage('qs', sz(.3), a, { view: 'staff', names: true }); const s1 = st, r1 = raf; if (o.keys && !small) { cancelAnimationFrame(r1); stage('qk', sz(.22), null, { view: 'keys', keys: 'all' }, [Math.min(48, ...o.keys), Math.max(72, ...o.keys)]); const s2 = st; s2.hintKeys = o.keys; cancelAnimationFrame(raf); const lp = () => { s1.draw(); s2.draw(); raf = requestAnimationFrame(lp); }; lp(); } }
    else if (o.keys) { stage('qk', sz(.3), null, { view: 'keys', keys: 'all' }, [Math.min(48, ...o.keys), Math.max(72, ...o.keys)]); st.hintKeys = o.keys; }
    if (st && o.keys) st.touchable(m => { Synth.play(m, .8, .6); st.press(m, st.col.ok); }, m => st.release(m));
    cur.hear = () => { if (a) { const b = 60 / 84; a.notes.forEach(n => Synth.play(n.m, n.d * b, .7, n.t * b)); } else o.keys.forEach((m, i) => Synth.play(m, .7, .7, i * .5)); };
  }

  /** Attend une note jouée (toute entrée) ou touchée à l'écran. */
  function hear(f, exp) { if (off) off(); off = Input.on(e => { if (!e.off) f(e.m, e); }); Input.listen(true); Input.expect(exp); }

  function find(o) {
    let i = 0, good = 0, miss = false; const seq = o.seq, ask = () => {
      const m = seq[i]; shell(o.h, i + 1, seq.length, `<p class="soft">Joue un</p><div class="heard">${nm(m, Music.isBlack(m) ? 'G' : 'C')}</div><p class="soft" id="qh">&nbsp;</p><canvas id="qk"></canvas>`);
      stage('qk', sz(.42), null, { view: 'keys', keys: 'none' }, [48, 76]); const S = st; S.touchable(k => { if (Input.mode !== 'touch') Synth.play(k, .6, .6); Input.touch(k); }, k => Input.touchOff(k)); miss = false; let ok = false;
      hear((k, e) => { if (ok) return; if (Input.mode === 'touch') Synth.play(k, .7, .65); if (k % 12 === m % 12) { ok = true; if (!miss) good++; S.press(k, S.col.ok, 700); $('#qh').textContent = 'Oui !'; tm = setTimeout(() => ++i < seq.length ? ask() : end({ acc: good / seq.length }), 750); } else if (e.src !== 'mic' || e.conf > .6) { miss = true; S.press(k, S.col.bad, 500); $('#qh').textContent = `Ça, c’est ${nm(k)}. Regarde les groupes de noires.`; S.hintKeys = [m]; } }, [m - 12, m, m + 12]);
    }; ask();
  }

  function read(o) {
    const n = o.n || 10, stat = Store.d.notes, key = o.key || 'C'; let i = 0, good = 0, lastM = null, t0 = 0, tot = 0; const pool = o.pool;
    const pickN = () => { const w = pool.map(m => m === lastM ? 0 : 1 + Math.min(4, (stat[m]?.[1] || 0) * 1.2 / Math.max(1, (stat[m]?.[0] || 0) * .4))); let r = Math.random() * w.reduce((a, b) => a + b, 0); for (let k = 0; k < pool.length; k++) if ((r -= w[k]) <= 0) return pool[k]; return pool[0]; };
    const names = [0, 2, 4, 5, 7, 9, 11].map(x => 60 + x), ask = () => {
      const m = lastM = pickN(), lh = m < 60 || (m === 60 && o.bass), sp = Music.spell(m, key), abc = (sp.acc > 0 ? '^' : sp.acc < 0 ? '_' : '') + (sp.oct >= 5 ? sp.letter.toLowerCase() + "'".repeat(sp.oct - 5) : sp.letter + ','.repeat(4 - sp.oct)) + '4|';
      shell(o.h, i + 1, n, `<canvas id="qs"></canvas><p class="soft" id="qh">Joue cette note${Input.mode === 'mic' && !Input.native ? '' : ' sur ton piano'}, ou choisis son nom</p><div class="ans">${names.map(k => `<button data-q="name" data-v="${k}">${nm(k)}</button>`).join('')}</div>`); stage('qs', sz(.42), Arrange.quick(lh ? '' : abc, { lh: lh ? abc : '' }), { view: 'staff', names: false }); st.x0 = Math.max(st.x0, st.W / 2); t0 = performance.now(); let first = true, ok = false;
      const ans = (right, btn, k) => { if (ok) return; if (right) { ok = true; if (first) { good++; tot += performance.now() - t0; } (stat[m] ||= [0, 0])[first ? 0 : 1]++; Store.save(); btn ||= [...Q.querySelectorAll('[data-q=name]')].find(b => nm(+b.dataset.v) === Music.name(m - sp.acc, 'C', lang())); btn?.classList.add('ok'); st.st.fill(1); $('#qh').textContent = nm(m, key); if (Input.mode !== 'mic') Synth.play(m, .8, .6); tm = setTimeout(() => ++i < n ? ask() : end({ acc: good / n, ms: good ? tot / good : 0 }), 650); } else { first = false; btn?.classList.add('ko'); $('#qh').textContent = k != null ? `Ça, c’est ${nm(k)}. Essaie encore.` : 'Essaie encore.'; } };
      cur.name = (k, b) => ans(Music.LET[Music.spell(k, 'C').step % 7] === sp.letter, b); hear((k, e) => { if (k === m) ans(true); else if (e.src !== 'mic' || e.conf > .6 && ![12, 19, 24, 7].includes(Math.abs(k - m))) ans(false, null, k); }, [m]);
    }; ask();
  }

  function ear(o) {
    const n = o.n || 8, T = { dir: [['Monte', 1], ['Descend', -1]], chord: [['Majeur', 0], ['Mineur', 1]], notes: [60, 64, 67].map((m, k) => [nm(m), k]), interval: [['Seconde', 2], ['Tierce', 4], ['Quinte', 7], ['Octave', 12]] }[o.type]; let i = 0, good = 0;
    const ask = () => {
      const a = Drills.pick(T)[1], r = 55 + Math.floor(Math.random() * 12); const sound = () => { Synth.stopAll(); if (o.type === 'chord') { const v = [r, r + (a ? 3 : 4), r + 7]; v.forEach(m => Synth.play(m, 1.6, .6)); v.forEach((m, k) => Synth.play(m, .45, .6, 1.8 + k * .4)); } else if (o.type === 'notes') { Synth.play(60, .7, .5); Synth.play([60, 64, 67][a], 1.2, .7, 1); } else { const d = o.type === 'dir' ? a * (1 + (r % 5)) : a; Synth.play(r + 5, .7, .7); Synth.play(r + 5 + d, 1, .7, .75); } };
      const q = { dir: 'La deuxième note monte ou descend ?', chord: 'Lumineux ou sombre ?', notes: `La première note est ${nm(60)}. Et la seconde ?`, interval: 'Quel écart entre les deux notes ?' }[o.type]; shell(o.h, i + 1, n, `<h2>${q}</h2><button class="btn alt" data-q="again">${ic('ear')}Réécouter</button><div class="ans">${T.map(([t, v]) => `<button data-q="pick" data-v="${v}">${t}</button>`).join('')}</div><p class="soft" id="qh">&nbsp;</p>`);
      let lock = false; cur.hear = sound; cur.pick = (v, b) => { if (lock) return; lock = true; const ok = v === a; if (ok) good++; b.classList.add(ok ? 'ok' : 'ko'); if (!ok) Q.querySelector(`[data-q=pick][data-v="${a}"]`).classList.add('ok'); $('#qh').textContent = ok ? 'Exact' : 'Réécoute bien la différence'; if (!ok) sound(); tm = setTimeout(() => ++i < n ? ask() : end({ acc: good / n }), ok ? 800 : 2600); }; (Synth.ready || Promise.resolve()); tm = setTimeout(sound, 350);
    }; ask();
  }
  Q.addEventListener('click', e => { const b = e.target.closest('[data-q]'); if (!b) return; const q = b.dataset.q; if (q === 'quit') end(null); else if (q === 'next') end({ acc: 1, info: true }); else if (q === 'hear' || q === 'again') cur.hear?.(); else if (q === 'name') cur.name(+b.dataset.v, b); else if (q === 'pick') cur.pick(+b.dataset.v, b); });
  return { open, get active() { return !Q.hidden; }, back() { end(null); } };
})();
