'use strict';
/* Écran de jeu : relie moteur, dessin, son et entrée. */
const $ = (s, r = document) => r.querySelector(s), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const ICON = { home: 'M3 11l9-8 9 8v10h-6v-6H9v6H3z', path: 'M5 21V5m0 0h11l-2 4 2 4H5', song: 'M9 18V5l11-2v13M9 18a3 3 0 11-6 0 3 3 0 016 0zm11-2a3 3 0 11-6 0 3 3 0 016 0z', drill: 'M4 9v6m3-9v12m10-12v12m3-9v6M7 12h10', me: 'M12 12a4 4 0 100-8 4 4 0 000 8zm-8 9c0-4 4-6 8-6s8 2 8 6', x: 'M5 5l14 14M19 5L5 19', pause: 'M8 5v14m8-14v14', metro: 'M9 3h6l4 18H5zM12 16l5-10', eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zm10 3a3 3 0 100-6 3 3 0 000 6z', back: 'M15 5l-7 7 7 7', mic: 'M12 15a3 3 0 003-3V6a3 3 0 00-6 0v6a3 3 0 003 3zm-7-3a7 7 0 0014 0m-7 7v3', ear: 'M4 9v6h4l5 4V5L8 9zm12 0a4 4 0 010 6', keys: 'M3 5h18v14H3zm6 0v9m6-9v9', up: 'M12 16V4m0 0L7 9m5-5l5 5M4 20h16', gear: 'M4 7h10m4 0h2M4 17h2m4 0h10M16 4v6M8 14v6' };
const ic = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[n]}"/></svg>`;
const starHtml = n => `<span class="stars" aria-label="${n} étoiles sur 3">${'★'.repeat(n)}<i>${'★'.repeat(3 - n)}</i></span>`;

const Game = (() => {
  let st, se, o, raf = 0, last = 0, off = null, msgT = 0, A, held = new Map(), listenOnly = false;
  const S = () => Store.d.set, el = id => document.getElementById(id);
  const canSound = () => Input.mode !== 'mic' || o.mode === 'listen' || (Input.native && Native.headphones());

  /** opts : mode, speed, hands, from, to, title, rhythm, primary(r) → {label, go}, done(r|null) */
  function open(arr, opts) {
    o = { mode: 'wait', speed: 1, hands: 'RL', ...opts }; A = arr; el('game').hidden = false; el('gover').hidden = true; Synth.boot();
    if (Input.native) { Native.orient('land'); Native.keepOn(true); }
    if (!st) { st = new Stage(el('cv')); st.touchable(m => { if (Input.mode !== 'touch' && o.mode !== 'listen') Synth.play(m, .5, .6); Input.touch(m); }, m => Input.touchOff(m)); addEventListener('resize', () => { if (!el('game').hidden) { st.resize(); st.setRange(st.r0, st.r1); st.layout(); } }); window.gameStage = st; }
    applyView(); const ms = arr.notes.filter(n => n.t >= arr.bars[o.from || 0] - .01 && n.t < arr.bars[o.to ?? arr.bars.length - 1]).map(n => n.m); st.resize(); st.load(arr); st.r0 = Math.min(...ms); st.r1 = Math.max(...ms); st.setRange(st.r0, st.r1); st.layout();
    if (off) off(); off = Input.on(onNote); start();
  }
  function applyView() { const s = S(); Object.assign(st.o, { view: s.view, names: s.showNames, fingers: s.fingers, keys: s.keys, lang: s.names, hint: s.hint }); }
  function start() {
    cancelAnimationFrame(raf); Synth.stopAll(); el('gover').hidden = true; held.clear(); st.pressed.clear(); st.st.fill(0);
    if (!A.hasL || !A.hasR) o.hands = 'RL';
    se = new Session(A, { mode: o.mode, speed: o.speed, hands: o.hands, from: o.from, to: o.to, assist: S().assist && !o.rhythm, latency: S().lat[Input.mode] || 0, src: Input.mode, cb: {
      note(n, when, dur) { if (canSound() && (S().accomp || o.mode === 'listen')) { Synth.play(n.m, dur, o.mode === 'listen' ? (n.h === 'R' ? .72 : .5) : .42, when); } setTimeout(() => { if (se && !se.ended && !se.paused) { st.st[n.i] = 1; st.press(n.m, st.col[n.h], Math.min(600, dur * 900)); } }, when * 1000); },
      hit(n, q, g, ms) { st.st[n.i] = 1; st.mark(n.m, true); if (Input.mode !== 'touch') st.press(n.m, st.col.ok, 260); if (o.mode === 'flow' && ms != null) msg(q === 1 ? 'Parfait' : ms < 0 ? 'Un peu tôt' : 'Un peu tard', 420); },
      wrong(m) { st.mark(m, false); st.press(m, st.col.bad, 300); }, miss(n) { st.st[n.i] = 2; },
      beat(strong, b, lead) { if ((S().metro || o.rhythm || lead && o.mode === 'flow')) Synth.click(strong); if (lead && o.mode === 'flow') { const k = Math.round(se.t0 - A.pickup - b); msg(k > 0 ? k : '', 500); } },
      assist(d) { msg(d < 0 ? 'Je ralentis un peu' : 'Tu tiens bien, j’accélère', 1600); bar(); }, end(r) { setTimeout(() => finish(r), 450); } } });
    st.ghost = n => !(o.mode === 'listen' || o.hands.includes(n.h)); st.loop = o.from || o.to ? [se.t0, se.t1] : null;
    if (o.mode === 'listen') Input.listen(false); else Input.listen(true); Input.expect(o.rhythm ? null : []); bar(); last = performance.now(); raf = requestAnimationFrame(loop); el('gmsg').classList.remove('on');
  }
  function loop(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now; if (!se.paused) se.tick(dt, now); st.pos = se.pos;
    const ex = o.mode === 'listen' ? [] : se.expected(); st.target = new Set(ex.map(n => n.i)); if (o.mode !== 'listen' && !o.rhythm) Input.expect(ex.map(n => n.m));
    st.draw(); el('gprog').firstChild.style.width = 100 * Math.max(0, Math.min(1, (se.pos - se.t0) / (se.t1 - se.t0))) + '%'; if (msgT && now > msgT) { msgT = 0; el('gmsg').classList.remove('on'); }
    if (!se.ended) raf = requestAnimationFrame(loop);
  }
  function onNote(e) {
    if (e.off) { const h = held.get(e.m); if (h) { h.stop(); held.delete(e.m); } if (e.src !== 'mic') st.release(e.m); return; }
    if (se.ended) return; if (se.paused) return;
    if (e.src === 'touch' && (Input.mode === 'touch' || o.mode === 'listen') || e.src === 'midi' && S().echo) { held.get(e.m)?.stop(); const h = Synth.play(e.m, 4, .35 + e.vel * .5); if (h) held.set(e.m, h); }
    if (e.src !== 'mic') st.press(e.m, st.col.dim);
    if (o.rhythm) { const x = se.expected()[0] || se.g.filter(g => !g.done).sort((a, b) => Math.abs(a.t - se.pos) - Math.abs(b.t - se.pos))[0]?.n[0]; if (x) e = { ...e, m: x.m }; }
    const r = se.play(e, performance.now()); if (e.src !== 'mic' && r === 'hit') st.press(e.m, st.col.ok);
  }
  function msg(t, ms) { const m = el('gmsg'); m.textContent = t; m.classList.toggle('on', t !== ''); msgT = performance.now() + ms; }
  const MODE = { wait: 'Attente', flow: 'Rythme', listen: 'Écoute' }, VIEW = { both: 'Les deux', staff: 'Partition', fall: 'Notes qui tombent' };
  function bar() {
    const src = Input.mode === 'mic' ? 'mic' : 'keys', sp = Math.round(o.speed * se.factor * 100);
    el('gbar').innerHTML = `<button class="ib" data-g="quit" aria-label="Quitter">${ic('x')}</button><div class="ttl">${esc(o.title || A.song?.t || A.title)}<small>${esc(o.sub || '')}</small></div>
    ${o.rhythm || o.lock ? '' : `<div class="seg wide" role="group" aria-label="Mode">${Object.keys(MODE).map(m => `<button data-g="mode" data-v="${m}" aria-pressed="${o.mode === m}">${MODE[m]}</button>`).join('')}</div>`}
    <div class="seg" aria-label="Vitesse"><button data-g="speed" data-v="-.1" aria-label="Moins vite">−</button><button data-g="pause" class="num" style="padding:0 4px;min-width:52px">${sp} %</button><button data-g="speed" data-v=".1" aria-label="Plus vite">+</button></div>
    ${A.hasL && A.hasR ? `<div class="seg wide" role="group" aria-label="Mains">${[['L', 'Gauche'], ['RL', 'Deux'], ['R', 'Droite']].map(([v, t]) => `<button data-g="hands" data-v="${v}" aria-pressed="${o.hands === v}">${t}</button>`).join('')}</div>` : ''}
    <button class="ib wide" data-g="metro" aria-pressed="${S().metro}" aria-label="Métronome">${ic('metro')}</button><button class="ib" data-g="pause" aria-label="Pause et réglages">${ic('pause')}</button>${o.mode === 'listen' ? '' : `<span class="dim" title="Entrée">${ic(src)}</span>`}`;
  }
  const row = (l, h) => `<div class="set"><span>${l}</span>${h}</div>`, seg = (g, c, l) => `<div class="seg">${l.map(([v, t]) => `<button data-g="${g}" data-v="${v}" aria-pressed="${String(c) === String(v)}">${t}</button>`).join('')}</div>`, sw = k => `<button class="sw" role="switch" data-g="sw" data-v="${k}" aria-checked="${!!S()[k]}" aria-label="${k}"></button>`;
  function pause() {
    if (!se || se.ended) return; se.paused = true; Synth.stopAll(); const nb = A.bars.length - 1, f = (o.from || 0) + 1, t = o.to ?? nb, sel = (id, v) => `<select id="${id}" class="btn alt" style="min-height:40px;padding:0 8px">${Array.from({ length: nb }, (_, i) => `<option ${i + 1 === v ? 'selected' : ''}>${i + 1}</option>`).join('')}</select>`;
    const g = el('gover'); g.hidden = false; g.innerHTML = `<div class="panel"><div class="row sp"><h2>Pause</h2><button class="ib" data-g="resume" aria-label="Fermer">${ic('x')}</button></div>
    ${o.rhythm || o.lock ? '' : row('Mode', seg('mode', o.mode, Object.entries(MODE)))}${A.hasL && A.hasR ? row('Mains', seg('hands', o.hands, [['L', 'Gauche'], ['RL', 'Deux'], ['R', 'Droite']])) : ''}
    ${o.rhythm ? '' : row('Mesures', `<span class="row">${sel('mf', f)} à ${sel('mt', t)}<button class="btn alt" style="min-height:40px;padding:0 13px" data-g="range">OK</button></span>`)}
    ${row('Affichage', seg('view', S().view, [['both', 'Les deux'], ['staff', 'Partition'], ['fall', 'Chute']]))}${row('Noms des notes', sw('showNames'))}${row('Doigtés', sw('fingers'))}${row('Montrer les touches à jouer', sw('hint'))}${row('Métronome', sw('metro'))}
    ${row(`Ralentir quand ça coince<br><span class="xs dim">En mode Rythme</span>`, sw('assist'))}${row(`Jouer l’autre main à ma place${Input.mode === 'mic' ? '<br><span class="xs dim">Avec le micro : seulement au casque, pour ne pas se tromper de son</span>' : ''}`, sw('accomp'))}
    <div class="row mt2"><button class="btn red gr" data-g="resume">Reprendre</button><button class="btn alt" data-g="restart">Recommencer</button></div></div>`;
  }
  function resume() { el('gover').hidden = true; if (se && se.paused) { se.paused = false; last = performance.now(); } }
  function finish(r) {
    if (el('game').hidden) return; Input.expect([]); Synth.stopAll(); if (o.mode === 'listen') { if (o.done) { const d = o.done; close(true); d({ acc: 1, listen: true }); } else pauseEnd(); return; }
    const x = o.rhythm ? App.addTime(r) : App.record(A, r, o); if (r.n >= 8 && !o.rhythm) { const L = S().lat; L[Input.mode] = Math.round(Math.max(-60, Math.min(260, (L[Input.mode] || 0) + r.med * .5))); Store.save(); }
    const pc = Math.round(r.acc * 100), pr = o.primary ? o.primary(r) : null, w = r.weak.slice(0, 5).map(q => q.b).sort((a, b) => a - b), good = r.acc >= .8; if (good && Input.mode !== 'mic') Synth.chime(true);
    const lines = []; if (o.mode === 'flow' && r.n > 5) lines.push(r.spread < 45 ? 'Rythme très régulier.' : r.spread < 85 ? 'Rythme assez régulier.' : 'Le rythme hésite encore : essaie avec le métronome.'); if (r.wrongs) lines.push(`${r.wrongs} fausse${r.wrongs > 1 ? 's' : ''} note${r.wrongs > 1 ? 's' : ''}.`); if (r.speed < o.speed - .04) lines.push('J’ai ralenti par moments pour t’aider.'); if (x && x.up >= .4) lines.push(`Ton niveau monte (+${x.up.toFixed(1).replace('.', ',')}).`);
    const g = el('gover'); g.hidden = false; g.innerHTML = `<div class="panel"><div class="res"><div><div class="big num">${pc} %</div>${starHtml(r.stars)}</div><div class="gr"><h2>${pc >= 97 ? 'Impeccable !' : pc >= 90 ? 'Superbe !' : pc >= 80 ? 'Bien joué !' : pc >= 60 ? 'Ça prend forme' : 'On reprend calmement'}</h2><p class="soft mt2" style="margin-top:6px">${lines.join(' ')}</p><p class="xs dim num">+${x ? x.xp : 0} points</p></div></div>
    ${w.length && !o.rhythm ? `<div class="mt2"><p class="sm soft">À retravailler :</p><div class="row wrap" style="margin-top:6px;gap:8px">${w.map(b => `<button class="chip" style="background:var(--tint)" data-g="weak" data-v="${b}">Mesure ${b + 1}</button>`).join('')}</div></div>` : ''}
    <div class="row wrap mt2">${pr ? `<button class="btn red gr" data-g="primary">${pr.label}</button>` : ''}<button class="btn ${pr ? 'alt' : 'red gr'}" data-g="restart">Rejouer</button>${pc < 75 && o.speed > .45 && o.mode === 'flow' ? '<button class="btn alt" data-g="slower">Plus lentement</button>' : ''}${o.back ? '<button class="btn alt" data-g="whole">Revenir au passage entier</button>' : ''}${pr ? '' : '<button class="btn alt" data-g="done">Terminer</button>'}</div></div>`;
    if (pr) o._pr = pr; o._r = r;
  }
  function pauseEnd() { const g = el('gover'); g.hidden = false; g.innerHTML = `<div class="panel"><h2>À toi de jouer</h2><div class="row wrap mt2"><button class="btn red gr" data-g="mode" data-v="wait">Apprendre, sans pression</button><button class="btn alt" data-g="mode" data-v="flow">En rythme</button><button class="btn alt" data-g="restart">Réécouter</button></div></div>`; }
  function close(silent) { cancelAnimationFrame(raf); if (se) se.ended = true; if (off) { off(); off = null; } Synth.stopAll(); Input.listen(false); el('game').hidden = true; if (Input.native && !silent) { Native.orient('any'); Native.keepOn(false); } }
  function quit(r) { const d = o.done; close(); d ? d(r || null) : App.render(); }
  document.getElementById('game').addEventListener('click', e => {
    const b = e.target.closest('[data-g]'); if (!b) return; const g = b.dataset.g, v = b.dataset.v;
    if (g === 'quit') quit(); else if (g === 'pause') se.paused ? resume() : pause(); else if (g === 'resume') resume(); else if (g === 'restart') start(); else if (g === 'done') quit(o._r);
    else if (g === 'mode') { o.mode = v; o.primary && o.lesson !== true && (o.primary = null); start(); } else if (g === 'hands') { o.hands = v; start(); } else if (g === 'speed') { o.speed = Math.max(.3, Math.min(1.5, Math.round((o.speed + +v) * 20) / 20)); se.speed = o.speed; se.factor = 1; bar(); }
    else if (g === 'metro') { S().metro = !S().metro; Store.save(); bar(); } else if (g === 'sw') { S()[v] = !S()[v]; b.setAttribute('aria-checked', S()[v]); Store.save(); applyView(); if (v === 'assist') se.assist = S().assist; bar(); st.draw(); }
    else if (g === 'view') { S().view = v; Store.save(); applyView(); st.layout(); st.draw(); pause(); } else if (g === 'range') { const f = +$('#mf').value - 1, t = +$('#mt').value; o.from = Math.min(f, t - 1); o.to = Math.max(t, f + 1); start(); }
    else if (g === 'slower') { o.speed = Math.max(.4, o.speed - .15); start(); } else if (g === 'weak') { o.back ||= { from: o.from, to: o.to, mode: o.mode }; o.from = Math.max(0, +v - 0); o.to = Math.min(A.bars.length - 1, +v + 2); if (+v > 0) o.from = +v - 1; o.mode = 'wait'; start(); }
    else if (g === 'whole') { Object.assign(o, o.back); o.back = null; start(); } else if (g === 'primary') { const p = o._pr, r = o._r; close(true); p.go(r); }
  });
  return { open, quit, pause, get active() { return !el('game').hidden; }, get session() { return se; }, back() { if (!el('gover').hidden && se.paused) resume(); else if (se.ended) quit(o._r); else pause(); } };
})();
