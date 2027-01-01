// Vérification rapide des données : node selfcheck.mjs
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { VERSES, NAMES_AR, NAMES_LATIN, RECITERS, CREDITS, CADRES, CALLI, isMedinan } from './data.js';

assert.equal(VERSES.length, 114);
assert.equal(NAMES_AR.length, 114);
assert.equal(NAMES_LATIN.length, 114);
assert.equal(VERSES.reduce((a, b) => a + b, 0), 6236);
assert.equal(new Set(RECITERS.map((r) => r.id)).size, RECITERS.length);
for (const r of RECITERS) {
  assert.ok(r.photo ? existsSync(new URL(r.photo, import.meta.url)) && CADRES[r.id]?.length === 3 : CALLI[r.id] > 0, `portrait ou calligraphie : ${r.id}`);
  if (r.photo) assert.ok(CREDITS.some(([w]) => w === r.short), `crédit photo : ${r.id}`);
}
assert.equal(VERSES.filter((_, k) => isMedinan(k + 1)).length, 28); // 28 médinoises (Tanzil)
console.log('ok : 114 sourates, 6236 versets,', RECITERS.length, 'récitateurs');

// Interface anglaise : chaque texte de app.js (et chaque libellé traduit dynamiquement) doit avoir sa traduction.
const { EN } = await import('./i18n.js');
const { i18nKeys } = await import('./i18n-keys.mjs');
const { readFileSync } = await import('node:fs');
const dynamic = ["Hamzat al-wasl", "Alif d'appui : il ne se prononce pas quand on enchaîne avec le mot d'avant.", "Lettre muette", "Écrite mais non prononcée.", "Lâm solaire", "Le « l » de « al » ne se prononce pas : la lettre suivante est doublée.", "Madd naturel", "Allonger la voyelle de 2 temps.", "Madd permis", "Voyelle longue suivie d'une hamza dans le mot suivant, ou d'un arrêt : 2, 4 ou 6 temps.", "Madd lâzim", "Allongement obligatoire de 6 temps.", "Madd wâjib", "Voyelle longue suivie d'une hamza dans le même mot : 4 à 5 temps.", "Qalqala", "Les lettres ق ط ب ج د sans voyelle se prononcent avec un léger rebond.", "Ikhfâ' shafawi", "Mîm sans voyelle devant un bâ' : prononcé caché, avec nasalisation.", "Ikhfâ'", "Noun sans voyelle ou tanwîn caché devant certaines lettres, avec nasalisation de 2 temps.", "Idghâm shafawi", "Mîm sans voyelle fondu dans le mîm suivant, avec nasalisation.", "Iqlâb", "Noun sans voyelle ou tanwîn devant un bâ' : il devient un mîm, avec nasalisation.", "Idghâm avec ghunna", "Noun sans voyelle ou tanwîn fondu dans ي ن م و, avec nasalisation.", "Idghâm sans ghunna", "Noun sans voyelle ou tanwîn fondu dans ل ou ر, sans nasalisation.", "Idghâm mutajânisayn", "Deux lettres du même point d'articulation : la première se fond dans la seconde.", "Idghâm mutaqâribayn", "Deux lettres de points d'articulation proches : la première se fond dans la seconde.", "Ghunna", "Nasalisation de 2 temps sur le noun ou le mîm avec shadda.", 'Les 40 hadiths de an-Nawawi', 'Sahih al-Bukhari', 'Sahih Muslim', 'Suivre', 'Révéler', 'Mot à mot', 'Sans', "Les lettres s'allument au rythme de la voix.", 'Le verset est caché, il apparaît avec la voix : idéal pour mémoriser.', 'Chaque mot avec sa prononciation. Touche un mot pour son sens et sa racine.', 'Le texte reste fixe.', 'Un texte', 'Un son', 'Autre', 'Un jour avant', 'Calendrier', 'Un jour après', 'Adhkars du matin', 'Adhkars du soir', 'Après la prière', 'Plus', 'Accueil', 'Récitateurs', 'Rechercher', 'Lire', 'Profil', 'Verset par verset', 'Texte continu', 'Serré', 'Normal', 'Aéré', 'Standard', 'Hanafite', 'Voix', "Selon l'heure", 'Nuit', 'Jour', 'Auto',
  'Madd', 'Madd long', 'Ghunna', 'Ikhfa', 'Idgham', 'Iqlab', 'Qalqala', 'Muette', 'Méthode de calcul',
  'Officielle du pays (recommandé)', 'Turquie · Diyanet', 'Ligue islamique mondiale · 18°/17°', 'France · UOIF 12°', 'Umm al-Qura · La Mecque', 'Égypte', 'Maroc', 'Algérie', 'Tunisie', 'ISNA · Amérique du Nord',
  ...new Set(RECITERS.map((r) => r.country).filter(Boolean))];
const missing = [...i18nKeys(readFileSync(new URL('./app.js', import.meta.url), 'utf8')), ...dynamic].filter((k) => !(k in EN));
assert.deepEqual(missing, [], 'textes sans traduction anglaise');
for (const [k, v] of Object.entries(EN)) assert.equal(k.split('{}').length, v.split('{}').length, `nombre de valeurs différent : ${k}`);
console.log('ok : interface anglaise complète,', Object.keys(EN).length, 'textes');

// Chaque récitateur a une source audio, et les sourates à fichiers propres existent (1 à 114).
for (const r of RECITERS) {
  assert.ok(r.folder || r.full || r.files, `pas d'audio : ${r.id}`);
  if (r.files) assert.ok(Object.keys(r.files).every((k) => +k >= 1 && +k <= 114) && Object.keys(r.files).length, `fichiers invalides : ${r.id}`);
}
console.log('ok : chaque récitateur a une source audio');

// app.js se charge vraiment comme module (node --check le lit en script et laisse passer certaines erreurs).
const { execFileSync } = await import('node:child_process');
const { copyFileSync, mkdtempSync } = await import('node:fs');
const { tmpdir } = await import('node:os');
const tmp = mkdtempSync(tmpdir() + '/nun-');
copyFileSync(new URL('./app.js', import.meta.url), tmp + '/app.mjs');
execFileSync(process.execPath, ['--check', tmp + '/app.mjs'], { stdio: 'inherit' });
console.log('ok : app.js est un module valide');
for (const r of RECITERS) if (r.have) assert.ok(r.have.length && r.have.every((s) => s >= 1 && s <= 114), `liste de sourates invalide : ${r.id}`);

// Horaires calculés (timings/<voix>/NNN.json) : un début par verset, dans l'ordre.
const { readdirSync, existsSync: has } = await import('node:fs');
let nT = 0;
for (const r of RECITERS) if (r.tdir && has(new URL('./' + r.tdir, import.meta.url))) {
  for (const f of readdirSync(new URL('./' + r.tdir, import.meta.url)).filter((x) => /^\d{3}\.json$/.test(x))) {
    const s = +f.slice(0, 3), j = JSON.parse(readFileSync(new URL(`./${r.tdir}/${f}`, import.meta.url), 'utf8'));
    assert.equal(j.starts.length, VERSES[s - 1], `${r.tdir}/${f} : nombre de versets`);
    assert.ok(j.starts.every((t, k) => k === 0 || t > j.starts[k - 1]), `${r.tdir}/${f} : débuts dans le désordre`);
    nT++;
  }
}
console.log('ok :', nT, 'sourates avec horaires calculés');

// Hadiths et adhkars : un titre par livre et par hadith, et le sens du soir pour chaque invocation qui change le soir.
const { NAWAWI, LIVRES } = await import('./titles.js'), books = JSON.parse(readFileSync(new URL('./hadith-books.json', import.meta.url), 'utf8'));
assert.equal(NAWAWI.length, 42);
for (const c of ['bukhari', 'muslim']) assert.equal(LIVRES[c].length, books[c].length, `titres des livres : ${c}`);
const { ADHKAR_DATA } = await import('./adhkar-data.js'), { ADHKAR_FR, SOIR_FR, SOIR_EN } = await import('./adhkar.js');
for (const x of Object.values(ADHKAR_DATA).flat()) { assert.ok(ADHKAR_FR[x.id], `traduction : ${x.id}`); if (x.soir) assert.ok(x.soirPh && SOIR_FR[x.id] && SOIR_EN[x.id], `version du soir : ${x.id}`); }
console.log('ok : titres des hadiths et adhkars complets');

// Doua, 99 noms, leçons : tout est rempli dans les deux langues et chaque source citée existe.
const { DOUA } = await import('./doua.js'), { NOMS, NVERS } = await import('./noms.js'), { LECONS } = await import('./lecons.js');
const deux = (x, w) => assert.ok(Array.isArray(x) && x.length === 2 && x.every((s) => s && s.trim()), `texte manquant : ${w}`);
const verset = (s, v, w) => assert.ok(v >= 1 && v <= VERSES[s - 1], `verset inconnu : ${w}`);
for (const [k, m] of Object.entries(DOUA)) {
  deux(m.t, k);
  assert.equal(new Set(m.l.map((x) => x.id || x.ref)).size, m.l.length, `identifiants en double : ${k}`); // sinon deux invocations partagent un compteur
  for (const x of m.l) if (x.ref) assert.ok(ADHKAR_DATA[27].some((y) => y.id === x.ref)); else { deux(x.q, x.id); assert.ok(x.ar && x.ph && x.fr && x.en && x.n > 0 && !/[(){}\[\]]/.test(x.ar), `invocation : ${x.id}`); }
}
assert.equal(NOMS.length, 99); assert.equal(new Set(NOMS.map((x) => x.ar)).size, 99);
for (const x of NOMS) { deux(x.m, x.tl); deux(x.x, x.tl); assert.ok(x.v.length || x.k > 1, `verset ou mention : ${x.tl}`); for (const r of x.v) { verset(...r.split(':').map(Number), r); assert.equal(NVERS[r].length, 3); } }
for (const l of LECONS) { deux(l.t, l.id); for (const x of [...l.p, ...l.q]) { if (x.src[0] === 'v') verset(x.src[1], x.src[2], l.id); else if (x.src[0] === 'h') assert.ok(x.src[1] >= 1 && x.src[1] <= 42); else assert.equal(x.src[0], 'p'); } l.p.forEach((x) => { assert.ok(x.ar); deux(x.t, l.id); deux(x.x, l.id); }); l.q.forEach((q) => { assert.ok(q.r[q.ok]); deux(q.why, l.id); q.r.forEach((r) => deux(r, l.id)); }); }
// Qibla : valeurs publiées par aladhan.com (Paris) et le grand cercle attendu pour New York, Jakarta et Le Cap.
const qiblaFrom = Function(readFileSync(new URL('./app.js', import.meta.url), 'utf8').match(/function qiblaFrom[\s\S]*?\n}/)[0] + '; return qiblaFrom')();
for (const [la, lo, q] of [[48.85, 2.35, 119.2], [40.71, -74.01, 58.5], [-6.21, 106.85, 295.1], [-33.92, 18.42, 23.3]]) assert.ok(Math.abs(qiblaFrom(la, lo) - q) < 0.6, `qibla : ${la}, ${lo} -> ${qiblaFrom(la, lo)}`);
console.log('ok : doua, 99 noms, leçons et qibla');

// Sauvegarde : l'aller-retour garde tout, un fichier abîmé ou piégé ne passe pas, et la version suit le cache.
const { readBackup } = await import('./backup.js');
const known = { verses: VERSES, reciters: new Set(['alafasy']), books: new Set(['nawawi']), lessons: new Set(['foi']), defaults: { theme: 'auto', size: 28, tr: true, tune: {}, method: 'auto', followed: [] } };
const bon = { 'nun.prefs': { theme: 'jour', size: 30, tr: false, tune: { Fajr: -2 }, method: '12', followed: ['alafasy'] }, 'nun.favs': ['alafasy:18'], 'nun.marks': ['2:254'], 'nun.khatm': [1, 114], 'nun.juz': { y: 1448, l: [1, 30] }, 'nun.lecons': ['foi'], 'nun.hfav': [{ c: 'nawawi', n: 1, ar: 'a', tr: 'b' }], 'nun.nom': 5, 'nun.hlast': { c: 'nawawi', sec: '1', n: 2 }, 'nun.last': { r: 'alafasy', s: 1, i: 6 }, 'nun.recent': [{ r: 'alafasy', s: 2 }], 'nun.stats': { days: { '2026-12-23': 60.5 }, verses: 9, r: { alafasy: 60.5 }, s: { 2: 60.5 } } };
const lu = (data, app = 'nun') => readBackup(JSON.stringify({ app, date: '2026-12-23T10:00:00Z', data }), known);
assert.deepEqual(lu(bon).data, bon);
const mal = lu({ 'nun.prefs': { theme: '"><img>', size: 'x', tune: [1], inconnu: 1, constructor: 1 }, 'nun.favs': ['x:1', 'alafasy:115', 'alafasy:1:"'], 'nun.marks': ['1:7', '0:0', '<b>'], 'nun.khatm': [0, 115, '3'], 'nun.last': { r: 'x', s: 1, i: 0 }, 'nun.stats': { days: { x: 1 }, verses: -1, r: { x: 1, alafasy: 'a' }, s: { 115: 1 } }, 'nun.recent': 'non', 'nun.prayer': { lat: 1 } }).data;
assert.deepEqual(mal, { 'nun.prefs': {}, 'nun.favs': [], 'nun.marks': [], 'nun.khatm': [], 'nun.last': null, 'nun.stats': { days: {}, verses: 0, r: {}, s: {} }, 'nun.recent': [] });
// Statistiques : périodes et séries, y compris au changement d'année et quand on n'a pas encore écouté aujourd'hui.
const { barres, serie, somme, duree } = await import('./stats.js');
const an = new Date(2027, 0, 2, 0, 30), jrs = { '2026-12-20': 90, '2026-12-21': 90, '2026-12-22': 90, '2026-12-31': 60, '2027-01-01': 120, '2026-02-01': 600, '2026-01-31': 999 };
assert.deepEqual(serie(jrs, an), { cours: 2, record: 3 });
assert.deepEqual([barres(jrs, 'sem', an).length, somme(barres(jrs, 'sem', an)), somme(barres(jrs, 'mois', an)), somme(barres(jrs, 'an', an))], [7, 180, 450, 1050]);
assert.deepEqual([serie({}, an).record, duree(59 * 60), duree(3600 * 3 + 300)], [0, '59 min', '3 h 05']);
for (const t of ['', '[]', 'null', '{"app":"nun"}', '{"app":"x","data":{}}']) assert.equal(readBackup(t, known), null);
const src = (f) => readFileSync(new URL(f, import.meta.url), 'utf8');
assert.equal(src('./app.js').match(/const VERSION = (\d+)/)[1], src('./sw.js').match(/nun-shell-v(\d+)/)[1], 'VERSION (app.js) et sw.js doivent être identiques');
console.log('ok : sauvegarde et version');

// Mushaf : les titres et les basmalas tombent sur les lignes laissées vides, y compris en bas de page.
const { lignes } = await import('./mushaf.js'), mot = (k, l) => ({ verse_key: k, verse_number: +k.split(':')[1], words: [{ line_number: l, code_v1: 'x', char_type_name: 'word' }] });
const m1 = lignes([mot('17:111', 9), mot('18:1', 12)]).L, m2 = lignes([mot('3:200', 14)]).L, m3 = lignes([mot('4:1', 2)]).L, m4 = lignes([mot('8:75', 9), mot('9:1', 11)]).L;
assert.deepEqual([m1[10], m1[11], m2[15], m3[1], m4[10]], [18, 'bism', 4, 'bism', 9]);
console.log('ok : lignes du Mushaf');

// TV anciennes (Chrome 85) : une fois traduit, le style ne contient plus rien que leur moteur ignore.
// Phonétique précise : liaisons, assimilations, arrêts, mots en « wa » et écritures rares.
const { phonetique } = await import('./phonetique.js');
for (const [ar, ph] of [
  ['بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ', 'bismillāhir-raḥmānir-raḥīm'], ['إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ', 'iyyāka naʿbudu wa iyyāka nastaʿīn'],
  ['مَٰلِكِ يَوْمِ ٱلدِّينِ', 'māliki yaumid-dīn'], ['ٱهْدِنَا ٱلصِّرَٰطَ ٱلْمُسْتَقِيمَ', 'ihdinaṣ-ṣirāṭal-mustaqīm'], ['كٓهيعٓصٓ', 'kāf hā yā ʿain ṣād'],
  ['هُدًۭى مِّن رَّبِّهِمْ', 'hudam mir rabbihim'], ['مَن يَقُولُ', 'may yaqūl'], ['وَٱلَّيْلِ إِذَا يَغْشَىٰ', 'wal-laili idhā yaghshā'], ['وَقُودُهَا ٱلنَّاسُ', 'waqūduhan-nās'],
  ['لَكُمْ دِينُكُمْ وَلِىَ دِينِ', 'lakum dīnukum wa liya dīn'], ['أَنَا۠', 'anā'], ['ٱللَّهُ ٱلصَّمَدُ', 'allāhuṣ-ṣamad'], ['هُدًۭى لِّلْمُتَّقِينَ', 'hudal lil-muttaqīn']
]) assert.equal(phonetique(ar), ph);
console.log('ok : phonétique précise');

const { translate } = await import('./compat.js');
const vieux = translate(src('./styles.css'));
const trop = vieux.css.match(/.{0,60}(?:color-mix|oklch|\d[dsl]v[hw]|:has\(|:is\(|:where\(|:focus-visible|[;{\s]inset(?:-\w+)?:|aspect-ratio|overflow(?:-[xy])?: clip|(?:margin|padding)-(?:inline|block)|[;{\s](?:translate|rotate|scale):|@container|@layer|undefined|NaN).{0,40}/g);
assert.equal(trop, null, 'non traduit pour les TV : ' + (trop || []).slice(0, 5).join('\n'));
assert.equal(vieux.css.split('{').length, vieux.css.split('}').length);
assert.ok(vieux.has.length > 1);
for (const f of ['./app.js', './backup.js', './compat.js', './mushaf.js', './phonetique.js']) assert.ok(!/Object\.hasOwn\(|\.at\(|\.findLast|structuredClone\(|\.replaceChildren\(|\.toSorted\(|^await /m.test(src(f)), 'fonction trop récente pour les TV : ' + f);
console.log('ok : style traduit pour les TV anciennes');
