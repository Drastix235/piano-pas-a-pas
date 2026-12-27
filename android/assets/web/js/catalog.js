'use strict';
/* Les rayons de la bibliothèque : airs du domaine public entendus au cinéma, intros célèbres, et titres connus
   mais protégés, qui ne sont pas fournis. Ceux-là se débloquent quand le joueur importe son propre fichier MIDI. */
const Catalog = (() => {
  const FILMS = {
    'Clair de lune': 'Twilight', 'Le Beau Danube bleu': '2001, l’Odyssée de l’espace', 'La Chevauchée des Walkyries': 'Apocalypse Now', 'Dans l’antre du roi de la montagne': 'The Social Network', 'Carol of the Bells': 'Maman, j’ai raté l’avion', 'Hymne à la joie': 'Piège de cristal',
    'Gymnopédie n° 1 (extrait)': 'La Famille Tenenbaum', 'Gymnopédie n° 1 (en entier)': 'La Famille Tenenbaum', 'Le Lac des cygnes': 'Black Swan', 'Une nuit sur le mont Chauve': 'Fantasia', 'Toccata en ré mineur (début)': 'Fantasia', 'Symphonie n° 5, 1er mouvement': 'Fantasia 2000', 'Prélude en mi mineur, op. 28 n° 4': 'Cinq pièces faciles',
    'O mio babbino caro': 'Chambre avec vue', 'Intermezzo de Cavalleria rusticana': 'Raging Bull', 'Guillaume Tell (galop)': 'Orange mécanique', 'Canon en ré': 'Des gens comme les autres', 'Boléro (thème)': 'Elle', 'La Traviata : Libiamo': 'Pretty Woman', 'The Liberty Bell': 'Monty Python’s Flying Circus', 'Le Cancan (Orphée aux Enfers)': 'Moulin Rouge', 'Marche du colonel Bogey': 'Le Pont de la rivière Kwaï', 'Danse hongroise n° 5': 'Le Dictateur',
    'The Entertainer': 'L’Arnaque', 'The Entertainer (en entier)': 'L’Arnaque', 'The Easy Winners': 'L’Arnaque', 'Pineapple Rag': 'L’Arnaque', 'Solace': 'L’Arnaque', 'Bethena, valse': 'L’Étrange Histoire de Benjamin Button', 'Marche turque': 'The Truman Show', 'Marche turque (en entier)': 'The Truman Show', 'Aloha Oe': 'Lilo et Stitch', 'Lettre à Élise (début)': 'Rosemary’s Baby', 'Lettre à Élise (en entier)': 'Rosemary’s Baby', 'Scarborough Fair': 'Le Lauréat',
  };
  const INTROS = new Set(['Lettre à Élise (début)', 'Lettre à Élise (en entier)', 'Toccata en ré mineur (début)', 'Symphonie n° 5, 1er mouvement', 'Sonate au clair de lune (extrait)', 'Canon en ré', 'Nocturne op. 9 n° 2 (thème)', 'Marche turque', 'The Entertainer', 'Dans l’antre du roi de la montagne', 'Au matin (Peer Gynt)', 'Le Printemps', 'Une petite musique de nuit', 'Symphonie n° 40', 'Guillaume Tell (galop)', 'Le Cancan (Orphée aux Enfers)', 'Korobeïniki', 'Prélude en do majeur', 'Sonate Pathétique, adagio', 'Sonate Pathétique, 1er mouvement', 'La Chevauchée des Walkyries', 'Fantaisie-Impromptu', 'Clair de lune', 'Gymnopédie n° 1 (extrait)', 'Hymne à la joie', 'Boléro (thème)', 'Maple Leaf Rag', 'Arabesque n° 1', 'Étude Révolutionnaire', 'Le Vol du bourdon (thème)']);
  const L = (c, x) => x.trim().split('\n').map(l => { const [t, by, k] = l.split('|').map(s => s.trim()); return { t, by, c, k: k || '' }; });
  const WISH = [...L('jeux', `
    Zelda, thème principal|The Legend of Zelda|zelda theme
    Song of Storms|The Legend of Zelda
    Zelda’s Lullaby|The Legend of Zelda
    Lost Woods|The Legend of Zelda|saria song
    Super Mario Bros., thème|Super Mario|mario theme;mario bros
    Dire, Dire Docks|Super Mario 64
    Gusty Garden Galaxy|Super Mario Galaxy
    Megalovania|Undertale
    Fallen Down|Undertale
    Hopes and Dreams|Undertale
    Rude Buster|Deltarune
    Sweden|Minecraft
    Wet Hands|Minecraft
    Pokémon, générique|Pokémon|pokemon theme
    Lavender Town|Pokémon
    To Zanarkand|Final Fantasy X
    Aerith’s Theme|Final Fantasy VII
    One-Winged Angel|Final Fantasy VII
    Dearly Beloved|Kingdom Hearts
    Halo, thème|Halo|halo theme
    Dragonborn|Skyrim
    Secunda|Skyrim
    Green Hill Zone|Sonic
    Gourmet Race|Kirby
    Stickerbush Symphony|Donkey Kong Country 2
    City of Tears|Hollow Knight
    First Steps|Celeste
    Still Alive|Portal
    Ezio’s Family|Assassin’s Creed II
    The Last of Us, thème|The Last of Us|last of us
    Stereo Madness|Geometry Dash
    Mii Channel|Nintendo Wii
    Wii Sports, thème|Wii Sports|wii sports
    Fresh|Friday Night Funkin’
    South|Friday Night Funkin’
    Dad Battle|Friday Night Funkin’`), ...L('films', `
    Comptine d’un autre été|Le Fabuleux Destin d’Amélie Poulain|amelie
    Star Wars, thème|Star Wars|star wars theme;star wars main
    La Marche impériale|Star Wars|imperial march
    He’s a Pirate|Pirates des Caraïbes|pirates caribbean;pirates caraibes
    Hedwig’s Theme|Harry Potter|harry potter
    Cornfield Chase|Interstellar|interstellar
    Time|Inception|inception
    My Heart Will Go On|Titanic|titanic
    Libérée, délivrée|La Reine des neiges|let it go
    Merry-Go-Round of Life|Le Château ambulant|howl moving castle;merry go round
    One Summer’s Day|Le Voyage de Chihiro
    City of Stars|La La Land
    Mia & Sebastian’s Theme|La La Land|mia sebastian
    Jurassic Park, thème|Jurassic Park|jurassic park
    La Panthère rose|La Panthère rose|pink panther
    Mission : Impossible|Mission : Impossible|mission impossible
    Concerning Hobbits|Le Seigneur des anneaux
    Ne m’oublie pas|Coco|remember me
    Le Bleu lumière|Vaiana|how far go
    La Liste de Schindler|La Liste de Schindler|schindler list
    Le Parrain, thème|Le Parrain|godfather
    Forrest Gump, thème|Forrest Gump|forrest gump
    Moon River|Diamants sur canapé
    Game of Thrones, générique|Game of Thrones|game thrones
    Stranger Things, générique|Stranger Things|stranger things
    A Thousand Years|Twilight
    Hakuna Matata|Le Roi lion
    Ce rêve bleu|Aladdin|whole new world
    Lux Aeterna|Requiem for a Dream|requiem dream
    Il était une fois dans l’Ouest|Ennio Morricone|once upon time west
    Somewhere in My Memory|Maman, j’ai raté l’avion|home alone
    Shallow|A Star Is Born|shallow gaga;shallow cooper`), ...L('tubes', `
    Someone Like You|Adele
    Easy on Me|Adele
    Bohemian Rhapsody|Queen
    Imagine|John Lennon
    Let It Be|The Beatles
    Hey Jude|The Beatles
    Yesterday|The Beatles
    All of Me|John Legend
    Perfect|Ed Sheeran
    Shape of You|Ed Sheeran
    Blinding Lights|The Weeknd
    Believer|Imagine Dragons
    Demons|Imagine Dragons
    Clocks|Coldplay
    Viva la Vida|Coldplay
    The Scientist|Coldplay
    Hallelujah|Leonard Cohen
    River Flows in You|Yiruma
    Nuvole Bianche|Ludovico Einaudi
    Una Mattina|Ludovico Einaudi
    Experience|Ludovico Einaudi
    Billie Jean|Michael Jackson
    Dance Monkey|Tones and I
    Flowers|Miley Cyrus
    Birds of a Feather|Billie Eilish
    Lovely|Billie Eilish et Khalid
    Bad Guy|Billie Eilish
    Die With a Smile|Lady Gaga et Bruno Mars
    APT.|Rosé et Bruno Mars
    Golden|KPop Demon Hunters
    Counting Stars|OneRepublic
    In the End|Linkin Park
    Numb|Linkin Park
    Take On Me|a-ha
    Piano Man|Billy Joel
    Your Song|Elton John
    La Vie en rose|Édith Piaf
    Non, je ne regrette rien|Édith Piaf
    Ne me quitte pas|Jacques Brel
    Papaoutai|Stromae
    Alors on danse|Stromae
    Dernière danse|Indila
    Voilà|Barbara Pravi
    Balance ton quoi|Angèle
    Someone You Loved|Lewis Capaldi
    Welcome to the Black Parade|My Chemical Romance|black parade
    All I Want for Christmas Is You|Mariah Carey|all want christmas
    Last Christmas|Wham!
    Jingle Bell Rock|Bobby Helms
    White Christmas|Irving Berlin
    Lean on Me|Bill Withers
    My Future|Billie Eilish
    Ocean Eyes|Billie Eilish
    Stay with Me|Sam Smith
    Let Her Go|Passenger
    Creep|Radiohead`)];
  const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim(), STOP = /^(le|la|les|un|une|de|du|des|d|l|s|the|a|an|of|in|on|to|et|theme|generique)$/;
  const words = s => norm(s).split(' ').filter(w => w && !STOP.test(w));
  /** Reconnaît un titre connu dans le nom d'un fichier. Un titre d'un seul mot demande aussi l'auteur, ou rien d'autre dans le nom. */
  function match(name) {
    const n = [...new Set(words(name))], has = l => l.length > 0 && l.every(w => n.includes(w)); let best = null;
    for (const w of WISH) for (const [t, alias] of [[w.t, 0], ...w.k.split(';').filter(Boolean).map(k => [k, 1])]) {
      const q = words(t), by = words(w.by).some(x => x.length > 2 && !q.includes(x) && n.includes(x)); if (!has(q) || q.length === 1 && !alias && !by && n.length > 1) continue;
      const sc = q.length * 2 + (by ? 1 : 0); if (!best || sc > best.sc) best = { w, sc };
    }
    return best && best.w;
  }
  const apply = (s, w) => { s.t = w.t; s.by = w.by; s.also = w.c; s.w8 = 1; if (w.c === 'jeux') s.game = w.by; return s; };
  const inCat = (s, c) => s.cat === c || s.also === c || (!s.user && (c === 'films' ? s.t in FILMS : c === 'intros' && INTROS.has(s.t)));
  /** Titres protégés pas encore ajoutés, dans un rayon ou pour une recherche. */
  function wishes(c, q, user) { const own = new Set(user.filter(s => s.w8).map(s => s.t + s.by)), w = norm(q).split(' ').filter(Boolean); return WISH.filter(x => !own.has(x.t + x.by) && (c === 'tous' ? w.length > 0 : x.c === c) && w.every(y => norm(x.t + ' ' + x.by + ' ' + x.k).includes(y))); }
  return { FILMS, INTROS, WISH, match, apply, inCat, wishes, norm };
})();
if (typeof module !== 'undefined') module.exports = Catalog;
