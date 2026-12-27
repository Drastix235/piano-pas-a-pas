'use strict';
/* Ce que joue la personne : micro (détecteur natif), clavier MIDI (USB) ou clavier à l'écran.
   Tous les événements ont la forme { m, vel, conf, t, src } où t est en millisecondes (performance.now). */
const Input = (() => {
  const N = window.Native || null, subs = new Set(), lv = new Set();
  let mode = 'touch', skew = 0, midiName = '', micState = 'off', mutedUntil = 0, wantMic = false, lastExp = null;
  const now = () => performance.now();
  if (N) { let b = 1e9; for (let i = 0; i < 5; i++) { const a = now(), t = N.now(), c = now(); if (c - a < b) { b = c - a; skew = (a + c) / 2 - t; } } }
  const emit = e => subs.forEach(f => f(e));
  const api = {
    get mode() { return mode; }, get midiName() { return midiName; },
    /** Appareils USB vus par le téléphone, même s'ils ne parlent pas MIDI. */
    usb() { try { return N && N.usb ? JSON.parse(N.usb()) : {}; } catch (e) { return {}; } }, rescan() { N && N.rescan && N.rescan(); },
    /** La touche sonne-t-elle, même si son attaque n'a pas été reconnue ? */
    heard(m) { return mode === 'mic' && !!(N && N.heard && N.heard(m)); }, get micState() { return micState; }, native: !!N,
    on(f) { subs.add(f); return () => subs.delete(f); },
    onLevel(f) { lv.add(f); return () => lv.delete(f); },
    setMode(m) { mode = m; if (m !== 'mic') api.listen(false); },
    /** Ouvre ou ferme le micro (seulement si c'est l'entrée choisie). */
    listen(on) { wantMic = on && mode === 'mic'; if (!N) return; if (wantMic) { N.startMic(); if (lastExp !== null) N.setExpected(lastExp); } else N.stopMic(); },
    /** Notes attendues par l'exercice ; null = écoute libre. */
    expect(list) { const s = list ? [...new Set(list)].join(',') : '*'; if (s === lastExp) return; lastExp = s; if (N) N.setExpected(s); },
    mute(ms) { mutedUntil = Math.max(mutedUntil, now() + ms); },
    touch(m, vel = .7) { emit({ m, vel, conf: 1, t: now(), src: 'touch' }); },
    touchOff(m) { emit({ m, off: true, t: now(), src: 'touch' }); },
    sensitivity(v) { N && N.setSensitivity(v); }, tuning(c) { N && N.setTuning(c); },
    native_(ev) {
      if (ev.type === 'notes') { if (now() < mutedUntil || mode !== 'mic') return; for (const [m, vel, conf, t] of ev.n) emit({ m, vel, conf, t: t + skew, src: 'mic' }); }
      else if (ev.type === 'lvl') lv.forEach(f => f(ev));
      else if (ev.type === 'midi') { if (mode === 'midi') emit({ m: ev.m, vel: ev.v / 127, conf: 1, t: ev.t + skew, src: 'midi', off: !ev.v }); }
      else if (ev.type === 'mic') { micState = ev.state; if (ev.state === 'denied') App.toast('Micro refusé : autorise-le dans les paramètres Android de l’appli.'); if (ev.state === 'error') App.toast('Le micro est occupé par une autre appli.'); lv.forEach(f => f({ state: ev.state })); }
      else if (ev.type === 'mididev') { midiName = ev.name || ''; App.onMidiDevice(midiName); }
      else if (ev.type === 'file') App.onFile(ev); else if (ev.type === 'filesend') App.endImport(ev.bad); else if (ev.type === 'back') App.back(); else if (ev.type === 'pause') App.onPause();
    },
  };
  // clavier d'ordinateur, pratique pour essayer l'appli dans un navigateur
  const KEYS = 'qzsedftgyhujkolpm', down = new Set();
  addEventListener('keydown', e => { if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.repeat || e.ctrlKey) return; const i = KEYS.indexOf(e.key.toLowerCase()); if (i >= 0 && !down.has(i)) { down.add(i); api.touch(60 + i); } });
  addEventListener('keyup', e => { const i = KEYS.indexOf(e.key.toLowerCase()); if (down.delete(i)) api.touchOff(60 + i); });
  window.onNative = ev => api.native_(ev);
  return api;
})();
