'use strict';
/* Parcours : chapitres → leçons → étapes. lvl = niveau conseillé (un joueur déjà à ce niveau peut commencer là).
   Étapes : I info, F trouver des touches, P jouer, R lire, E oreille, T rythme, S extrait de morceau. */
const LESSONS = (() => {
  const I = (h, x, o = {}) => ({ k: 'info', h, x, ...o }), P = (h, abc, o = {}) => ({ k: 'play', h, abc, ...o }), F = (h, seq) => ({ k: 'find', h, seq }), R = (h, pool, n = 8) => ({ k: 'read', h, pool, n }),
    T = (h, abc, o = {}) => ({ k: 'rhythm', h, abc, mode: 'flow', ...o }), E = (h, type, n = 6) => ({ k: 'ear', h, type, n }), S = (id, kind, o = {}) => ({ k: 'song', id, kind, ...o });
  return [
    { id: 'c1', t: 'Premiers pas', x: 'Le clavier, la position de la main, les cinq premières notes', lvl: 0, l: [
      { t: 'Se repérer sur le clavier', s: [
        I('Les touches noires sont tes repères', 'Elles vont par groupes de deux, puis de trois. Le <b>Do</b> est la touche blanche juste à gauche d’un groupe de deux noires.', { keys: [48, 60, 72] }),
        F('Trouve tous les Do', [60, 72, 48]),
        I('Do, Ré, Mi', 'En partant du Do vers la droite : <b>Do, Ré, Mi</b>. Ce sont les trois blanches autour des deux noires.', { keys: [60, 62, 64] }),
        F('À toi : Do, Ré, Mi', [60, 62, 64, 62, 64, 60]) ] },
      { t: 'Bien poser sa main', s: [
        I('Dos droit, main ronde', 'Assieds-toi à la moitié du banc, les coudes à hauteur du clavier. Arrondis la main comme si tu tenais une balle, et joue avec le bout des doigts.'),
        I('Les doigts ont un numéro', 'Pouce = 1, index = 2, majeur = 3, annulaire = 4, auriculaire = 5. C’est pareil pour les deux mains. Pose ton pouce droit sur le Do du milieu : chaque doigt a sa touche.', { keys: [60, 62, 64, 65, 67] }),
        P('Un doigt par touche', 'CDEFG2|GFEDC2|', { m: '6/4' }), P('On change l’ordre', 'CEDFE2|GEFDC2|', { m: '6/4' }) ] },
      { t: 'Do, Ré, Mi sur la portée', s: [
        I('La portée', 'Plus une note est haute sur la portée, plus elle est à droite sur le clavier. Le Do du milieu a sa petite ligne à lui, sous la portée.', { staff: 'CDE', }),
        R('Lis et joue', [60, 62, 64], 8), P('Do, Ré, Mi en musique', 'CDED|C2E2|EDCD|C4|'), S('jacques', 'mel', { from: 0, to: 2 }) ] },
      { t: 'Fa et Sol', s: [
        I('Deux notes de plus', '<b>Fa</b> sous l’annulaire, <b>Sol</b> sous l’auriculaire. Tu as maintenant cinq notes sous la main.', { staff: 'CDEFG', keys: [65, 67] }),
        R('Lis et joue', [60, 62, 64, 65, 67], 10), P('Aller-retour', 'CDEF|G2G2|GFED|C4|'), P('Petits sauts', 'CECE|FGF2|EGEC|D2C2|') ] },
      { t: 'Premier morceau', s: [ S('ode', 'mel', { from: 0, to: 4 }), S('ode', 'mel', { from: 0, to: 8, mode: 'flow', speed: .7 }) ] } ] },
    { id: 'c2', t: 'Le rythme', x: 'Noires, blanches, rondes, croches et silences', lvl: 7, l: [
      { t: 'La pulsation', s: [
        I('Noire, blanche, ronde', 'La <b>noire</b> dure un temps, la <b>blanche</b> deux, la <b>ronde</b> quatre. Une mesure à 4/4 contient quatre temps.', { staff: 'G|G2|G4', lay: 'G2 A2|G4' }),
        T('Joue n’importe quelle touche, en rythme', 'GGGG|G2G2|GGG2|G4|'), T('On mélange', 'G2GG|GGG2|GG2G|G4|') ] },
      { t: 'Les croches', s: [
        I('Deux notes par temps', 'Deux <b>croches</b> remplissent un temps. Compte « 1 et 2 et 3 et 4 et ».', { staff: 'G/G/G/G/GG' }),
        T('Un et deux et', 'GGG/G/G|G/G/GG2|GG/G/GG|G4|'), P('Croches et cinq notes', 'C/D/E/F/G2|G/F/E/D/C2|CEG/F/E/D/|C4|'), S('clairlune', 'mel', { from: 0, to: 4, mode: 'flow', speed: .75 }) ] },
      { t: 'Les silences', s: [
        I('Se taire en rythme', 'Le <b>soupir</b> dure un temps, la <b>demi-pause</b> deux. On compte, mais on ne joue pas.', { staff: 'GzGz' }),
        T('Joue et tais-toi', 'GzGz|GGz2|zGzG|G4|'), P('Avec des notes', 'CzEz|GzE2|FzDz|C4|') ] },
      { t: 'La noire pointée', s: [
        I('Le point ajoute la moitié', 'Une <b>noire pointée</b> dure un temps et demi. Elle est souvent suivie d’une croche : « long… court ».', { staff: 'G3/2G/G2' }),
        T('Long, court', 'G3/2G/G2|G3/2G/GG|GGG3/2G/|G4|'), S('ode', 'mel', { from: 0, to: 4, mode: 'flow', speed: .85 }), S('jingle', 'mel', { from: 0, to: 8 }) ] },
      { t: 'Mesure à trois temps', s: [
        I('La valse', 'En 3/4, on compte « <b>1</b>, 2, 3 » en appuyant le premier temps.', { staff: 'C E G', lay: 'CEG', m: '3/4' }),
        T('Un, deux, trois', 'GGG|G2G|GGG|G3|', { m: '3/4' }), S('birthday', 'mel'), S('village', 'mel', { from: 0, to: 8 }) ] } ] },
    { id: 'c3', t: 'La main gauche', x: 'La clé de fa, les basses, les deux mains en alternance', lvl: 12, l: [
      { t: 'La clé de fa', s: [
        I('Le grave a sa portée', 'La main gauche se lit en <b>clé de fa</b>. Les deux points entourent la ligne du Fa. Petit doigt sur le Do grave, pouce sur le Sol.', { lh: 'C,D,E,F,G,', keys: [48, 50, 52, 53, 55] }),
        P('Cinq notes à gauche', '', { lh: 'C,D,E,F,|G,2G,2|G,F,E,D,|C,4|' }), R('Lis en clé de fa', [48, 50, 52, 53, 55], 10) ] },
      { t: 'Question, réponse', s: [
        P('Une main puis l’autre', 'CDE2|z4|EDC2|z4|', { lh: 'z4|C,D,E,2|z4|E,D,C,2|' }), P('Dialogue', 'EGE2|z4|FED2|z4|C4|', { lh: 'z4|C,E,C,2|z4|G,F,D,2|C,4|' }) ] },
      { t: 'Les deux mains ensemble', s: [
        I('Lentement !', 'Une main tient une note longue pendant que l’autre chante. Joue d’abord chaque main seule si tu bloques.'),
        P('Note tenue', 'CDEC|DEFD|EFGE|D2C2|', { lh: 'C,4|G,4|C,4|G,2C,2|' }), S('clairlune', 'bas', { from: 0, to: 4 }), S('twinkle', 'bas', { from: 0, to: 4 }) ] },
      { t: 'Un morceau entier à deux mains', s: [ S('twinkle', 'bas'), S('jacques', 'bas', { mode: 'flow', speed: .7 }) ] } ] },
    { id: 'c4', t: 'Se déplacer', x: 'Le passage du pouce, la gamme de do, toute la clé de sol', lvl: 18, l: [
      { t: 'La, Si, Do', s: [ I('Toute l’octave', 'Au-dessus du Sol viennent <b>La</b>, <b>Si</b>, puis un nouveau <b>Do</b>.', { staff: 'GABc', keys: [69, 71, 72] }), R('Lis du Do au Do', [60, 62, 64, 65, 67, 69, 71, 72], 12) ] },
      { t: 'Le passage du pouce', s: [
        I('Le pouce glisse dessous', 'Pour jouer plus de cinq notes : 1, 2, 3, puis le pouce passe <b>sous</b> la main et repart. C’est le secret des gammes.', { keys: [60, 62, 64, 65] }),
        P('Le passage seul', 'CDEF|EDEF|EDC2|'), { k: 'scale', h: 'Gamme de do, main droite', key: 'C', hand: 'R' }, { k: 'scale', h: 'Gamme de do, main gauche', key: 'C', hand: 'L' } ] },
      { t: 'Grands airs', s: [ S('nouveaumonde', 'mel', { from: 0, to: 8 }), S('brahms', 'mel') ] },
      { t: 'Mission Tetris', s: [ I('Un air de 1861', 'La musique de Tetris est une vieille chanson russe, <b>Korobeïniki</b>. Commence par l’apprendre lentement, phrase par phrase.'), S('korobeiniki', 'mel', { from: 0, to: 4 }), S('korobeiniki', 'mel', { from: 4, to: 8 }), S('korobeiniki', 'mel', { from: 0, to: 8, mode: 'flow', speed: .6 }) ] } ] },
    { id: 'c5', t: 'Les accords', x: 'Trois notes ensemble, et l’art d’accompagner', lvl: 24, l: [
      { t: 'L’accord parfait', s: [
        I('Une note sur deux', 'Do, Mi, Sol joués ensemble : c’est l’accord de <b>Do majeur</b>. Doigts 1, 3 et 5.', { staff: '[CEG]4', keys: [60, 64, 67] }),
        P('Do, Fa, Sol', '[CEG]4|[FAc]4|[GBd]4|[CEG]4|', { bpm: 60 }), E('Majeur ou mineur ?', 'chord', 6) ] },
      { t: 'Majeur et mineur', s: [ I('Lumière et ombre', 'En baissant la note du milieu d’un demi-ton, l’accord devient <b>mineur</b> : Do, Mi♭, Sol.', { staff: '[C_EG]4', keys: [60, 63, 67] }), P('Comparer', '[CEG]4|[C_EG]4|[DFA]4|[D^FA]4|[EGB]4|[A,CE]4|', { bpm: 60 }), E('À l’oreille', 'chord', 8) ] },
      { t: 'Quatre accords magiques', s: [ I('Des centaines de chansons', 'Do, Sol, La mineur, Fa : cette suite accompagne une foule de chansons. Les <b>renversements</b> évitent de sauter partout.', { lh: '[C,E,G,]' }), P('Main gauche, sans sauter', '', { lh: '[C,E,G,]4|[B,,D,G,]4|[C,E,A,]4|[C,F,A,]4|[C,E,G,]4|', bpm: 60 }), S('generique', 'acc', { from: 0, to: 8 }) ] },
      { t: 'Accompagner une mélodie', s: [ S('auldlang', 'acc', { from: 0, to: 9 }), S('doucenuit', 'acc', { mode: 'flow', speed: .65 }) ] } ] },
    { id: 'c6', t: 'Dièses, bémols et tonalités', x: 'Les touches noires, les armures, les gammes', lvl: 31, l: [
      { t: 'Les touches noires', s: [ I('Monter ou descendre d’un demi-ton', 'Le <b>dièse</b> ♯ joue la touche juste à droite, le <b>bémol</b> ♭ juste à gauche. Une même noire a donc deux noms.', { staff: '^FG_BA', keys: [66, 70] }), F('Trouve-les', [66, 61, 70, 63, 68]), P('Avec des dièses', 'D^FA^F|G^F=F2|D^FAd|A4|') ] },
      { t: 'Sol majeur', s: [ I('L’armure', 'Un dièse au début de la portée : <b>tous</b> les Fa sont dièses. C’est Sol majeur.', { staff: 'GABcdef', key: 'G' }), { k: 'scale', h: 'Gamme de sol', key: 'G', hand: 'R' }, S('menuet', 'mel', { from: 0, to: 8 }) ] },
      { t: 'Fa majeur et ré mineur', s: [ { k: 'scale', h: 'Gamme de fa', key: 'F', hand: 'R' }, { k: 'scale', h: 'Gamme de ré mineur', key: 'Dm', hand: 'R' }, S('boss', 'mel', { from: 8, to: 16 }) ] },
      { t: 'Le Roi de la montagne', s: [ S('halldumontagne', 'mel', { from: 0, to: 8 }), S('halldumontagne', 'bas', { mode: 'flow', speed: .6 }) ] } ] },
    { id: 'c7', t: 'La main gauche s’anime', x: 'Basse d’Alberti, valse, arpèges', lvl: 38, l: [
      { t: 'La basse d’Alberti', s: [ I('Grave, aigu, milieu, aigu', 'Mozart l’adorait : on égrène l’accord au lieu de le plaquer. Garde le poignet souple.', { lh: 'C,G,E,G,' }), P('Le motif', '', { lh: 'C,G,E,G,C,G,E,G,|B,,G,D,G,B,,G,D,G,|C,G,E,G,C,G,E,G,|C,8|', L: 1 / 8, bpm: 66 }), S('twinkle', 'pat', { from: 0, to: 4 }) ] },
      { t: 'Oum-pah-pah', s: [ P('La valse à gauche', '', { lh: 'C,[E,G,][E,G,]|G,,[F,G,][F,G,]|C,[E,G,][E,G,]|C,3|', m: '3/4', bpm: 92 }), S('birthday', 'pat'), S('danube', 'pat', { from: 0, to: 9 }) ] },
      { t: 'Les arpèges', s: [ P('Dérouler l’accord', '', { lh: 'C,G,CECG,C,2|A,,E,A,CA,E,A,,2|F,,C,F,A,F,C,F,,2|G,,D,G,B,G,D,G,,2|', L: 1 / 8, bpm: 60 }), S('greensleeves', 'pat', { from: 0, to: 9 }), S('lucioles', 'pat', { from: 0, to: 8 }) ] },
      { t: 'Ragtime', s: [ I('La syncope', 'La main gauche marche au pas, la droite joue <b>entre</b> les temps. Commence très lentement.'), S('entertainer', 'mel'), S('entertainer', 'acc', { from: 0, to: 9 }) ] } ] },
    { id: 'c8', t: 'Les grandes œuvres', x: 'Les vraies partitions, passage par passage', lvl: 46, l: [
      { t: 'Le Menuet en sol', s: [ S('menuet', 'orig', { from: 0, to: 8 }), S('menuet', 'orig', { from: 8, to: 16 }), S('menuet', 'orig', { from: 0, to: 16, mode: 'flow', speed: .7 }) ] },
      { t: 'La Gymnopédie', s: [ I('Le temps suspendu', 'Basse, puis accord : la gauche fait un grand saut à chaque mesure. Laisse-toi le temps d’arriver, joue tout doux.'), S('gymnopedie', 'orig', { from: 0, to: 12, hands: 'L' }), S('gymnopedie', 'orig', { from: 4, to: 16 }) ] },
      { t: 'La Lettre à Élise', s: [ S('elise', 'orig', { from: 0, to: 9, hands: 'R' }), S('elise', 'orig', { from: 0, to: 9 }), S('elise', 'orig', { from: 17, to: 30 }) ] },
      { t: 'Le Clair de lune', s: [ I('Quatre dièses', 'Do♯ mineur. Le pouce, l’index et le petit doigt font tourner les triolets sans jamais s’arrêter ; la mélodie se pose au-dessus.'), S('moonlight', 'orig', { from: 0, to: 4 }), S('moonlight', 'orig', { from: 4, to: 10 }) ] } ] },
    { id: 'c9', t: 'Virtuose', x: 'Vitesse, endurance et panache', lvl: 55, l: [
      { t: 'Prélude en do majeur', s: [ S('prelude', 'orig', { from: 0, to: 11 }), S('prelude', 'orig', { from: 11, to: 24 }), S('prelude', 'orig', { mode: 'flow', speed: .7 }) ] },
      { t: 'Marche turque', s: [ S('turque', 'orig', { from: 0, to: 9 }), S('turque', 'orig', { from: 9, to: 25 }), S('turque', 'orig', { mode: 'flow', speed: .65 }) ] },
      { t: 'Canon en ré', s: [ S('canon', 'pat', { from: 0, to: 16 }), S('canon', 'pat', { from: 16, to: 33 }) ] },
      { t: 'Le boss final', s: [ S('boss', 'pat', { from: 0, to: 8 }), S('boss', 'pat', { mode: 'flow', speed: .6 }), S('boss', 'pat', { mode: 'flow', speed: .9 }) ] } ] },
  ];
})();
if (typeof module !== 'undefined') module.exports = LESSONS;
