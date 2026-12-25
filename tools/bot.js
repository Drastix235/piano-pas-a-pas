// Robot de test à coller dans la console : joue les notes attendues, répond aux quiz, passe les leçons.
window.bot = { log: [], on: true, seen: null, t: setInterval(() => {
  if (!bot.on) return; const S = Game.session, sel = q => document.querySelector(q);
  if (Game.active) { if (!sel('#gover').hidden) { bot.log.push(sel('#gover .big')?.innerText + ' ' + sel('#gbar .ttl').innerText); const b = sel('#gover [data-g=primary]') || (bot.stop ? null : sel('#gover [data-g=done]')); if (b) b.click(); return; }
    for (const n of S.expected()) if (S.mode === 'wait' ? n.t <= S.pos + .02 : n.t <= S.pos + .03) { Input.touch(n.m); Input.touchOff(n.m); } return; }
  if (Quiz.active) { const h = sel('#quiz .heard'), nx = sel('#quiz [data-q=next]'); if (nx) return nx.click(); const Q = sel('#quiz .body').innerText; if (h && bot.seen !== Q) { bot.seen = Q; for (let m = 60; m < 72; m++) if (Music.name(m, Music.isBlack(m) ? 'G' : 'C') === h.innerText) Input.touch(m); } else if (!h) { const b = [...document.querySelectorAll('#quiz [data-q=name],#quiz [data-q=pick]')].filter(b => !b.className); if (b.length && !sel('#quiz .ans .ok')) b[Math.floor(Math.random() * b.length)].click(); } }
}, 25) };
