'use strict';
/* Titres français et réglages des partitions Mutopia. Chaque ligne : début du nom de fichier (sans le compositeur) | titre | options
   options : g=jeu où l'air est connu, b=noires par minute, c=catégorie, s=surnom cherchable, x = écarté */
const COMP = { AdamA: 'Adolphe Adam', AlbenizIMF: 'Isaac Albéniz', AndreJ: 'Johann André', AscherJ: 'Joseph Ascher', Anonymous: 'Anonyme', BachCPE: 'Carl Philipp Emanuel Bach', BachJS: 'Jean-Sébastien Bach', BeethovenLv: 'Ludwig van Beethoven', BendaJA: 'Georg Benda', BlumenthalJ: 'Jacques Blumenthal', BrahmsJ: 'Johannes Brahms', BrownCJ: 'C. J. Brown', BurgmullerJFF: 'Friedrich Burgmüller', ChopinFF: 'Frédéric Chopin', ClementiM: 'Muzio Clementi', CzernyC: 'Carl Czerny', DebussyC: 'Claude Debussy', GottschalkLM: 'Louis Moreau Gottschalk', GriegE: 'Edvard Grieg', HandelGF: 'Georg Friedrich Haendel', HaydnFJ: 'Joseph Haydn', HunterC: 'Charles Hunter', JoplinS: 'Scott Joplin', Kruetzer: 'Rodolphe Kreutzer', KuhlauF: 'Friedrich Kuhlau', LisztF: 'Franz Liszt', 'Mendelssohn-BartholdyF': 'Felix Mendelssohn', MinkusLA: 'Léon Minkus', MozartWA: 'Wolfgang Amadeus Mozart', MuellerAE: 'August Eberhard Müller', MussorgskyM: 'Modeste Moussorgski', PeaseAH: 'Alfred Pease', PejacsevichD: 'Dora Pejačević', PleyelIJ: 'Ignace Pleyel', RameauJP: 'Jean-Philippe Rameau', 'Rimsky-KorsakovN': 'Nikolaï Rimski-Korsakov', SardainL: 'L. Sardain', SatieE: 'Erik Satie', ScarlattiD: 'Domenico Scarlatti', SchubertF: 'Franz Schubert', SchumannR: 'Robert Schumann', ScriabinA: 'Alexandre Scriabine', SousaJP: 'John Philip Sousa', Spagnoletti: 'Paolo Spagnoletti', StanchinskyAV: 'Alexeï Stantchinski', StraussJJ: 'Johann Strauss II', TchaikovskyPI: 'Piotr Ilitch Tchaïkovski', Traditional: 'Danse traditionnelle suédoise', TurpinT: 'Tom Turpin', VerdiG: 'Giuseppe Verdi', WanhalJ: 'Johann Baptist Vanhal', Yaniewicz: 'Felix Yaniewicz' };
const T = `
AdamA|giselle|Giselle, pas de deux|
AlbenizIMF|O71|Rumores de la caleta|b=132
AndreJ|O34|Sonatine en do|
Anonymous|lanative|La Native|
Anonymous|lesgraces|Les Grâces|
AscherJ|biga|Alice, Where Art Thou?|b=100
BachCPE|cpe|Rondo en mi bémol|
BachJS|BWV1079__ricercare6|x|
BachJS|BWV1079|L’Offrande musicale, ricercare à 3|
BachJS|BWV515|Aria « So oft ich meine Tobackspfeife »|b=80
BachJS|BWV827__BWV-827@@06|Partita n° 3, fantaisie|b=84
BachJS|BWV827__BWV-827@@00|Partita n° 3, allemande|b=66
BachJS|BWV827__BWV-827@@01|Partita n° 3, courante|b=100
BachJS|BWV827__BWV-827@@02|Partita n° 3, sarabande|b=72
BachJS|BWV827__BWV-827@@03|Partita n° 3, burlesque|b=108
BachJS|BWV827__BWV-827@@04|Partita n° 3, scherzo|b=96
BachJS|BWV827__BWV-827@@05|Partita n° 3, gigue|b=100
BachJS|BWV830__BWV-830@@06|Partita n° 6, toccata|b=80
BachJS|BWV830__BWV-830@@00|Partita n° 6, allemande|b=56
BachJS|BWV830__BWV-830@@01|Partita n° 6, courante|b=88
BachJS|BWV830__BWV-830@@02|Partita n° 6, air|b=96
BachJS|BWV830__BWV-830@@03|Partita n° 6, sarabande|b=46
BachJS|BWV830__BWV-830@@04|Partita n° 6, gavotte|b=96
BachJS|BWV830__BWV-830@@05|Partita n° 6, gigue|b=100
BachJS|BWV825__1-Partita@@00|Partita n° 1, prélude|
BachJS|BWV825__1-Partita@@01|Partita n° 1, allemande|b=92
BachJS|BWV825__1-Partita@@02|Partita n° 1, courante|
BachJS|BWV825__1-Partita@@03|Partita n° 1, sarabande|
BachJS|BWV825__1-Partita@@04|Partita n° 1, menuets|
BachJS|BWV825__1-Partita@@05|Partita n° 1, gigue|
BachJS|BWV826__2-Partita@@00|Partita n° 2, sinfonia|
BachJS|BWV826__2-Partita@@01|Partita n° 2, allemande|
BachJS|BWV829__5-Partita@@00|Partita n° 5, préambule|
BachJS|BWV829__5-Partita@@01|Partita n° 5, allemande|b=60
BachJS|BWV829__5-Partita@@02|Partita n° 5, courante|b=120
BachJS|BWV829__5-Partita@@03|Partita n° 5, sarabande|
BachJS|BWV829__5-Partita@@04|Partita n° 5, menuet|
BachJS|BWV829__5-Partita@@05|Partita n° 5, passepied|
BachJS|BWV829__5-Partita@@06|Partita n° 5, gigue|b=120
BachJS|BWV846__wtk1-prelude1|x|
BachJS|BWV895__bwv895@@01|Petit prélude en la mineur|
BachJS|BWV895__bwv895@@00|Petite fugue en la mineur|
BachJS|BWV903__bwv903fan|Fantaisie chromatique|b=72
BachJS|BWV903__bwv903fug|Fugue chromatique|
BachJS|BWV910|Toccata en fa dièse mineur|b=76
BachJS|BWV926|Petit prélude en ré mineur|
BachJS|BWV928__prelude|x|
BachJS|BWV928|Petit prélude en fa|
BachJS|BWV952|Fugue en do|b=84
BachJS|BWV994|Applicatio|
BachJS|BWVAnh113|Menuet en fa|
BachJS|BWVAnh114|x|
BachJS|BWVAnh115|Menuet en sol mineur|s=Petzold
BachJS|BWVAnh116|Menuet en sol (n° 116)|
BachJS|BWVAnh117b|Polonaise en fa (variante)|b=88
BachJS|BWV117a|Polonaise en fa|b=88
BachJS|BWVAnh118|Menuet en si bémol|b=116
BachJS|BWVAnh119|Polonaise en sol mineur|b=88
BachJS|BWVAnh120|Menuet en la mineur|
BachJS|BWVAnh121|Menuet en do mineur|
BachJS|BWVAnh126|Musette en ré|
BachJS|BWVAnh127|Marche en mi bémol|
BachJS|BWVAnh128|Polonaise en ré mineur|
BeethovenLv|O13__pathetique-1|Sonate Pathétique, 1er mouvement|b=132
BeethovenLv|O13__pathetique-2|Sonate Pathétique, adagio|b=54
BeethovenLv|O13__pathetique-3|Sonate Pathétique, rondo|g=Pump It Up (Beethoven Virus)
BeethovenLv|O57__LVB_Sonate_57_2|Sonate Appassionata, andante|b=60
BeethovenLv|O57__LVB_Sonate_57_3|Sonate Appassionata, finale|
BeethovenLv|O67|Symphonie n° 5, 1er mouvement|
BeethovenLv|O76|Six variations sur un thème turc|
BeethovenLv|O129|La Colère pour un sou perdu|s=rondo a capriccio
BeethovenLv|O31__LVB_Sonate_31no2_1|Sonate La Tempête, 1er mouvement|
BeethovenLv|O31__LVB_Sonate_31no2_2|Sonate La Tempête, adagio|
BeethovenLv|WoO55|Prélude en fa mineur|
BeethovenLv|WoO59|Lettre à Élise (en entier)|s=fur elise
BeethovenLv|WoO78|Variations sur God Save the King|
BeethovenLv|WoO82|Menuet en mi bémol|
BendaJA|Benda|Sonate en sol, finale|b=112
BlumenthalJ|mdeux|Les Deux Anges|b=84
BrahmsJ|O118|Intermezzo op. 118 n° 2|
BrahmsJ|O39__waltz-op39-10|Valse op. 39 n° 10|
BrahmsJ|O39|Valse op. 39 n° 15|
BrownCJ|tocc|Toccatina|
BurgmullerJFF|ploermel|Le Pardon de Ploërmel, valse|b=132
ChopinFF|B130|Nouvelle étude en fa mineur|
ChopinFF|O10__10-02|Étude op. 10 n° 2|
ChopinFF|O10__chopin-op-10-09|Étude op. 10 n° 9|
ChopinFF|O10__chp-10-01|Étude op. 10 n° 1, Cascade|
ChopinFF|O10__chp-10-05|Étude op. 10 n° 5, touches noires|
ChopinFF|O10__op-10-12|Étude Révolutionnaire|g=Eternal Sonata
ChopinFF|O25__chopin-op-25-01|Étude op. 25 n° 1, Harpe éolienne|
ChopinFF|O25|Étude op. 25 n° 2, Abeilles|
ChopinFF|O28__Chop-28-15|Prélude La Goutte d’eau|g=Eternal Sonata
ChopinFF|O28__Chop-28-20|Prélude op. 28 n° 20|
ChopinFF|O28__Chop-28-4a|x|
ChopinFF|O28__Chop-28-4|Prélude en mi mineur, op. 28 n° 4|
ChopinFF|O28__chp|x|
ChopinFF|O28__Chop-28-6|Prélude op. 28 n° 6|
ChopinFF|O28__Chop-28-7|Prélude op. 28 n° 7|
ChopinFF|O33|Mazurka op. 33 n° 1|b=108
ChopinFF|O35|Sonate funèbre, finale|
ChopinFF|O45|Prélude op. 45|b=84
ChopinFF|O52|Ballade n° 4|b=112
ChopinFF|O6__|Mazurka op. 6 n° 1|b=126
ChopinFF|O64|Valse Minute|s=petit chien
ChopinFF|O66|Fantaisie-Impromptu|g=Eternal Sonata
ChopinFF|O69|Valse en si mineur|
ClementiM|O36__sonatina-1@@02|Sonatine op. 36 n° 1, allegro|
ClementiM|O36__sonatina-1@@00|Sonatine op. 36 n° 1, andante|
ClementiM|O36__sonatina-1@@01|Sonatine op. 36 n° 1, vivace|
DebussyC|L66|Arabesque n° 1|
DebussyC|L75|Clair de lune|b=66;g=The Evil Within
FrobergerJJ||x|
GottschalkLM||Le Cygne mourant|b=88
GriegE|O46|La Mort d’Åse (Peer Gynt)|
GriegE|O54|Marche des trolls|
GriegE|O65|Jour de noces à Troldhaugen|b=120
GriegE|O73|Chant du montagnard|
HandelGF|BWV351|La Réjouissance (Feux d’artifice royaux)|
HandelGF|HWV585|Sonatine en si bémol|
HandelGF|Aylesford__01|Ouverture (Aylesford)|
HandelGF|Aylesford__02|Entrée (Aylesford)|
HandelGF|Aylesford__03|Gavotte (Aylesford)|
HandelGF|Aylesford__04|Toccata (Aylesford)|
HandelGF|Aylesford__05|Fugue (Aylesford)|
HandelGF|Aylesford__06|Impertinence|
HandelGF|Aylesford__07|Concerto (Aylesford)|
HandelGF|Aylesford__08|Prélude (Aylesford)|
HandelGF|Aylesford__09|Menuet n° 1 (Aylesford)|b=116
HandelGF|Aylesford__10|Menuet n° 2 (Aylesford)|
HandelGF|Aylesford__11|Allegro (Aylesford)|
HandelGF|Aylesford__12|Menuet n° 3 (Aylesford)|
HandelGF|Aylesford__13|Air (Aylesford)|
HandelGF|Aylesford__14|Menuet n° 4 (Aylesford)|
HandelGF|Aylesford__15|Menuet n° 5 (Aylesford)|b=116
HandelGF|Aylesford__16|Air et variations (Aylesford)|
HandelGF|Aylesford__17|Allemande (Aylesford)|
HandelGF|Aylesford__18|Passepied (Aylesford)|
HandelGF|Aylesford__19|Menuet n° 6 (Aylesford)|
HandelGF|Aylesford__20|Sonatine (Aylesford)|
HaydnFJ|HOB-XVI-27__hob-xvi-27-i-|Sonate Hob. XVI:27, allegro|
HaydnFJ|HOB-XVI-27__hob-xvi-27-iii|Sonate Hob. XVI:27, presto|
HaydnFJ|HOB-XVI-27__hob-xvi-27-ii|Sonate Hob. XVI:27, menuet|
HaydnFJ|HOB-XVI-28__hob-xvi-28-i-|Sonate Hob. XVI:28, allegro|
HaydnFJ|HOB-XVI-28__hob-xvi-28-iii|Sonate Hob. XVI:28, presto|
HaydnFJ|HOB-XVI-28__hob-xvi-28-ii|Sonate Hob. XVI:28, menuet|b=112
HunterC||Possum and Taters|
IlievGK||x|
JoplinS|EliteS|Elite Syncopations|b=88
JoplinS|Pine|Pineapple Rag|
JoplinS|Something|Something Doing|b=84
JoplinS|TheStr|The Strenuous Life|b=88
JoplinS|Wall|Wall Street Rag|b=84
JoplinS|a-breeze|A Breeze from Alabama|
JoplinS|bethena|Bethena, valse|
JoplinS|entertainer|The Entertainer (en entier)|s=l'arnaque
JoplinS|eugenia|Eugenia|
JoplinS|magnetic|Magnetic Rag|b=84
JoplinS|maple|Maple Leaf Rag|
JoplinS|original|Original Rags|b=88
JoplinS|peach|Peacherine Rag|
JoplinS|search|Search-Light Rag|
JoplinS|solace|Solace|
JoplinS|sugar|Sugar Cane|
JoplinS|sun|Sunflower Slow Drag|
JoplinS|winners|The Easy Winners|b=84
Kruetzer||Lodoïska|b=100
KuhlauF|O20__sonatine-1-allegro|Sonatine op. 20 n° 1, allegro|
KuhlauF|O20__sonatine-1-andante|Sonatine op. 20 n° 1, andante|
KuhlauF|O20__sonatine-1-rondo|Sonatine op. 20 n° 1, rondo|
LisztF|S.172__liszt-consolation-no1|Consolation n° 1|b=72
LisztF|S.172__liszt-consolation-no3|Consolation n° 3|b=66
LisztF|S.172__liszt-consolation-no4|Consolation n° 4|b=56
LisztF|ballade|Ballade n° 2|b=96
Mendelssohn-BartholdyF|O102|Romance sans paroles, Tarentelle|
Mendelssohn-BartholdyF|O16|Scherzo en mi mineur|b=126
Mendelssohn-BartholdyF|O19__5|Romance sans paroles, Inquiétude|b=108
Mendelssohn-BartholdyF|O19|Gondole vénitienne n° 1|b=60
Mendelssohn-BartholdyF|O30|Gondole vénitienne n° 2|b=60
Mendelssohn-BartholdyF|O53|Romance sans paroles, Chant populaire|
Mendelssohn-BartholdyF|O85|Romance sans paroles op. 85 n° 1|b=76
MinkusLA||La Bayadère, acte II|
MozartWA|KV2__|Menuet en fa KV 2|b=108
MozartWA|KV309|Sonate en do KV 309, allegro|
MozartWA|KV331__KV331_1_1|Sonate KV 331, thème|
MozartWA|KV331__KV331_1_2|Sonate KV 331, variation 1|
MozartWA|KV331__KV331_1_3|Sonate KV 331, variation 2|
MozartWA|KV331__KV331_1_4|Sonate KV 331, variation 3|
MozartWA|KV331__KV331_1_5|Sonate KV 331, variation 4|
MozartWA|KV331__KV331_1_6|Sonate KV 331, variation 5|b=40
MozartWA|KV331__KV331_1_7|Sonate KV 331, variation 6|
MozartWA|KV331__KV331_2|Sonate KV 331, menuet|
MozartWA|KV331__KV331_3|Marche turque (en entier)|b=126;g=Pump It Up
MozartWA|KV397|Fantaisie en ré mineur|b=60
MozartWA|KV453a|Petite marche funèbre|
MozartWA|KV457__sonata1|Sonate en do mineur, allegro|
MozartWA|KV457__sonata2|Sonate en do mineur, adagio|
MozartWA|KV457__sonata3|Sonate en do mineur, finale|
MozartWA|KV574|Gigue en sol|
MuellerAE||Sicilienne|
MussorgskyM|nobm|Une nuit sur le mont Chauve|g=Earthworm Jim
MussorgskyM|pictures-at-an-exhibition@@00|Tableaux : La Cabane de Baba Yaga|
MussorgskyM|pictures-at-an-exhibition@@01|Tableaux : Ballet des poussins|
MussorgskyM|pictures-at-an-exhibition@@02|Tableaux : Bydło|
MussorgskyM|pictures-at-an-exhibition@@03|Tableaux : Catacombes|
MussorgskyM|pictures-at-an-exhibition@@04|Tableaux : Gnomus|
MussorgskyM|pictures-at-an-exhibition@@05|Tableaux : La Grande Porte de Kiev|
MussorgskyM|pictures-at-an-exhibition@@06|Tableaux : Le Vieux Château|
MussorgskyM|pictures-at-an-exhibition@@07|Tableaux : Le Marché de Limoges|
MussorgskyM|pictures-at-an-exhibition@@24|Tableaux d’une exposition : Promenade|
MussorgskyM|pictures-at-an-exhibition@@30|Tableaux : Tuileries|
MussorgskyM|pictures-at-an-exhibition@@31|Tableaux : Goldenberg et Schmuyle|
MussorgskyM|pictures|x|
PeaseAH||Amaryllis|
PejacsevichD||Barcarolle|
PleyelIJ||Rondo|
RameauJP|plaintes|Les Tendres Plaintes|
RameauJP|sauvages|Les Sauvages|s=Indes galantes
RameauJP|tambourin|Tambourin|
Rimsky-KorsakovN||x|
RoyerJNP||x|
SardainL||x|
SatieE|gymnopedie_1|Gymnopédie n° 1 (en entier)|g=Mother 3
SatieE|gymnopedie_2|Gymnopédie n° 2|
SatieE|gymnopedie_3|Gymnopédie n° 3|
ScarlattiD|K11|Sonate K. 11 en do mineur|
ScarlattiD|ds|Sonate en do|
SchubertF|D780|Moment musical n° 3|
SchubertF|D817|Mélodie hongroise|
SchubertF|D899__SchubertF-D899-1|Impromptu op. 90 n° 1|
SchubertF|D899__SchubertF-D899-2|Impromptu op. 90 n° 2|
SchubertF|D899__SchubertF-D899-3|Impromptu op. 90 n° 3|
SchubertF|D899__SchubertF-D899-4|Impromptu op. 90 n° 4|
SchubertF|D935__SchubertF-D935-1|Impromptu op. 142 n° 1|
SchubertF|D935__SchubertF-D935-2|Impromptu op. 142 n° 2|
SchubertF|D935__SchubertF-D935-3|Impromptu op. 142 n° 3|
SchubertF|D935__SchubertF-D935-4|Impromptu op. 142 n° 4|
SchumannR|O15__SchumannOp15No01|Scènes d’enfants : Gens et pays étrangers|
SchumannR|O15__SchumannOp15No02|Scènes d’enfants : Curieuse histoire|
SchumannR|O15__SchumannOp15No03|Scènes d’enfants : Colin-maillard|
SchumannR|O15__SchumannOp15No04|Scènes d’enfants : L’Enfant suppliant|
SchumannR|O15__SchumannOp15No05|Scènes d’enfants : Bonheur parfait|
SchumannR|O15__SchumannOp15No06|Scènes d’enfants : Un événement important|
SchumannR|O15__SchumannOp15No07|Rêverie (Scènes d’enfants)|
SchumannR|O28|Romance op. 28 n° 2|
ScriabinA|O11|Prélude op. 11 n° 1|
ScriabinA|O59|Prélude op. 59 n° 2|
SousaJP|ElC|El Capitan|
SousaJP|Hail|Hail to the Spirit of Liberty|
SousaJP|Hands|Hands Across the Sea|
SousaJP|King|King Cotton|
SousaJP|TheG|The Gladiator|
SousaJP|TheI|The Invincible Eagle|
SousaJP|TheL|The Liberty Bell|s=Monty Python
SousaJP|TheS|The Stars and Stripes Forever|
SousaJP|Tra|Transit of Venus|
Spagnoletti|farnham|Valse de la comtesse de Farnham|
Spagnoletti|ladorset|La Dorset|
StanchinskyAV||x|
StraussJJ||Éclairs et tonnerre, polka|
TchaikovskyPI|O37__Tschaikowsky-op37.1|Les Saisons : Janvier|
TchaikovskyPI|O37__Tschaikowsky-op37.2|Les Saisons : Février|
TchaikovskyPI|O37__Tschaikowsky-op37.8|Les Saisons : Août|
TchaikovskyPI|O39__01|Album pour enfants : Prière du matin|
TchaikovskyPI|O39__05|Album pour enfants : Marche des soldats de bois|
TchaikovskyPI|O39__16|Album pour enfants : Vieille chanson française|
TchaikovskyPI|O59|Doumka|
TchaikovskyPI|danse|Danse napolitaine (Le Lac des cygnes)|
TurpinT|turpinhar|The Harlem Rag|
TurpinT|turpin|The St. Louis Rag|
VerdiG|Traviata_02|La Traviata : Libiamo|s=brindisi
VerdiG|Traviata_P|La Traviata : prélude|
WanhalJ||Rondo|
Yaniewicz||Les Lanciers|`.trim().split('\n').map(l => { const [c, f, t, o] = l.split('|'); return { c, f, t, o: Object.fromEntries((o || '').split(';').filter(Boolean).map(x => [x[0], x.slice(2)])) }; });
const ROM = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VIII: 8, IX: 9, X: 10, XI: 11, XV: 15, XVI: 16, XVII: 17, XX: 20, XXIV: 24 };
const BURG = ['La Candeur', 'L’Arabesque', 'La Pastorale', 'La Petite Réunion', 'Innocence', 'Progrès', 'Le Courant limpide', 'La Gracieuse', 'La Chasse', 'Tendre Fleur', 'La Bergeronnette', 'L’Adieu', 'Consolation', 'La Styrienne', 'Ballade', 'Douce Plainte', 'La Babillarde', 'Inquiétude', 'Ave Maria', 'Tarentelle', 'L’Harmonie des anges', 'Barcarolle', 'Le Retour', 'L’Hirondelle', 'La Chevaleresque'];
const DANCE = { allemande: 'allemande', bourree: 'bourrée', courante: 'courante', gavotte: 'gavotte', gigue: 'gigue', loure: 'loure', sarabande: 'sarabande', menuet: 'menuet', polonaise: 'polonaise' };
/** f : nom de fichier sans extension → { t, by, opt } ou null si écarté */
function title(f) {
  const i = f.indexOf('__'), at = i < 0 ? f.indexOf('@@') : i, c = f.slice(0, at), r = f.slice(at + 2); let m, t = null, o = {};
  const e = T.find(x => x.c === c && r.startsWith(x.f)); if (e) { if (e.t === 'x') return null; t = e.t; o = e.o; }
  else if (c === 'BachJS') {
    if (m = /invention-(\d+)/.exec(r)) t = `Invention n° ${+m[1]}`; else if (m = /bwv(7(8[7-9]|9\d)|80[01])$/i.exec(r)) t = `Sinfonia n° ${+m[1] - 786}`;
    else if (m = /english-suite-(\d)-(bourree|prelude)-?(\d)?/.exec(r)) t = `Suite anglaise n° ${m[1]}, ${m[2] === 'prelude' ? 'gigue' : 'bourrée ' + m[3]}`;
    else if (m = /french-suite-(\d)-(\w+)$/.exec(r)) t = `Suite française n° ${m[1]}, ${DANCE[m[2]]}`;
    else if (m = /^BWV8([4-9]\d)__(.*)/.exec(r)) { const n = +m[1] - 45, b = n > 24 ? 2 : 1, fug = /fu|b$/i.test(m[2].replace(/^bwv\d+/i, '')); t = `Le Clavier bien tempéré ${b === 1 ? 'I' : 'II'}, ${fug ? 'fugue' : 'prélude'} n° ${b === 1 ? n : n - 24}`; }
  } else if (c === 'BeethovenLv' && (m = /onate_(\d+)(?:no(\d))?_(\d)/.exec(r))) { const N = { 101: 5, 102: 6, 1110: 32, 21: 1, 491: 19, 492: 20, 780: 24, 790: 25, 900: 27 }[+(m[1].replace(/^0/, '') + (m[2] || 0))]; t = `Sonate n° ${N}, ${m[3]}${m[3] === '1' ? 'er' : 'e'} mouvement`; }
  else if (c === 'BurgmullerJFF' && (m = /25EF-(\d+)/.exec(r))) { t = BURG[m[1] - 1]; o = { s: 'étude facile op. 100' }; }
  else if (c === 'CzernyC') { if (m = /op840-(\d+)/.exec(r)) t = `Étude mélodique n° ${m[1]}`; else if (m = /No_0*(\d+)/.exec(r)) t = `Exercice en huit mesures n° ${m[1]}`; }
  else if (c === 'Traditional' && (m = /dansar\.1\.(\d+)/.exec(r))) { t = `Danse suédoise n° ${m[1]}`; o = { c: 'monde' }; }
  return t ? { t, by: COMP[c] || c, o } : { t: null, by: c, o };
}
module.exports = { title, COMP };
