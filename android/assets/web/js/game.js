'use strict';
/* Écran de jeu : relie moteur, dessin, son et entrée. */
const $ = (s, r = document) => r.querySelector(s), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const ICON = { home: 'M3 11l9-8 9 8v10h-6v-6H9v6H3z', path: 'M5 21V5m0 0h11l-2 4 2 4H5', song: 'M9 18V5l11-2v13M9 18a3 3 0 11-6 0 3 3 0 016 0zm11-2a3 3 0 11-6 0 3 3 0 016 0z', drill: 'M4 9v6m3-9v12m10-12v12m3-9v6M7 12h10', me: 'M12 12a4 4 0 100-8 4 4 0 000 8zm-8 9c0-4 4-6 8-6s8 2 8 6', x: 'M5 5l14 14M19 5L5 19', pause: 'M8 5v14m8-14v14', metro: 'M9 3h6l4 18H5zM12 16l5-10', eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zm10 3a3 3 0 100-6 3 3 0 000 6z', back: 'M15 5l-7 7 7 7', mic: 'M12 15a3 3 0 003-3V6a3 3 0 00-6 0v6a3 3 0 003 3zm-7-3a7 7 0 0014 0m-7 7v3', ear: 'M4 9v6h4l5 4V5L8 9zm12 0a4 4 0 010 6', keys: 'M3 5h18v14H3zm6 0v9m6-9v9', up: 'M12 16V4m0 0L7 9m5-5l5 5M4 20h16', gear: 'M4 7h10m4 0h2M4 17h2m4 0h10M16 4v6M8 14v6', coach: 'M4 5h16v11H10l-5 4v-4H4zM9 10.5h.01M12 10.5h.01M15 10.5h.01', book: 'M4 5c3-1 6-1 8 1 2-2 5-2 8-1v13c-3-1-6-1-8 1-2-2-5-2-8-1zM12 6v13', flame: 'M12 21c-4 0-7-3-7-6.500C5 10 9 8.5 9.5 3c4 2 5 5 4.5 7.5 1-.4 1.700-1.300 2-2.5 2 2 3 4.2 3 6.5 0 3.5-3 6.5-7 6.500z', L: 'M17 21c-5 0-9-3-10-7L4.5 10c-.6-1.400 1-2.2 2-1.200L9 11.500V5a1.300 1.300 0 012.600 0V4a1.300 1.300 0 012.600 0v1a1.300 1.300 0 012.600 0v2.500a1.300 1.300 0 012.600 0V15c0 3-1 6-2.400 6z', RL: 'M9.5 20C6 20 3.5 18 3 15l-1-3.500c-.3-1 .9-1.5 1.5-.6L5 13V7a1 1 0 012 0V6a1 1 0 012 0v1a1 1 0 012 0v8c0 2-.5 4-1.5 5zm5 0c3.5 0 6-2 6.5-5l1-3.500c.3-1-.9-1.5-1.5-.6L19 13V7a1 1 0 00-2 0V6a1 1 0 00-2 0v1a1 1 0 00-2 0v8c0 2 .5 4 1.5 5z', usb: 'M8 8h8v6a4 4 0 01-8 0zM10 8V4h4v4M12 18v3' };
ICON.R = ICON.L;
const ic = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path ${n === 'R' ? 'transform="matrix(-1 0 0 1 24 0)" ' : ''}d="${ICON[n]}"/></svg>`;
/** Pochette d'un morceau : un disque dont l'anneau suit la vraie mélodie. */
const HUE = { jeux: '#ff7a35', classique: '#ffc56b', noel: '#63dca0', monde: '#ff7f9c', facile: '#6cc0ff', jazz: '#c49bff', chansons: '#ffa98a', perso: '#2fe6bd' };
function cover(s) {
  const w = Arrange.wave(s), n = w.length, c = HUE[s.cat] || HUE.classique, p = Array.from(w, (v, i) => { const a = i / n * 6.2832 - 1.5708, r = 25 + v * 1.9; return `${(50 + r * Math.cos(a)).toFixed(1)} ${(50 + r * Math.sin(a)).toFixed(1)}`; }).join('L');
  return `<span class="cov"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="49.5" fill="#120c09" stroke="${c}" stroke-opacity=".5"/><g fill="none" stroke="#fff" stroke-opacity=".07"><circle cx="50" cy="50" r="45"/><circle cx="50" cy="50" r="40.5"/><circle cx="50" cy="50" r="31"/></g><path d="M${p}Z" fill="${c}" fill-opacity=".22" stroke="${c}" stroke-width="1.5" stroke-linejoin="round"/><circle cx="50" cy="50" r="15.5" fill="${c}"/><text x="50" y="56.5" text-anchor="middle" font-family="Noto Serif,Georgia,serif" font-weight="700" font-size="18" fill="#190b04">${esc(s.t.replace(/^(Le |La |L’|Les |Un |Une )/, '')[0].toUpperCase())}</text></svg></span>`;
}
const scoreRing = (v, col = 'var(--ok)') => `<div class="score" role="img" aria-label="${Math.round(v * 100)} %"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" fill="none" stroke="var(--edge)" stroke-width="7"/><circle cx="50" cy="50" r="44" fill="none" stroke="${col}" stroke-width="14" stroke-opacity=".18" stroke-linecap="round" stroke-dasharray="${276.5 * v} 277"/><circle cx="50" cy="50" r="44" fill="none" stroke="${col}" stroke-width="7" stroke-linecap="round" stroke-dasharray="${276.5 * v} 277"/></svg><b class="num"><span>${Math.round(v * 100)}<small>&nbsp;%</small></span></b></div>`;
const nb = h => h.replace(/« /g, "«\u00a0").replace(/ »/g, "\u00a0»").replace(/ ([?!:;%])/g, "\u00a0$1");
const starHtml = n => `<span class="stars" aria-label="${n} étoiles sur 3">${'★'.repeat(n)}<i>${'★'.repeat(3 - n)}</i></span>`;

const Game = (() => {
  let st, se, o, raf = 0, last = 0, off = null, msgT = 0, tok = 0, A, held = new Map(), listenOnly = false;
  const S = () => Store.d.set, el = id => document.getElementById(id);
  const canSound = () => Input.mode !== 'mic' || o.mode === 'listen' || (Input.native && Native.headphones());

  /** opts : mode, speed, hands, from, to, title, rhythm, primary(r) → {label, go}, done(r|null) */
  function open(arr, opts) {
    o = { mode: 'back', speed: 1, hands: 'RL', ...opts }; ; A = arr; el('game').hidden = false; el('gover').hidden = true; Synth.boot();
    if (Input.native) { Native.orient('land'); Native.keepOn(true); }
    if (!st) { st = new Stage(el('cv')); st.touchable(m => { if (Input.mode !== 'touch' && o.mode !== 'listen') Synth.play(m, .5, .6); Input.touch(m); }, m => Input.touchOff(m)); addEventListener('resize', () => { if (!el('game').hidden) { st.resize(); st.setRange(st.r0, st.r1); st.layout(); } }); window.gameStage = st; }
    applyView(); el('gskip').hidden = true; const ms = arr.notes.filter(n => n.t >= arr.bars[o.from || 0] - .01 && n.t < arr.bars[o.to ?? arr.bars.length - 1]).map(n => n.m); st.resize(); st.load(arr); st.r0 = Math.min(...ms); st.r1 = Math.max(...ms); st.setRange(st.r0, st.r1); st.layout();
    if (off) off(); off = Input.on(onNote); start();
  }
  function applyView() { const s = S(); Object.assign(st.o, { view: s.view, names: s.showNames, fingers: s.fingers, keys: s.keys, lang: s.names, hint: s.hint }); }
  const flowing = () => o.mode === 'flow' || o.mode === 'back';
  function start() {
    const me = ++tok; st.glow = null; st.parts = []; el('gskip').hidden = true;
    cancelAnimationFrame(raf); Synth.stopAll(); el('gover').hidden = true; held.clear(); st.pressed.clear(); st.st.fill(0);
    if (!A.hasL || !A.hasR) o.hands = 'RL';
    se = new Session(A, { mode: o.mode === 'back' ? 'flow' : o.mode, rewind: o.mode === 'back' && !o.rhythm, speed: o.speed, hands: o.hands, from: o.from, to: o.to, assist: S().assist && !o.rhythm, latency: S().lat[Input.mode] || 0, src: Input.mode, cb: {
      note(n, when, dur) { if (canSound() && (S().accomp || o.mode === 'listen')) { Synth.play(n.m, dur, o.mode === 'listen' ? (n.h === 'R' ? .72 : .5) : .42, when); } setTimeout(() => { if (tok === me && !se.ended && !se.paused && !se.rw) { st.st[n.i] = 1; st.press(n.m, st.col[n.h], Math.min(600, dur * 900)); } }, when * 1000); },
      hit(n, q, g, ms) { st.st[n.i] = 1; st.mark(n.m, true); if (Input.mode !== 'touch') st.press(n.m, st.col.ok, 260); if (flowing() && ms != null && !st.glow) msg(q === 1 ? 'Parfait' : ms < 0 ? 'Un peu tôt' : 'Un peu tard', 420); },
      heard: m => Input.heard(m), wrong(m) { st.mark(m, false); st.press(m, st.col.bad, 300); }, miss(n) { st.st[n.i] = 2; },
      rewind(g, to, k, hold) { Synth.stopAll(); st.pressed.clear(); const miss = g.n.map(n => n.i); setTimeout(() => { if (tok !== me) return; for (const n of A.notes) if (n.t >= to - .01 && n.t <= g.t + 8) st.st[n.i] = 0; }, 240); const nm = g.missing.map(n => Music.name(n.m, A.key, S().names)).join(' + '); st.glow = new Set(g.missing.map(n => n.m)); msg(hold ? `Je t’attends sur ${nm}` : k > 1 ? `Encore une fois : ${nm}` : `On revient en arrière : ${nm}`, 2600, true); bar(); },
      beat(strong, b, lead) { if ((S().metro || o.rhythm || lead && flowing())) Synth.click(strong); if (lead && flowing()) { const k = Math.round(se.t0 - A.pickup - b); msg(k > 0 ? k : '', 500); } },
      assist(d) { msg(d < 0 ? 'Je ralentis un peu' : 'Tu tiens bien, j’accélère', 1600); bar(); }, end(r) { setTimeout(() => finish(r), 450); } } });
    st.ghost = n => !(o.mode === 'listen' || o.hands.includes(n.h)); st.loop = o.from || o.to ? [se.t0, se.t1] : null;
    if (o.mode === 'listen') Input.listen(false); else Input.listen(true); Input.expect(o.rhythm ? null : []); bar(); last = performance.now(); raf = requestAnimationFrame(loop); el('gmsg').classList.remove('on');
  }
  function loop(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now; if (!se.paused) se.tick(dt, now); st.pos = se.pos; const W = se.g[se.hold >= 0 ? se.hold : -1]; if (st.glow && !se.rw && !W && ![...se.g.slice(se.gi, se.gi + 14)].some(g => g.fail && !g.done && g.n.some(n => st.glow.has(n.m)))) st.glow = null; const sk = !(se.stuck || W && se.gi === se.hold && se.waitT > 4); if (el('gskip').hidden !== sk) el('gskip').hidden = sk; if (W && se.gi === se.hold && !se.rw) msg(`Je t’attends sur ${W.n.filter(n => !W.hit.has(n.m)).map(n => Music.name(n.m, A.key, S().names)).join(' + ')}`, 200, true);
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
  function msg(t, ms, back) { const m = el('gmsg'); m.textContent = t; m.classList.toggle('back', !!back); m.classList.toggle('on', t !== ''); msgT = performance.now() + ms; }
  const MODE = { back: 'Retour auto', wait: 'Attente', flow: 'Concert', listen: 'Écoute' };
  const HANDS = [['L', 'Gauche'], ['RL', 'Deux mains'], ['R', 'Droite']];
  function bar() {
    const src = Input.mode === 'mic' ? 'mic' : Input.mode === 'midi' ? 'usb' : 'keys', sp = Math.round(o.speed * se.factor * 100), two = A.hasL && A.hasR && !o.rhythm;
    el('gbar').innerHTML = `<button class="ib" data-g="quit" aria-label="Quitter">${ic('x')}</button><div class="ttl">${esc(o.title || A.song?.t || A.title)}<small>${esc(o.sub || '')}</small></div>
    ${two ? `<div class="seg wide" role="group" aria-label="Mains">${HANDS.map(([v, t]) => `<button data-g="hands" data-v="${v}" aria-pressed="${o.hands === v}">${t}</button>`).join('')}</div>` : ''}
    <div class="seg" role="group" aria-label="Vitesse"><button data-g="speed" data-v="-.1" aria-label="Moins vite">−</button><span class="num" style="align-self:center;min-width:46px;text-align:center;font-weight:600;font-size:14px">${sp} %</span><button data-g="speed" data-v=".1" aria-label="Plus vite">+</button></div>
    <button class="ib wide" data-g="metro" aria-pressed="${S().metro}" aria-label="Métronome">${ic('metro')}</button>${o.mode === 'listen' ? '' : `<span class="wide" style="color:var(--${Input.mode === 'touch' ? 'dim' : 'ok'})" title="Entrée">${ic(src)}</span>`}<button class="ib" data-g="pause" aria-label="Pause et réglages">${ic('pause')}</button>`;
  }
  const row = (l, h) => `<div class="set"><span>${l}</span>${h}</div>`, seg = (g, c, l) => `<div class="seg">${l.map(([v, t]) => `<button data-g="${g}" data-v="${v}" aria-pressed="${String(c) === String(v)}">${t}</button>`).join('')}</div>`, sw = k => `<button class="sw" role="switch" data-g="sw" data-v="${k}" aria-checked="${!!S()[k]}" aria-label="${k}"></button>`;
  function pause() {
    if (!se || se.ended) return; se.paused = true; Synth.stopAll(); const nb = A.bars.length - 1, f = (o.from || 0) + 1, t = o.to ?? nb, sel = (id, v) => `<select id="${id}" class="btn alt slim">${Array.from({ length: nb }, (_, i) => `<option ${i + 1 === v ? 'selected' : ''}>${i + 1}</option>`).join('')}</select>`;
    const g = el('gover'); g.hidden = false; g.className = ''; g.innerHTML = `<div class="panel"><div class="row sp"><h2>Pause</h2><button class="ib" data-g="resume" aria-label="Fermer">${ic('x')}</button></div>
    ${o.rhythm || o.lock ? '' : row('Mode', seg('mode', o.mode, Object.entries(MODE)))}${A.hasL && A.hasR ? row('Mains', seg('hands', o.hands, HANDS)) : ''}
    ${o.rhythm ? '' : row('Mesures', `<span class="row">${sel('mf', f)} à ${sel('mt', t)}<button class="btn alt slim" data-g="range">OK</button></span>`)}
    ${row('Affichage', seg('view', S().view, [['fall', 'Notes'], ['both', 'Les deux'], ['staff', 'Partition']]))}${row('Noms des notes', sw('showNames'))}${row('Doigtés', sw('fingers'))}${row('Montrer les touches à jouer', sw('hint'))}${row('Métronome', sw('metro'))}
    ${row(`Ralentir quand ça coince`, sw('assist'))}${row(`Jouer l’autre main à ma place${Input.mode === 'mic' ? '<br><span class="xs dim">Avec le micro : seulement au casque, pour ne pas se tromper de son</span>' : ''}`, sw('accomp'))}
    <div class="row mt2"><button class="btn gr" data-g="resume">Reprendre</button><button class="btn alt" data-g="restart">Recommencer</button></div></div>`;
  }
  function resume() { el('gover').hidden = true; if (se && se.paused) { se.paused = false; last = performance.now(); } }
  function finish(r) {
    if (el('game').hidden) return; Input.expect([]); Synth.stopAll(); if (o.mode === 'listen') { if (o.done) { const d = o.done; close(true); d({ acc: 1, listen: true }); } else pauseEnd(); return; }
    const x = o.rhythm ? App.addTime(r) : App.record(A, r, o); if (r.n >= 8 && !o.rhythm) { const L = S().lat; L[Input.mode] = Math.round(Math.max(-60, Math.min(260, (L[Input.mode] || 0) + r.med * .5))); Store.save(); }
    const pc = Math.round(r.acc * 100), pr = o.primary ? o.primary(r) : null, w = r.weak.slice(0, 5).map(q => q.b).sort((a, b) => a - b), good = r.acc >= .8; if (good && Input.mode !== 'mic') Synth.chime(true);
    const tip = o.rhythm ? null : Coach.after(A, r, o), g = el('gover'); g.hidden = false; g.className = 'solid'; o._tip = tip;
    const ticks = v => `<span class="ticks">${v.map(x => `<i class="${x > .85 ? '' : x > .45 ? 'm' : 'l'}"></i>`).join('')}</span>`, N = Math.min(26, r.strip.length), str = Array.from({ length: N }, (_, i) => { const q = r.strip.slice(Math.floor(i * r.strip.length / N), Math.max(Math.floor(i * r.strip.length / N) + 1, Math.floor((i + 1) * r.strip.length / N))); return q.reduce((a, b) => a + b, 0) / q.length; });
    const line = (a, b, c) => `<div class="r"><span class="soft">${a}</span>${b}<span class="num">${c}</span></div>`, meter = v => `<span class="bar"><i style="width:${v * 100}%;background:var(--${v > .85 ? 'ok' : v > .6 ? 'gold' : 'bad'})"></i></span>`, tm = Math.round(r.secs);
    g.innerHTML = `<div class="panel wide2"><div class="end"><div class="ctr">${scoreRing(r.acc, `var(--${r.acc >= .8 ? 'ok' : r.acc >= .55 ? 'gold' : 'rh'})`)}<div style="margin-top:8px;font-size:22px">${starHtml(r.stars)}</div></div><div><h1 style="font-size:28px;margin-bottom:10px">${pc >= 97 ? 'Impeccable !' : pc >= 90 ? 'Superbe !' : pc >= 80 ? 'Bien joué !' : pc >= 60 ? 'Ça prend forme' : 'On reprend calmement'}</h1><div class="recap">${line('Passage', ticks(str), '')}${line('Justesse', meter(r.right), Math.round(r.right * 100) + ' %')}${r.rhythm != null ? line('Rythme', meter(r.rhythm), Math.round(r.rhythm * 100) + ' %') : ''}<div class="row sp sm soft num" style="padding-top:6px"><span>${Math.floor(tm / 60)} min ${String(tm % 60).padStart(2, '0')}</span>${o.mode === 'back' ? `<span>${r.rewinds} retour${r.rewinds > 1 ? 's' : ''}</span>` : `<span>${r.wrongs} fausse${r.wrongs > 1 ? 's' : ''} note${r.wrongs > 1 ? 's' : ''}</span>`}<span>+${x ? x.xp : 0} points</span></div></div></div></div>
    ${tip ? `<div class="msg mt2" style="max-width:none">${nb(tip.text)}</div>` : ''}
    <div class="row wrap mt2">${pr ? `<button class="btn gr" data-g="primary">${pr.label}</button>` : ''}${tip?.go ? `<button class="btn ${pr ? 'alt' : 'gr'}" data-g="tip">${tip.label}</button>` : ''}<button class="btn ${pr || tip?.go ? 'alt' : 'gr'}" data-g="restart">Rejouer</button>${pr ? '' : '<button class="btn alt" data-g="done">Terminer</button>'}</div></div>`;
    if (pr) o._pr = pr; o._r = r;
  }
  function pauseEnd() { const g = el('gover'); g.hidden = false; g.className = ''; g.innerHTML = `<div class="panel"><h2>À toi de jouer</h2><div class="row wrap mt2"><button class="btn gr" data-g="mode" data-v="back">Jouer</button><button class="btn alt" data-g="mode" data-v="wait">Note par note</button><button class="btn alt" data-g="restart">Réécouter</button></div></div>`; }
  function close(silent) { cancelAnimationFrame(raf); if (se) se.ended = true; if (off) { off(); off = null; } Synth.stopAll(); Input.listen(false); el('game').hidden = true; if (Input.native && !silent) { Native.orient('any'); Native.keepOn(false); } }
  function quit(r) { const d = o.done; close(); d ? d(r || null) : App.render(); }
  document.getElementById('game').addEventListener('click', e => {
    const b = e.target.closest('[data-g]'); if (!b) return; const g = b.dataset.g, v = b.dataset.v;
    if (g === 'quit') quit(); else if (g === 'pause') se.paused ? resume() : pause(); else if (g === 'resume') resume(); else if (g === 'restart') start(); else if (g === 'done') quit(o._r); else if (g === 'skip') { se.skip(); st.glow = null; el('gskip').hidden = true; } else if (g === 'tip') { const t = o._tip; close(true); t.go(); }
    else if (g === 'mode') { o.mode = v; o.primary && o.lesson !== true && (o.primary = null); start(); } else if (g === 'hands') { o.hands = v; start(); } else if (g === 'speed') { o.speed = Math.max(.3, Math.min(1.5, Math.round((o.speed + +v) * 20) / 20)); se.speed = o.speed; se.factor = 1; bar(); }
    else if (g === 'metro') { S().metro = !S().metro; Store.save(); bar(); } else if (g === 'sw') { S()[v] = !S()[v]; b.setAttribute('aria-checked', S()[v]); Store.save(); applyView(); if (v === 'assist') se.assist = S().assist; bar(); st.draw(); }
    else if (g === 'view') { S().view = v; Store.save(); applyView(); st.layout(); st.draw(); pause(); } else if (g === 'range') { const f = +$('#mf').value - 1, t = +$('#mt').value; o.from = Math.min(f, t - 1); o.to = Math.max(t, f + 1); start(); }
    else if (g === 'primary') { const p = o._pr, r = o._r; close(true); p.go(r); }
  });
  return { open, quit, pause, get active() { return !el('game').hidden; }, get session() { return se; }, inputChanged() { if (el('game').hidden || !se || se.ended) return; se.src = Input.mode; se.latency = S().lat[Input.mode] || 0; if (o.mode !== 'listen') Input.listen(true); bar(); }, back() { if (!el('gover').hidden && se.paused) resume(); else if (se.ended) quit(o._r); else pause(); } };
})();
