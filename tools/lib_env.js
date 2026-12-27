'use strict';
/* Charge les scripts de l'appli dans Node, comme le ferait la page. */
const fs = require('fs'), W = __dirname + '/../android/assets/web/js/';
module.exports = (...extra) => { const f = ['music', 'songs', 'catalog', 'arrange', 'weights', 'brain', 'skill', 'midi', 'session', 'lessons', 'drills', ...extra, 'lib']; Object.assign(global, new Function(f.map(x => fs.readFileSync(W + x + '.js', 'utf8').replace(/^'use strict';/, '').replace(/^if ?\(typeof module.*$/m, '')).join('\n') + ';return{Catalog,Brain,Music,Arrange,SONGS,Skill,Midi,Session,LESSONS,Drills}')()); return global; };
