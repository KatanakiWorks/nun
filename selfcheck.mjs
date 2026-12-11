// Vérification rapide des données : node selfcheck.mjs
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { VERSES, NAMES_AR, NAMES_LATIN, RECITERS, isMedinan } from './data.js';

assert.equal(VERSES.length, 114);
assert.equal(NAMES_AR.length, 114);
assert.equal(NAMES_LATIN.length, 114);
assert.equal(VERSES.reduce((a, b) => a + b, 0), 6236);
assert.equal(new Set(RECITERS.map((r) => r.id)).size, RECITERS.length);
for (const r of RECITERS) if (r.photo) assert.ok(existsSync(new URL(r.photo, import.meta.url)), `photo manquante : ${r.photo}`);
assert.equal(VERSES.filter((_, k) => isMedinan(k + 1)).length, 28); // 28 médinoises (Tanzil)
console.log('ok : 114 sourates, 6236 versets,', RECITERS.length, 'récitateurs');

// Interface anglaise : chaque texte de app.js (et chaque libellé traduit dynamiquement) doit avoir sa traduction.
const { EN } = await import('./i18n.js');
const { i18nKeys } = await import('./i18n-keys.mjs');
const { readFileSync } = await import('node:fs');
const dynamic = ['Les 40 hadiths de an-Nawawi', 'Sahih al-Bukhari', 'Sahih Muslim', 'Matin et soir', 'Après la prière', 'Plus', 'Accueil', 'Récitateurs', 'Rechercher', 'Lire', 'Profil', 'Verset par verset', 'Texte continu', 'Serré', 'Normal', 'Aéré', 'Standard', 'Hanafite', 'Nuit', 'Jour', 'Auto',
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
