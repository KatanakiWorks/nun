import { RECITERS, VERSES, NAMES_AR, NAMES_LATIN, surahTone, isMedinan, CREDITS } from './data.js';
import { EN } from './i18n.js';
import { ADHKAR_FR, SOIR_FR, SOIR_EN, MOMENT } from './adhkar.js';
import { NAWAWI, LIVRES } from './titles.js';
import { ADHKAR_DATA } from './adhkar-data.js';
import { DOUA } from './doua.js';
import { NOMS, NVERS } from './noms.js';
import { LECONS } from './lecons.js';
import { KEEP, readBackup } from './backup.js';

if (!CSS.supports('color', 'color-mix(in oklab, red, red)')) import('./compat.js').then((m) => m.start()).catch(() => {}); // TV d'avant 2023
const VERSION = 48; // la même que dans sw.js (vérifié par selfcheck)
const MAIL = ''; // adresse qui reçoit les signalements ; vide : « Signaler une erreur » reste caché

// ---------- Outils ----------
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad3 = (n) => String(n).padStart(3, '0');
const clampSurah = (n) => Math.min(114, Math.max(1, Math.round(n) || 1));
const RBY = Object.fromEntries(RECITERS.map((r) => [r.id, r]));
const BISM = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ';
// Traductions proposées (éditions alquran.cloud) avec leur Basmala, lue avant chaque sourate.
const LANGS = [
  ['fr.hamidullah', 'Français · Hamidullah', "Au nom d'Allah, le Tout Miséricordieux, le Très Miséricordieux."],
  ['en.sahih', 'English · Saheeh International', 'In the name of Allah, the Entirely Merciful, the Especially Merciful.'],
  ['tr.diyanet', 'Türkçe · Diyanet', "Rahman ve Rahim olan Allah'ın adıyla:"],
  ['es.cortes', 'Español · Julio Cortés', '¡En el nombre de Alá, el Compasivo, el Misericordioso!'],
  ['de.bubenheim', 'Deutsch · Bubenheim & Elyas', 'Im Namen Allahs, des Allerbarmers, des Barmherzigen.'],
  ['nl.siregar', 'Nederlands · Siregar', 'In de naam van Allah, de Erbarmer, de Meest Barmhartige.'],
  ['id.indonesian', 'Bahasa Indonesia', 'Dengan menyebut nama Allah Yang Maha Pemurah lagi Maha Penyayang.'],
  ['bs.korkut', 'Bosanski · Besim Korkut', 'U ime Allaha, Milostivog, Samilosnog!'],
  ['sq.ahmeti', 'Shqip · Sherif Ahmeti', 'Me emrin e All-llahut, Mëshiruesit, Mëshirëbërësit!'],
  ['ru.kuliev', 'Русский · Эльмир Кулиев', 'Во имя Аллаха, Милостивого, Милосердного!']
];
const BISM_PH = 'Bismillaahir Rahmaanir Raheem';
const hasBism = (s) => s !== 1 && s !== 9;
const today = () => new Date().toLocaleDateString('sv-SE'); // AAAA-MM-JJ à l'heure locale (pas UTC)

const ls = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* stockage indisponible : on continue sans */ } }
};

// ---------- Préférences et données locales (rien n'est envoyé) ----------
const UI0 = (navigator.language || 'fr').toLowerCase().startsWith('fr') ? 'fr' : 'en';
const DEFAULTS = { ui: UI0, theme: 'auto', size: 28, font: 0, spacing: 1, tr: true, follow: true, chain: true, flow: false, tv: /SmartTV|Tizen|Web0S|webOS|BRAVIA|Android TV|GoogleTV|AFT[A-Z]|CrKey|HbbTV|Roku|Viera|NetCast/i.test(navigator.userAgent), method: 'auto', asr: 0, tune: {}, tl: UI0 === 'en' ? 'en.sahih' : 'fr.hamidullah', ph: false, tajwid: false, ramadan: 0, aid: 'suivre', rate: 1, whole: true, followed: ['alafasy', 'husary', 'muaiqly', 'minshawi'] };
const prefs = { ...DEFAULTS, ...ls.get('nun.prefs', {}) };
const lang = () => LANGS.find(([id]) => id === prefs.tl) || LANGS[0];
// Langue de l'interface (français ou anglais). T traduit un gabarit étiqueté ou un texte : la clé est le texte français, {} pour chaque valeur.
const T = (str, ...v) => { const k = Array.isArray(str) ? str.join('{}') : str; let i = 0; return ((prefs.ui === 'en' && EN[k]) || k).replace(/\{\}/g, () => v[i++]); };
// Sans voix choisie à l'instant : celle qui joue, sinon la dernière écoutée, sinon Alafasy.
const voice = () => (st.r || (last && last.r) || 'alafasy');
const savePrefs = () => ls.set('nun.prefs', prefs);
let last = ls.get('nun.last', null);
if (last && (!RBY[last.r] || !VERSES[last.s - 1])) last = null;
const downloaded = new Set(ls.get('nun.dl', []));
const marks = new Set(ls.get('nun.marks', [])); // « sourate:verset »
const stats = ls.get('nun.stats', { days: {}, verses: 0 });
const khatm = new Set(ls.get('nun.khatm', [])); // sourates terminées (lues ou écoutées jusqu'au bout)
let prayer = ls.get('nun.prayer', null); // { lat, lon, date, t: { Fajr, Dhuhr, ... } }

// ---------- Khatma : progression dans tout le Coran ----------
function finishSurah(s, silent) {
  if (khatm.has(s)) return;
  khatm.add(s);
  ls.set('nun.khatm', [...khatm]);
  if (!silent) toast(T`${NAMES_LATIN[s - 1]} terminée · khatma à ${khatmPct()} %`);
}
const khatmPct = () => Math.round(([...khatm].reduce((a, s) => a + VERSES[s - 1], 0) / 6236) * 1000) / 10;

// ---------- Horaires de prière (aladhan.com, position arrondie, gardée sur l'appareil) ----------
const PRAYERS = [['Fajr', 'Fajr'], ['Dhuhr', 'Dhuhr'], ['Asr', 'Asr'], ['Maghrib', 'Maghrib'], ['Isha', 'Isha']];
const dmy = (d) => `${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${d.getFullYear()}`;
const toMin = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
// Méthodes de calcul (ids aladhan). Par défaut : l'autorité officielle du pays où l'on se trouve (Diyanet en Turquie, Maroc, Égypte…).
const METHODS = [['auto', 'Officielle du pays (recommandé)'], [13, 'Turquie · Diyanet'], [3, 'Ligue islamique mondiale · 18°/17°'], [12, 'France · UOIF 12°'], [4, 'Umm al-Qura · La Mecque'], [5, 'Égypte'], [21, 'Maroc'], [19, 'Algérie'], [18, 'Tunisie'], [2, 'ISNA · Amérique du Nord']];
async function loadPrayer(lat, lon) {
  const d = new Date(), { method: pm, asr } = prefs;
  const method = pm === 'auto' ? '' : `&method=${pm}`;
  const res = await fetch(`https://api.aladhan.com/v1/timings/${dmy(d)}?latitude=${lat}&longitude=${lon}${method}&school=${asr}`);
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const j = (await res.json()).data, t = j.timings;
  if (pm !== prefs.method || asr !== prefs.asr) return; // réglage changé pendant la requête : la plus récente l'emporte
  prayer = { lat, lon, date: today(), pm, asr, tz: j.meta.timezone, m: j.meta.method.name, t: Object.fromEntries(PRAYERS.map(([k]) => [k, t[k].slice(0, 5)])) };
  ls.set('nun.prayer', prayer);
}
// Recalcule si le jour ou les réglages ont changé (corrige aussi les horaires enregistrés avec l'ancienne méthode).
const prayerStale = () => prayer && (prayer.date !== today() || prayer.pm !== prefs.method || prayer.asr !== prefs.asr || !prayer.tz);
const refreshPrayer = () => loadPrayer(prayer.lat, prayer.lon).then(() => render()).catch(() => {});
function enablePrayer() {
  if (!navigator.geolocation) return toast(T('La localisation n’est pas disponible sur cet appareil.'));
  navigator.geolocation.getCurrentPosition(async (pos) => {
    try {
      // Arrondi à ~1 km : assez précis pour les horaires, sans envoyer ta position exacte.
      await loadPrayer(pos.coords.latitude.toFixed(2), pos.coords.longitude.toFixed(2));
      render();
    } catch { toast(T('Horaires indisponibles pour le moment. Réessaie avec une connexion.')); }
  }, () => toast(T('Sans ta position, Nūn ne peut pas calculer les horaires.')), { enableHighAccuracy: true, timeout: 15000, maximumAge: 600000 });
}
// Heure actuelle là où les horaires sont calculés (l'appareil peut être réglé sur un autre fuseau).
function nowMin() {
  const n = new Date();
  try {
    const [h, m] = new Intl.DateTimeFormat('en-GB', { timeZone: prayer?.tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(n).split(':').map(Number);
    return h * 60 + m;
  } catch { return n.getHours() * 60 + n.getMinutes(); }
}
// Heure d'une prière avec l'ajustement manuel (± minutes) pour coller aux horaires de sa mosquée.
const pt = (k) => { const v = (toMin(prayer.t[k]) + (prefs.tune[k] || 0) + 1440) % 1440; return `${String(Math.floor(v / 60)).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}`; };
function nextPrayer() {
  if (!prayer) return null;
  const m = nowMin();
  for (const [k, l] of PRAYERS) { const t = toMin(pt(k)); if (t > m) return { k, l, at: pt(k), left: t - m }; }
  return { k: 'Fajr', l: 'Fajr', at: pt('Fajr'), left: 1440 - m + toMin(pt('Fajr')), tomorrow: true };
}
// Ramadan : calendrier d'Umm al-Qura, décalable d'un jour dans Profil quand le croissant est annoncé autrement. Renvoie [jour, année] ou null.
function ramadan() {
  try {
    const f = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { timeZone: prayer?.tz, day: 'numeric', month: 'numeric', year: 'numeric' });
    if (f.resolvedOptions().calendar !== 'islamic-umalqura') return null; // calendrier absent de ce navigateur
    const p = Object.fromEntries(f.formatToParts(Date.now() + prefs.ramadan * 86400000).map((x) => [x.type, parseInt(x.value)]));
    return p.month === 9 ? [p.day, p.year] : null;
  } catch { return null; }
}
// Ce que le ciel de l'accueil compte : la prochaine prière, ou l'iftar et la fin du suhoor pendant Ramadan.
function nextSky() {
  const np = nextPrayer();
  if (!np || !ramadan()) return np;
  const m = nowMin(), f = toMin(pt('Fajr')), g = toMin(pt('Maghrib'));
  return m >= f && m < g ? { k: 'iftar', l: T`Iftar`, at: pt('Maghrib'), left: g - m } : { k: 'suhoor', l: T`Fin du suhoor`, at: pt('Fajr'), left: (f - m + 1440) % 1440 };
}
const leftLabel = (min) => (min >= 60 ? T`${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}` : `${min} min`);
if (prayerStale()) refreshPrayer();

const FONTS = [["'Amiri Quran', Amiri, serif", 'Amiri'], ["'Scheherazade New', serif", 'Scheherazade'], ["'Noto Naskh Arabic', serif", 'Naskh']];
const SIZES = [24, 28, 32, 36, 42, 48];
const SPACING = [['Serré', 1.9], ['Normal', 2.25], ['Aéré', 2.6]];

function applyTheme() {
  const m = nowMin();
  // Auto : jour entre Fajr et Maghrib si les horaires sont connus, sinon de 6 h à 18 h.
  const day = prayer && prayer.date === today() ? m >= toMin(pt('Fajr')) && m < toMin(pt('Maghrib')) : m >= 360 && m < 1080;
  const t = prefs.theme === 'auto' ? (day && !prefs.tv ? 'jour' : 'nuit') : prefs.theme;
  document.documentElement.dataset.theme = t;
  document.documentElement.classList.toggle('tv', !!prefs.tv);
  document.documentElement.style.setProperty('--ts', prefs.size / 28); // la traduction et la phonétique suivent la taille choisie
  $('meta[name="theme-color"]').content = t === 'nuit' ? '#0b0a0b' : '#f3eee7';
}

// ---------- Icônes ----------
const svg = (body, fill = false) => `<svg viewBox="0 0 24 24" aria-hidden="true" ${fill ? 'fill="currentColor"' : 'fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"'}>${body}</svg>`;
const I = {
  play: svg('<path d="M8 5v14l11-7z"/>', true),
  pause: svg('<rect x="6" y="5" width="4" height="14" rx="1.2"/><rect x="14" y="5" width="4" height="14" rx="1.2"/>', true),
  prev: svg('<rect x="4" y="5" width="2.6" height="14" rx="1"/><path d="M20 5.6v12.8a.8.8 0 0 1-1.2.7L8.6 12.7a.8.8 0 0 1 0-1.4l10.2-6.4a.8.8 0 0 1 1.2.7z"/>', true),
  next: svg('<rect x="17.4" y="5" width="2.6" height="14" rx="1"/><path d="M4 5.6v12.8a.8.8 0 0 0 1.2.7l10.2-6.4a.8.8 0 0 0 0-1.4L5.2 4.9A.8.8 0 0 0 4 5.6z"/>', true),
  home: svg('<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>'),
  search: svg('<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>'),
  book: svg('<path d="M12 6c-2-1.5-5-2-8-1.5V19c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V4.5c-3-.5-6 0-8 1.5zM12 6v14.5"/>'),
  user: svg('<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4.5 4.5-6.5 8-6.5s7 2 8 6.5"/>'),
  grid: svg('<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>'),
  sun: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
  mic: svg('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'),
  moon: svg('<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>'),
  close: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
  sound: svg('<path d="M5 9.5v5h3l4 3.5v-12L8 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>'),
  back: svg('<path d="M15 5l-7 7 7 7"/>'),
  fwd: svg('<path d="M9 5l7 7-7 7"/>'),
  down: svg('<path d="M6 9l6 6 6-6"/>'),
  repeat: svg('<path d="M17 2l3 3-3 3M3 11V9a4 4 0 0 1 4-4h13M7 22l-3-3 3-3M21 13v2a4 4 0 0 1-4 4H4"/>'),
  bubble: svg('<path d="M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-9l-5 4v-4H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z"/>'),
  dl: svg('<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>'),
  check: svg('<path d="M5 12.5l4.5 4.5L19 7"/>'),
  sliders: svg('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>'),
  full: svg('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
  share: svg('<path d="M12 3v12M7.5 7.5L12 3l4.5 4.5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/>'),
  copy: svg('<rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>'),
  mark: svg('<path d="M6 3h12v18l-6-4-6 4z"/>'),
  heart: svg('<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>'),
  heartOn: svg('<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>', true),
  marked: svg('<path d="M6 3h12v18l-6-4-6 4z"/>', true),
  image: svg('<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>'),
  logo: '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M6 16a14 14 0 0 0 28 0" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/><circle cx="20" cy="9" r="4" fill="var(--accent)"/></svg>'
};
const SIL = '<svg class="sil" viewBox="0 0 100 100" preserveAspectRatio="xMidYMax meet" aria-hidden="true"><circle cx="50" cy="40" r="15" fill="rgba(0,0,0,.26)"/><path d="M12 100C14 72 30 61 50 61s36 11 38 39z" fill="rgba(0,0,0,.26)"/></svg>';
const portrait = (r) => (r.photo ? `<img class="portrait" src="${r.photo}" alt="">` : SIL);

// ---------- Texte (alquran.cloud : texte uthmani + traduction Hamidullah) ----------
const textCache = new Map();
// fr : la traduction choisie (français par défaut) · ph : phonétique · tj : texte balisé pour le tajwid.
function getSurah(n) {
  const tl = lang()[0], key = `${n}|${tl}`;
  if (textCache.has(key)) return textCache.get(key);
  const p = fetch(`https://api.alquran.cloud/v1/surah/${n}/editions/quran-uthmani,${tl},en.transliteration,quran-tajweed`)
    .then((res) => { if (!res.ok) throw new Error('HTTP ' + res.status); return res.json(); })
    .then((j) => {
      const [ar, fr, ph, tj] = j.data;
      return ar.ayahs.map((a, i) => {
        const t = n !== 1 && i === 0 ? a.text.replace(BISM_RE, '') : a.text;
        return { ar: t, fr: fr.ayahs[i].text, ph: ph.ayahs[i].text, tj: t === a.text ? tj.ayahs[i].text : tjTrim(tj.ayahs[i].text, t), page: a.page, juz: a.juz };
      });
    });
  textCache.set(key, p);
  p.catch(() => textCache.delete(key));
  return p;
}
const BISM_RE = new RegExp('^' + BISM.slice(0, 2) + '\u0651?' + BISM.slice(2) + '\\s*');
// Retire du texte tajwid les mots en tête (la basmala) qui ne sont pas dans le texte du verset.
const tjTrim = (tj, ar) => { const w = tj.split(' '), extra = w.length - ar.split(' ').length; return extra > 0 ? w.slice(extra).join(' ') : tj; };
// Tajwid : l'édition quran-tajweed balise chaque règle ainsi : [code[texte] ou [code:id[texte].
const tajwid = (t) => esc(t).replace(/\[([a-z])(?::\d+)?\[([^\]]*)\]/g, '<span class="tj-$1">$2</span>');
const arHtml = (a) => (prefs.tajwid && a.tj ? tajwid(a.tj) : esc(a.ar));
// Découpe un verset en mots (en gardant les couleurs du tajwid, même quand une règle relie deux mots).
const isArWord = (t) => /[ء-يٱ-ۓ]/.test(t);
function verseWords(a, tj = prefs.tajwid) {
  const src = tj && a.tj ? a.tj : a.ar, out = [{ html: '', plain: '', rules: new Set() }];
  for (const m of src.matchAll(/\[([a-z])(?::\d+)?\[([^\]]*)\]|([^[]+)/g)) {
    const rule = m[1], parts = (m[2] ?? m[3]).split(' ');
    parts.forEach((part, j) => {
      if (j > 0) out.push({ html: '', plain: '', rules: new Set() });
      if (!part) return;
      const w = out[out.length - 1];
      w.html += rule ? `<span class="tj-${rule}">${esc(part)}</span>` : esc(part);
      w.plain += part;
      if (rule) w.rules.add(rule);
    });
  }
  let k = 0;
  return out.filter((w) => w.plain).map((w) => ({ ...w, k: isArWord(w.plain) ? k++ : -1 }));
}
// Aide à la lecture : la lumière passe sur les lettres au rythme de la voix.
const AIDS = [['suivre', 'Suivre'], ['reveler', 'Révéler'], ['mots', 'Mot à mot']];
const aidSeg = () => `<p class="lbl">${T`Aide à la lecture`}</p><div class="seg" role="radiogroup" aria-label="${T`Aide à la lecture`}">${[...AIDS, ['', 'Sans']].map(([v, l]) => `<button role="radio" aria-checked="${prefs.aid === v}" data-act="set" data-k="aid" data-v="${v}">${T(l)}</button>`).join('')}</div>
  <p class="hint">${T({ suivre: 'Les lettres s\'allument au rythme de la voix.', reveler: 'Le verset est caché, il apparaît avec la voix : idéal pour mémoriser.', mots: 'Chaque mot avec sa prononciation. Touche un mot pour son sens et sa racine.', '': 'Le texte reste fixe.' }[prefs.aid] || '')}</p>`;
// Horaires mot à mot de quran.com (ids de leurs récitations). Les autres voix empruntent les proportions d'Alafasy.
// shortcut: pour ces autres voix, et dans l'audio continu, le mot est placé au prorata du verset ; passer à un alignement par voix si l'écart gêne.
const WTIME = { alafasy: 7, abdulbasit: 2, husary: 6, minshawi: 9, sudais: 3, shuraim: 10, shatri: 4, rifai: 5 };
const wordTimes = (r, s) => getJSON(`https://api.quran.com/api/v4/recitations/${WTIME[r] || 7}/by_chapter/${s}?fields=segments&per_page=300`).then((j) => j.audio_files);
const kara = { key: '', els: [], w: [], end: 0, last: -1, raf: 0 };
function wordsHtml(a, s, i) {
  const gloss = prefs.aid === 'mots', ws = [];
  // Un signe de pause suit le mot d'avant, pour s'allumer avec lui.
  for (const w of verseWords(a)) if (w.k < 0 && ws.length) ws[ws.length - 1].html += ' ' + w.html; else ws.push(w);
  return `<span class="kv" data-v="${s}:${i}">${ws.map((w) => (w.k >= 0 ? `<span class="w" data-act="word" data-s="${s}" data-i="${i}" data-k="${w.k}"><span class="wi">${w.html}</span>${gloss ? '<small lang="en" dir="ltr"></small>' : ''}</span>` : `<span class="wm">${w.html}</span>`)).join(' ')}</span>`;
}
const quranWords = (s, i) => getJSON(`https://api.quran.com/api/v4/verses/by_key/${s}:${i + 1}?words=true&word_fields=text_uthmani&word_translation_language=en`).then((j) => j.verse.words.filter((x) => x.char_type_name === 'word'));
// Durée de chaque mot, entre 0 et 1 : au prorata des lettres en attendant (ou à défaut) les vrais horaires.
function letterSpans(els) {
  const lens = els.map((el) => $('.wi', el).textContent.replace(/[^ء-يٱ-ۓ]/g, '').length || 1), tot = lens.reduce((x, y) => x + y, 0);
  let c = 0; return lens.map((l) => [c / tot, (c += l) / tot]);
}
function timedSpans(seg, n) {
  if (!seg?.length) return null;
  const end = seg[seg.length - 1][3], out = Array(n).fill(null);
  seg.forEach(([k, , t0, t1]) => { if (k < n && !out[k]) out[k] = [t0 / end, t1 / end]; });
  return out.every(Boolean) ? { w: out, end: end / 1000 } : null;
}
function startKaraoke() {
  const key = st.s + ':' + st.i;
  kara.els = $$(`.kv[data-v="${key}"]`).map((v) => $$('.w', v)).filter((l) => l.length);
  if (!st.r || !kara.els.length) return;
  const id = st.r + ':' + key, n = kara.els[0].length;
  if (kara.key !== id) {
    kara.key = id; kara.w = letterSpans(kara.els[0]); kara.end = 0;
    wordTimes(st.r, st.s).then((v) => { const t = timedSpans(v[+key.split(':')[1]]?.segments, n); if (t && kara.key === id) { kara.w = t.w; kara.end = WTIME[st.r] ? t.end : 0; } }).catch(() => {});
  }
  kara.last = -1;
  drawKaraoke();
  if (!kara.raf) kara.raf = requestAnimationFrame(karaoke);
}
function drawKaraoke() {
  const p = A();
  let f = 0;
  if (st.cont) { if (!st.tm) return; const { a, b } = st.tm[st.i]; f = (p.currentTime - a) / (b - a); }
  else if (!st.pre && p.duration) f = p.currentTime / (kara.end || p.duration);
  let cur = kara.w.findIndex(([, b]) => b > f); if (cur < 0) cur = kara.w.length - 1;
  for (const els of kara.els) els.forEach((el, k) => {
    const [a, b] = kara.w[k] || [0, 0], v = Math.max(0, Math.min(1, (f - a) / (b - a || 1)));
    if (el._p !== v) { el._p = v; el.style.setProperty('--p', (v * 100).toFixed(1) + '%'); }
  });
  if (cur !== kara.last) { // verset plus long que l'écran : le mot récité reste visible
    kara.last = cur;
    const box = $('#player .p-scene'), el = kara.els[0]?.[cur];
    if (st.open && box?.contains(el) && box.scrollHeight > box.clientHeight + 8) box.scrollTo({ top: el.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop - box.clientHeight * 0.4, behavior: 'smooth' });
  }
}
function karaoke() {
  kara.raf = 0;
  if (!st.r || st.pre || A().paused || kara.key !== `${st.r}:${st.s}:${st.i}` || !kara.els[0]?.[0]?.isConnected) return;
  drawKaraoke();
  kara.raf = requestAnimationFrame(karaoke);
}
const TJ_INFO = {
  h: ['Hamzat al-wasl', "Alif d'appui : il ne se prononce pas quand on enchaîne avec le mot d'avant."],
  s: ['Lettre muette', 'Écrite mais non prononcée.'],
  l: ['Lâm solaire', 'Le « l » de « al » ne se prononce pas : la lettre suivante est doublée.'],
  n: ['Madd naturel', 'Allonger la voyelle de 2 temps.'],
  p: ['Madd permis', "Voyelle longue suivie d'une hamza dans le mot suivant, ou d'un arrêt : 2, 4 ou 6 temps."],
  m: ['Madd lâzim', 'Allongement obligatoire de 6 temps.'],
  o: ['Madd wâjib', "Voyelle longue suivie d'une hamza dans le même mot : 4 à 5 temps."],
  q: ['Qalqala', 'Les lettres ق ط ب ج د sans voyelle se prononcent avec un léger rebond.'],
  c: ["Ikhfâ' shafawi", "Mîm sans voyelle devant un bâ' : prononcé caché, avec nasalisation."],
  f: ["Ikhfâ'", 'Noun sans voyelle ou tanwîn caché devant certaines lettres, avec nasalisation de 2 temps.'],
  w: ['Idghâm shafawi', 'Mîm sans voyelle fondu dans le mîm suivant, avec nasalisation.'],
  i: ['Iqlâb', "Noun sans voyelle ou tanwîn devant un bâ' : il devient un mîm, avec nasalisation."],
  a: ['Idghâm avec ghunna', 'Noun sans voyelle ou tanwîn fondu dans ي ن م و, avec nasalisation.'],
  u: ['Idghâm sans ghunna', 'Noun sans voyelle ou tanwîn fondu dans ل ou ر, sans nasalisation.'],
  d: ['Idghâm mutajânisayn', "Deux lettres du même point d'articulation : la première se fond dans la seconde."],
  b: ['Idghâm mutaqâribayn', "Deux lettres de points d'articulation proches : la première se fond dans la seconde."],
  g: ['Ghunna', 'Nasalisation de 2 temps sur le noun ou le mîm avec shadda.']
};
const wordAudio = new Audio();
// Fiche d'un mot : sens, phonétique, racine, lemme, règles de tajwid, écoute du mot.
async function renderWordSheet(s, i, k) {
  const a = (await getSurah(s))[i], w = verseWords(a, true).find((x) => x.k === k); // la fiche montre toujours les règles de tajwid
  if (!w) return;
  pushOv('sheet');
  const rules = [...w.rules];
  $('#layer').innerHTML = `<div class="scrim" data-act="close-sheet"></div>
    <section class="sheet vsheet wsheet hide-sb" role="dialog" aria-modal="true" aria-label="${T`Mot ${k + 1}`}" style="--tone:${surahTone(s)}">
      <span class="grab" aria-hidden="true"></span>
      <p class="vday-k">${NAMES_LATIN[s - 1]} · ${s}:${i + 1} · ${T`mot ${k + 1}`}</p>
      <p class="ws-ar" lang="ar" dir="rtl">${w.html}</p>
      <p class="ws-ph" id="ws-ph"></p>
      <dl class="ws-dl">
        <dt>${prefs.ui === 'en' ? T`Sens` : T`Sens (en anglais)`}</dt><dd id="ws-tr">…</dd>
        <dt>${T`Racine`}</dt><dd id="ws-root" lang="ar" dir="rtl">…</dd>
        <dt>${T`Forme de base`}</dt><dd id="ws-lem" lang="ar" dir="rtl">…</dd>
      </dl>
      ${rules.length ? `<p class="lbl">${T`Tajwid dans ce mot`}</p>${rules.map((r) => TJ_INFO[r] ? `<p class="ws-tj"><b class="tj-${r}">${T(TJ_INFO[r][0])}</b> ${T(TJ_INFO[r][1])}</p>` : '').join('')}` : ''}
      <div class="vs-grid ws-act">
        <button data-act="word-play" data-n="1" disabled>${I.play}<span>${T`Écouter le mot`}</span></button>
        <button data-act="word-play" data-n="3" disabled>${I.repeat}<span>${T`Répéter 3 fois`}</span></button>
      </div>
      <p class="credits">${T`Racines : Quranic Arabic Corpus (GPL). Sens, phonétique et voix du mot : quran.com.`}</p>
    </section>`;
  const set = (id, t) => { const el = $('#' + id); if (el) el.textContent = t; };
  getJSON(`words/${String(s).padStart(3, '0')}.json`).then((roots) => {
    const [root, lem] = roots[i]?.[k] || [];
    set('ws-root', root ? [...root].join(' ') : '—'); set('ws-lem', lem || '—');
  }).catch(() => { set('ws-root', '—'); set('ws-lem', '—'); });
  quranWords(s, i).then((ws) => {
    const qw = ws[k];
    if (!qw) throw new Error('mot');
    set('ws-tr', qw.translation?.text || '—'); set('ws-ph', qw.transliteration?.text || '');
    $$('#layer [data-act="word-play"]').forEach((b) => { b.dataset.src = 'https://audio.qurancdn.com/' + qw.audio_url; b.disabled = !qw.audio_url; });
  }).catch(() => set('ws-tr', T('Disponible avec une connexion.')));
}
function playWord(src, n) {
  A().pause();
  let left = n;
  wordAudio.onended = () => { if (--left > 0) { wordAudio.currentTime = 0; wordAudio.play().catch(() => {}); } };
  wordAudio.src = src; wordAudio.play().catch(() => toast(T('Audio indisponible. Vérifie ta connexion ou télécharge la sourate pour l’écouter hors-ligne.')));
}
const TJ_LEGEND = [['n', 'Madd'], ['o', 'Madd long'], ['g', 'Ghunna'], ['f', 'Ikhfa'], ['a', 'Idgham'], ['i', 'Iqlab'], ['q', 'Qalqala'], ['h', 'Muette']];

// Verset du jour : le même pour tout le monde ce jour-là, sans serveur.
function verseOfDay() {
  const d = new Date();
  const day = Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 86400000) + d.getFullYear() * 366;
  let g = (day * 2654435761) % 6236; // mélange simple et stable
  let s = 0;
  while (g >= VERSES[s]) { g -= VERSES[s]; s++; }
  return { s: s + 1, i: g };
}

// ---------- Lecture audio continue (everyayah.com : un fichier par verset) ----------
// Deux lecteurs en alternance : pendant qu'un verset joue, le suivant est déjà chargé, donc pas de coupure.
const players = [$('#audio'), new Audio()];
players[1].preload = 'auto';
// iPhone n'autorise un lecteur à démarrer seul (écran verrouillé) que s'il a été chargé pendant un toucher.
document.addEventListener('click', () => players.forEach((p) => p.load()), { once: true, capture: true });
let curP = 0;
// Les TV Samsung et LG n'ont qu'un décodeur : charger un deuxième son met le premier en pause.
const SOLO = /Tizen|Web0S|webOS/i.test(navigator.userAgent);
const A = () => players[curP];
const blobUrls = [null, null];
let preKey = null;
const st = { r: null, s: 1, i: 0, pre: false, rep: 1, repLeft: 1, verses: null, vs: 0, open: false, cont: false, tm: null };
const audioUrl = (r, s, a) => `https://everyayah.com/data/${RBY[r].folder}/${pad3(s)}${pad3(a)}.mp3`;
const keyOf = (pre, s, i) => `${st.r}:${pre ? 'b' : s + ':' + i}`;

// Adresse à lire : le fichier téléchargé s'il existe, sinon en ligne.
async function srcFor(u) {
  try {
    const hit = 'caches' in window && await caches.match(u);
    if (hit) return URL.createObjectURL(await hit.blob());
  } catch { /* cache illisible : on lit en ligne */ }
  return u;
}
function setSrc(k, src) {
  if (blobUrls[k]) URL.revokeObjectURL(blobUrls[k]);
  blobUrls[k] = src.startsWith('blob:') ? src : null;
  players[k].src = src;
}
const loadInto = async (k, u) => setSrc(k, await srcFor(u));
// ---------- Audio en continu (cdn.mp3quran.net : une sourate = un fichier, avec l'horaire de chaque verset) ----------
// files : adresse complète, ou chemin sur Internet Archive.
const fullUrl = (r, s) => { const f = RBY[r].files?.[s]; return f ? encodeURI(f.startsWith('http') ? f : `https://archive.org/download/${f}`) : `https://cdn.mp3quran.net/audio/${RBY[r].full}/${pad3(s)}.mp3`; };
// Certains récitateurs n'ont pas enregistré tout le Coran.
const hasSurah = (r, s) => (RBY[r].files ? !!RBY[r].files[s] : RBY[r].have ? RBY[r].have.includes(s) : true);
const surahCount = (r) => (RBY[r].files ? Object.keys(RBY[r].files).length : RBY[r].have ? RBY[r].have.length : 114);
// La sourate disponible la plus proche dans la direction dir (1 ou -1), ou 0 s'il n'y en a plus.
function nextAvail(r, s, dir) { for (let k = s + dir; k >= 1 && k <= 114; k += dir) if (hasSurah(r, k)) return k; return 0; }
const timingCache = new Map();
// Début et fin de chaque verset, en secondes ; null si le récitateur n'a pas d'horaires ou s'ils ne collent pas au texte.
function getTimings(r, s) {
  // Horaires calculés par l'app (reconnaissance vocale) : timings/<voix>/NNN.json, absent si la sourate n'a pas été validée.
  if (RBY[r].tdir) {
    const k = r + ':' + s;
    if (!timingCache.has(k)) timingCache.set(k, fetch(`${RBY[r].tdir}/${pad3(s)}.json`).then((res) => (res.ok ? res.json() : null))
      .then((j) => (j && j.starts.length === VERSES[s - 1] ? j.starts.map((a, i) => ({ a, b: j.starts[i + 1] ?? j.duration })) : null)));
    return timingCache.get(k).catch(() => null);
  }
  const id = RBY[r].read;
  if (!id) return Promise.resolve(null);
  const k = id + ':' + s;
  if (!timingCache.has(k)) {
    const p = fetch(`https://www.mp3quran.net/api/v3/ayat_timing?surah=${s}&read=${id}`)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('HTTP ' + res.status))))
      .then((j) => { const t = j.filter((x) => x.ayah >= 1).sort((a, b) => a.ayah - b.ayah).map((x) => ({ a: x.start_time / 1000, b: x.end_time / 1000 })); return t.length === VERSES[s - 1] ? t : null; });
    timingCache.set(k, p);
    p.catch(() => timingCache.delete(k));
  }
  return timingCache.get(k).catch(() => null);
}
// whole : audio en continu, activé par défaut (nouveau nom, pour ne pas reprendre l'ancien « cont: false » enregistré).
// En continu seulement si l'enregistrement complet existe ; une voix qui existe verset par verset mais sans horaires
// de versets (ni mp3quran ni calculés) est lue verset par verset, pour garder la synchro.
const contOn = (r) => (!!RBY[r].full || !!RBY[r].files) && (prefs.whole || !RBY[r].folder) && !(RBY[r].folder && !RBY[r].read && !RBY[r].tdir);
const dlKey = (r, s) => (contOn(r) ? `${r}:${s}:c` : `${r}:${s}`); // les deux formats audio se téléchargent séparément
// La vitesse est remise à zéro à chaque changement de source : on la réapplique.
const applyRate = () => players.forEach((p) => { p.defaultPlaybackRate = prefs.rate; p.playbackRate = prefs.rate; });
players.forEach((p) => p.addEventListener('loadedmetadata', applyRate));

function nextItem() {
  if (st.pre) return { pre: false, s: st.s, i: 0 };
  if (st.i + 1 < VERSES[st.s - 1]) return { pre: false, s: st.s, i: st.i + 1 };
  const s = prefs.chain && nextAvail(st.r, st.s, 1);
  return s ? { pre: hasBism(s), s, i: 0 } : null;
}
function preloadNext() {
  const n = nextItem();
  if (!n) { preKey = null; return; }
  const key = keyOf(n.pre, n.s, n.i);
  if (preKey === key) return;
  preKey = key;
  const k = 1 - curP, u = n.pre ? audioUrl(st.r, 1, 1) : audioUrl(st.r, n.s, n.i + 1);
  if (SOLO) { preKey = null; fetch(u, { mode: 'no-cors' }).catch(() => {}); return; } // le fichier attend dans le cache du navigateur
  loadInto(k, u).then(() => players[k].load());
}

async function startAyah() {
  const token = (startAyah.n = (startAyah.n || 0) + 1);
  const key = keyOf(st.pre, st.s, st.i);
  if (preKey === key) { A().pause(); curP = 1 - curP; preKey = null; }
  else { A().pause(); await loadInto(curP, st.pre ? audioUrl(st.r, 1, 1) : audioUrl(st.r, st.s, st.i + 1)); }
  if (token !== startAyah.n) return; // un autre verset a été demandé entre-temps
  try { A().currentTime = 0; } catch { /* pas encore chargé */ }
  A().play().catch(() => sync());
  last = { r: st.r, s: st.s, i: st.i };
  ls.set('nun.last', last);
  sync();
  updateMedia();
  preloadNext();
}

// Favoris (« récitateur:sourate ») et écoutés récemment, gardés sur l'appareil.
const favs = new Set(ls.get('nun.favs', []));
let recent = ls.get('nun.recent', []);
function pushRecent(r, s) {
  recent = [{ r, s }, ...recent.filter((x) => x.r !== r || x.s !== s)].slice(0, 12);
  ls.set('nun.recent', recent);
}

function play(r, s, i = 0) {
  r = RBY[r] ? r : voice();
  if (!hasSurah(r, clampSurah(s))) return toast(T`Cette sourate n'est pas disponible pour ce récitateur.`);
  st.r = r;
  st.s = clampSurah(s);
  pushRecent(st.r, st.s);
  st.i = Math.min(Math.max(0, i), VERSES[st.s - 1] - 1);
  st.pre = st.i === 0 && hasBism(st.s);
  st.repLeft = st.rep;
  const s0 = st.s;
  getSurah(s0).then((v) => { st.verses = v; st.vs = s0; sync(); }).catch(() => {});
  st.cont = contOn(st.r);
  st.tm = null;
  if (st.cont) startSurah(); else startAyah();
}

// Sourate suivante préparée d'avance : à la fin, elle doit partir sans rien attendre, sinon le téléphone verrouillé endort l'app pendant le silence.
let ready = null;
async function prepNext() {
  const { r } = st, s = prefs.chain && nextAvail(r, st.s, 1), key = r + ':' + s;
  if (!s || ready?.key === key) return;
  const [src, tm] = await Promise.all([srcFor(fullUrl(r, s)), getTimings(r, s)]);
  if (ready?.src.startsWith('blob:')) URL.revokeObjectURL(ready.src);
  ready = { key, src, tm };
}
async function startSurah() {
  const token = (startAyah.n = (startAyah.n || 0) + 1);
  const { r, s, i } = st;
  let tm;
  if (ready?.key === r + ':' + s) { ({ tm } = ready); setSrc(curP, ready.src); ready = null; } // aucun await ici
  else {
    players.forEach((p) => p.pause());
    [, tm] = await Promise.all([loadInto(curP, fullUrl(r, s)), getTimings(r, s)]);
    if (token !== startAyah.n) return; // une autre sourate a été demandée entre-temps
  }
  st.tm = tm;
  st.pre = !(i > 0 && tm) && hasBism(s);
  try { A().currentTime = i > 0 && tm ? tm[i].a : 0; } catch { /* pas encore chargé */ }
  A().play().catch(() => sync());
  last = { r, s, i: st.i };
  ls.set('nun.last', last);
  sync();
  updateMedia();
  prepNext();
}
// Suit le verset en cours dans l'enregistrement continu, et gère la répétition d'un verset.
function contTick(t) {
  const tm = st.tm;
  if (!tm) return;
  if (!st.pre && st.repLeft > 1 && t >= tm[st.i].b - 0.05) { st.repLeft--; A().currentTime = tm[st.i].a; return; }
  let idx = -1;
  while (idx + 1 < tm.length && tm[idx + 1].a <= t + 0.05) idx++;
  const pre = idx < 0 && hasBism(st.s);
  const i = Math.max(0, idx);
  if (pre === st.pre && i === st.i) return;
  if (i > st.i) { stats.verses++; saveStats(); }
  st.pre = pre; st.i = i; st.repLeft = st.rep;
  last = { r: st.r, s: st.s, i };
  ls.set('nun.last', last);
  sync();
  updateMedia();
}

// Précédent / suivant changent de sourate (comme des titres) ; « précédent » revient d'abord au début si on est déjà avancé.
function skipSurah(dir) {
  const cur = st.r ? st : last;
  if (!cur) return;
  if (!st.r) return play(cur.r, cur.s, cur.i);
  if (dir < 0 && (st.i > 0 || A().currentTime > 3)) return play(st.r, st.s, 0);
  const s = nextAvail(st.r, st.s, dir);
  if (s) play(st.r, s);
}
function goAyah(i) {
  if (!st.r) return;
  const n = VERSES[st.s - 1];
  if (st.cont) {
    if (i >= n && st.tm) { finishSurah(st.s); return nextSurah(); }
    if (st.tm) { A().currentTime = i < 0 ? 0 : st.tm[i].a; st.repLeft = st.rep; if (A().paused) A().play().catch(() => {}); return; }
    // Sans horaires de versets : précédent / suivant changent de sourate.
    if (i > st.i) return skipSurah(1);
    return skipSurah(-1);
  }
  if (i < 0) { st.i = 0; st.pre = hasBism(st.s); }
  else if (i >= n) { finishSurah(st.s); return nextSurah(); }
  else { st.i = i; st.pre = false; }
  st.repLeft = st.rep;
  startAyah();
}
function nextSurah() {
  const n = prefs.chain && nextAvail(st.r, st.s, 1);
  if (n) return play(st.r, n);
  A().pause();
  sync();
}
function toggle() {
  if (!st.r) { const l = last || { r: voice(), s: 1, i: 0 }; return play(l.r, l.s, l.i); }
  if (A().paused) A().play().catch(() => {}); else A().pause();
}

let lastT = 0;
players.forEach((p) => {
  p.addEventListener('ended', () => {
    if (p !== A()) return;
    if (st.cont) { stats.verses++; saveStats(); finishSurah(st.s); return nextSurah(); }
    if (!st.pre) { stats.verses++; saveStats(); }
    if (st.pre) { st.pre = false; return startAyah(); }
    if (st.repLeft > 1) { st.repLeft--; p.currentTime = 0; p.play().catch(() => {}); return; }
    goAyah(st.i + 1);
  });
  p.addEventListener('play', () => { if (p === A()) { sync(); startKaraoke(); } });
  p.addEventListener('pause', () => { if (p === A()) sync(); });
  p.addEventListener('timeupdate', () => {
    if (p !== A()) return;
    const t = p.currentTime;
    if (st.cont) contTick(t);
    if (!p.paused && t > lastT && t - lastT < 2) { stats.days[today()] = (stats.days[today()] || 0) + (t - lastT); }
    lastT = t;
    progress();
  });
  p.addEventListener('error', () => { if (p === A() && p.src) toast(T('Audio indisponible. Vérifie ta connexion ou télécharge la sourate pour l’écouter hors-ligne.')); });
});
let statsTimer = 0;
function saveStats() { clearTimeout(statsTimer); statsTimer = setTimeout(() => ls.set('nun.stats', stats), 1500); }
setInterval(saveStats, 15000);

function setRep() {
  const steps = [1, 3, 5, 10];
  st.rep = steps[(steps.indexOf(st.rep) + 1) % steps.length];
  st.repLeft = st.rep;
  toast(st.rep > 1 ? T`Chaque verset sera répété ${st.rep} fois.` : T('Répétition désactivée.'));
  sync();
}

function updateMedia() {
  if (!('mediaSession' in navigator) || !st.r) return;
  const r = RBY[st.r];
  const art = r.photo ? { src: new URL(r.photo, location.href).href, sizes: '512x512', type: 'image/webp' } : { src: new URL('icons/icon-512.png', location.href).href, sizes: '512x512', type: 'image/png' };
  navigator.mediaSession.metadata = new MediaMetadata({ title: st.cont && !st.tm ? NAMES_LATIN[st.s - 1] : T`${NAMES_LATIN[st.s - 1]} · verset ${st.i + 1}`, artist: r.name, album: 'Nūn', artwork: [art] });
}
if ('mediaSession' in navigator) {
  const ms = navigator.mediaSession;
  ms.setActionHandler('play', () => toggle());
  ms.setActionHandler('pause', () => A().pause());
  ms.setActionHandler('previoustrack', () => skipSurah(-1));
  ms.setActionHandler('nexttrack', () => skipSurah(1));
}

// ---------- Partage, copie, carte image ----------
const appUrl = (hash = '') => location.origin + location.pathname + hash;
async function copyText(t) {
  try { await navigator.clipboard.writeText(t); return true; } catch { /* hors https : méthode de secours */ }
  const ta = document.createElement('textarea');
  ta.value = t; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;opacity:0';
  document.body.append(ta); ta.select();
  const ok = document.execCommand('copy');
  ta.remove();
  return ok;
}
async function share(title, text, hash) {
  const url = appUrl(hash);
  if (navigator.share) {
    try { await navigator.share({ title, text, url }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  toast((await copyText(`${text}\n${url}`)) ? T('Lien copié : tu peux le coller où tu veux.') : url);
}

// Carte image d'un verset : 1080 × 1350 (publication), ou 1080 × 1920 (story) si le verset est long.
function wrap(ctx, text, maxW) {
  const words = text.split(' '); const lines = []; let line = '';
  for (const w of words) { const t = line ? line + ' ' + w : w; if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; }
  if (line) lines.push(line);
  return lines;
}
const AR_FONT = (px) => `${px}px 'Amiri Quran', Amiri, serif`;
const LAT_FONT = (px, w = 400) => `${w} ${px}px 'Bricolage Grotesque', sans-serif`;
// Choisit la plus grande taille de texte qui tient dans la hauteur donnée ; null si rien ne tient.
function cardLayout(ctx, v, W, avail) {
  for (let ar = 76; ar >= 34; ar -= 3) {
    const tr = Math.max(24, Math.min(38, Math.round(ar * 0.5)));
    ctx.font = AR_FONT(ar); const aL = wrap(ctx, v.ar, W - 230);
    ctx.font = LAT_FONT(tr); const tL = wrap(ctx, v.fr, W - 240);
    const h = aL.length * ar * 1.95 + 110 + tL.length * tr * 1.5;
    if (h <= avail) return { ar, tr, aL, tL, h };
  }
  return null;
}
async function drawCard(s, i) {
  return drawTextCard((await getSurah(s))[i], `سورة ${NAMES_AR[s - 1]}`, `${NAMES_LATIN[s - 1].toUpperCase()} · ${s}:${i + 1}`, surahTone(s));
}
async function drawTextCard(v, headAr, headLat, tone) {
  await Promise.all(["56px 'Amiri Quran'", '40px Amiri', "400 34px 'Bricolage Grotesque'", "700 30px 'Bricolage Grotesque'"].map((f) => document.fonts.load(f).catch(() => {})));
  const W = 1080, c = document.createElement('canvas'), ctx = c.getContext('2d');
  const TOP = 300, BOTTOM = 230;
  let H = 1350, L = cardLayout(ctx, v, W, H - TOP - BOTTOM);
  if (!L) { H = 1920; L = cardLayout(ctx, v, W, H - TOP - BOTTOM); }
  if (!L) { // verset très long : plus petite taille, traduction coupée proprement
    ctx.font = AR_FONT(34); const aL = wrap(ctx, v.ar, W - 230);
    if (aL.length > 14) { aL.length = 14; aL[13] = '… ' + aL[13]; } // hadith très long : l'arabe est coupé aussi
    ctx.font = LAT_FONT(24); const room = Math.max(2, Math.floor((H - TOP - BOTTOM - aL.length * 34 * 1.95 - 110) / 36));
    const tL = wrap(ctx, v.fr, W - 240); if (tL.length > room) { tL.length = room; tL[room - 1] = tL[room - 1].replace(/\s*\S*$/, ' …'); }
    L = { ar: 34, tr: 24, aL, tL, h: aL.length * 34 * 1.95 + 110 + tL.length * 36 };
  }
  c.width = W; c.height = H;
  // Fond : couleur de la sourate, lumière douce en haut
  const g = ctx.createLinearGradient(0, 0, W * 0.35, H);
  g.addColorStop(0, tone); g.addColorStop(1, '#0d0a08');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W * 0.5, 0, 0, W * 0.5, 0, 900);
  glow.addColorStop(0, 'rgba(255,220,180,.22)'); glow.addColorStop(1, 'rgba(255,220,180,0)');
  ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  // En-tête : sourate en arabe, puis référence latine espacée
  ctx.direction = 'rtl'; ctx.fillStyle = 'rgba(255,240,226,.82)'; ctx.font = '44px Amiri, serif';
  ctx.fillText(headAr, W / 2, 150);
  ctx.direction = 'ltr'; ctx.fillStyle = '#f2b37a'; ctx.font = LAT_FONT(24, 700);
  ctx.letterSpacing = '4px'; ctx.fillText(headLat, W / 2, 200); ctx.letterSpacing = '0px';
  // Verset, centré verticalement dans la zone libre
  let y = TOP + (H - TOP - BOTTOM - L.h) / 2 + L.ar;
  ctx.direction = 'rtl'; ctx.fillStyle = '#fff6ec'; ctx.font = AR_FONT(L.ar);
  for (const l of L.aL) { ctx.fillText(l, W / 2, y); y += L.ar * 1.95; }
  // Séparateur : petit losange entre deux traits
  y += 55 - L.ar * 0.95;
  ctx.strokeStyle = 'rgba(242,179,122,.55)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(W / 2 - 70, y); ctx.lineTo(W / 2 - 14, y); ctx.moveTo(W / 2 + 14, y); ctx.lineTo(W / 2 + 70, y); ctx.stroke();
  ctx.fillStyle = '#f2b37a'; ctx.beginPath(); ctx.moveTo(W / 2, y - 7); ctx.lineTo(W / 2 + 7, y); ctx.lineTo(W / 2, y + 7); ctx.lineTo(W / 2 - 7, y); ctx.fill();
  y += 55 + L.tr;
  ctx.direction = 'ltr'; ctx.fillStyle = 'rgba(255,244,232,.82)'; ctx.font = LAT_FONT(L.tr);
  for (const l of L.tL) { ctx.fillText(l, W / 2, y); y += L.tr * 1.5; }
  // Pied : marque discrète
  ctx.fillStyle = 'rgba(255,244,232,.18)'; ctx.fillRect(W / 2 - 30, H - 150, 60, 2);
  ctx.fillStyle = 'rgba(255,244,232,.62)'; ctx.font = LAT_FONT(28, 800); ctx.letterSpacing = '10px';
  ctx.fillText('NŪN', W / 2 + 5, H - 95); ctx.letterSpacing = '0px';
  return c;
}
if (location.hostname === 'localhost') window.nunCard = async (s, i) => (await drawCard(s, i)).toDataURL('image/png'); // aperçu en test local
async function verseCard(s, i) { return saveCard(await drawCard(s, i), `nun-${s}-${i + 1}.png`, T('Image du verset enregistrée.')); }
async function saveCard(c, name, done) {
  const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
  const file = new File([blob], name, { type: 'image/png' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'Nūn' }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = file.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  toast(done);
}

function toggleMark(s, i) {
  const k = s + ':' + i;
  if (marks.has(k)) { marks.delete(k); toast(T('Marque-page retiré.')); } else { marks.add(k); toast(T('Verset marqué.')); }
  ls.set('nun.marks', [...marks]);
}

// ---------- Téléchargements hors-ligne ----------
async function download(r, s, btn) {
  const key = dlKey(r, s);
  if (downloaded.has(key)) return toast(T('Déjà disponible hors-ligne.'));
  if (!('caches' in window)) return toast(T('Le téléchargement n’est pas disponible ici (il faut une adresse https).'));
  const urls = [];
  if (contOn(r)) { urls.push(fullUrl(r, s)); getTimings(r, s); } // les horaires sont gardés par le service worker
  else {
    if (hasBism(s)) urls.push(audioUrl(r, 1, 1));
    for (let a = 1; a <= VERSES[s - 1]; a++) urls.push(audioUrl(r, s, a));
  }
  try {
    const cache = await caches.open('nun-audio');
    let done = 0;
    for (const u of urls) {
      if (!(await cache.match(u))) {
        const res = await fetch(u);
        if (!res.ok) throw new Error('HTTP ' + res.status);
        await cache.put(u, res);
      }
      done++;
      if (btn) btn.textContent = Math.round((done / urls.length) * 100) + '%';
    }
    await getSurah(s).catch(() => {});
    downloaded.add(key);
    ls.set('nun.dl', [...downloaded]);
    toast(T`${NAMES_LATIN[s - 1]} est disponible hors-ligne.`);
  } catch {
    toast(T('Téléchargement interrompu. Réessaie avec une connexion.'));
  }
  if (btn) { const on = downloaded.has(key); btn.classList.toggle('done', on); btn.innerHTML = on ? I.check : I.dl; }
}
async function clearDownloads() {
  if (!confirm(T('Supprimer toutes les sourates téléchargées de cet appareil ? Il faudra une connexion pour les réécouter.'))) return;
  if ('caches' in window) await caches.delete('nun-audio');
  downloaded.clear();
  ls.set('nun.dl', []);
  toast(T('Téléchargements supprimés.'));
  render();
}

// ---------- Vues ----------
const rev = (s) => (isMedinan(s) ? 'md' : 'mk');
const surahArt = (s) => `<span class="art ${rev(s)}" style="--tone:${surahTone(s)}" lang="ar" dir="rtl" aria-hidden="true">${NAMES_AR[s - 1]}</span>`;
const backBtn = (cls = 'icon-btn') => `<button class="${cls}" data-act="back" aria-label="${T`Retour`}">${I.back}</button>`;
const greeting = () => { const h = new Date().getHours(); return h >= 4 && h < 12 ? T`Bonjour,` : h >= 12 && h < 18 ? T`Bon après-midi,` : T`Bonsoir,`; };

// Rangée de pochettes (récents, favoris) : un appui lance la sourate avec ce récitateur.
const shelf = (title, items) => {
  const ok = items.filter((x) => RBY[x.r] && x.s >= 1 && x.s <= 114);
  return ok.length ? `<h2 class="sec">${title}</h2><div class="tiles hide-sb">${ok.map(({ r, s }) => `
    <button class="tile" data-act="play" data-r="${r}" data-s="${s}" aria-label="${T`Écouter ${NAMES_LATIN[s - 1]} par ${esc(RBY[r].name)}`}">${surahArt(s)}<b>${NAMES_LATIN[s - 1]}</b><small>${esc(RBY[r].short)}</small></button>`).join('')}</div>` : '';
};
// « Pays · Coran complet » ou « 105 sourates » quand le Coran n'est pas complet ; pays omis s'il n'est pas connu.
const rinfo = (r, tail) => [r.country && T(r.country), surahCount(r.id) < 114 ? T`${surahCount(r.id)} sourates` : tail].filter(Boolean).join(' · ');
// Le ciel : le soleil (la lune la nuit) à sa vraie place entre Fajr et Maghrib. Sans horaires : 6 h à 18 h.
function skyNow() {
  const P = prayer ? Object.fromEntries(PRAYERS.map(([k]) => [k, toMin(pt(k))])) : { Fajr: 360, Maghrib: 1080 };
  const m = nowMin(), f = P.Fajr, g = P.Maghrib, day = m >= f && m < g;
  const at = (x) => (day ? (x - f) / (g - f) : ((x - g + 1440) % 1440) / (1440 - g + f));
  return { day, d: at(m), ends: day ? ['Fajr', 'Maghrib'] : ['Maghrib', 'Fajr'], marks: !prayer ? [] : day ? [['Dhuhr', at(P.Dhuhr)], ['Asr', at(P.Asr)]] : [['Isha', at(P.Isha)]] };
}
function skyHtml(inner, cls = '') {
  const { day, d, ends, marks: mk } = skyNow(), R = 158, H = 177, cx = 195, cy = 210;
  const pos = (t) => [cx - R * Math.cos(Math.PI * t), cy - H * Math.sin(Math.PI * t)].map((x) => +x.toFixed(1));
  const [x, y] = pos(d), ph = !day ? 'nuit' : d < 0.16 || d > 0.8 ? 'or' : 'jour';
  const stars = day ? '' : [[40, 40], [92, 14], [150, 62], [228, 30], [262, 84], [318, 22], [352, 66], [120, 108], [300, 128], [20, 120], [205, 96], [370, 118]].map(([a, b], k) => `<circle cx="${a}" cy="${b}" r="${k % 3 ? 0.8 : 1.3}" class="star"/>`).join('');
  return `<div class="sky ${cls}" data-ph="${ph}" style="--sx:${x - cx};--sy:${cy - y}">
    <svg viewBox="0 0 390 236" aria-hidden="true">${stars}
      <path d="M${cx - R} ${cy}A${R} ${H} 0 0 1 ${cx + R} ${cy}" class="arc"/>
      ${mk.map(([l, t]) => { const [a, b] = pos(t), s = t > 0.62 ? 1 : t < 0.38 ? -1 : 0; return `<circle cx="${a}" cy="${b}" r="2.6" class="dot"/><text x="${a + s * 12}" y="${b - 9}" text-anchor="${s > 0 ? 'start' : s < 0 ? 'end' : 'middle'}">${l}</text>`; }).join('')}
      <circle cx="${x}" cy="${y}" r="15" class="sun"/>${day ? '' : `<circle cx="${x + 6}" cy="${y - 4}" r="13" class="bite"/>`}
      ${prayer ? `<text x="${cx - R}" y="${cy + 19}" text-anchor="middle">${ends[0]}</text><text x="${cx + R}" y="${cy + 19}" text-anchor="middle">${ends[1]}</text>` : ''}
    </svg><i class="horizon"></i><div class="sky-in">${inner}</div></div>`;
}
const ligne = (href, t, s, right = '') => `<a class="ligne" href="${href}"><span><b>${t}</b><small>${s}</small></span>${right}${I.fwd}</a>`;
// ---------- Ramadan : trente perles, une par juz ----------
const JUZ = ['1:1', '2:142', '2:253', '3:93', '4:24', '4:148', '5:82', '6:111', '7:88', '8:41', '9:93', '11:6', '12:53', '15:1', '17:1', '18:75', '21:1', '23:1', '25:21', '27:56', '29:46', '33:31', '36:28', '39:32', '41:47', '46:1', '51:31', '58:1', '67:1', '78:1'];
const juzPages = (j) => (j === 1 ? 21 : j === 30 ? 23 : 20); // mushaf de Médine, 604 pages
let juz = ls.get('nun.juz', { y: 0, l: [] }); // juz lus pendant ce Ramadan
const juzRead = (y) => new Set(juz.y === y ? juz.l : []);
const ramHead = ([day, y], sky) => {
  const read = juzRead(y);
  return `<h1 class="ram-t">${T`Ramadan, jour ${day}`}</h1>
    <p class="lead">${!sky ? T`Active les horaires de prière pour compter le temps jusqu'à l'iftar.` : sky.k === 'iftar' ? (sky.left <= 120 ? T`Encore un peu de patience.` : T`Qu'Allah accepte ton jeûne.`) : sky.left <= 240 ? T`Bon suhoor. Le Fajr est à ${sky.at}.` : T`Qu'Allah accepte ta journée.`}</p>
    <div class="trente" role="group" aria-label="${T`Juz lus`}">${JUZ.map((_, k) => `<button data-act="juz" data-v="${k + 1}" aria-pressed="${read.has(k + 1)}" class="${read.has(k + 1) ? 'on' : ''} ${k + 1 === day ? 'auj' : ''}" aria-label="${T`Juz ${k + 1}`}"></button>`).join('')}</div>
    <p class="lead sm">${T`Un juz par jour. Touche une perle quand tu l'as lu.`}</p>`;
};
const ramLines = ([day, y]) => {
  const read = juzRead(y), nx = JUZ.findIndex((_, k) => !read.has(k + 1)) + 1, late = JUZ.filter((_, k) => k + 1 < day && !read.has(k + 1)).length;
  const s = !nx ? T`Terminée. Qu'Allah l'accepte de toi.` : T`Juz ${nx}, ${juzPages(nx)} pages` + (late > 1 ? T` · ${late} juz à rattraper` : nx === day ? T` · aujourd'hui` : nx > day ? T` · en avance` : '');
  return ligne('#/lire/' + (JUZ[nx - 1] || '1:1').replace(':', '/'), T`Ta khatma`, s, `<span class="pct">${Math.round(read.size / 0.3)} %</span>`) + ligne('#/doua/iftar', T`Doua de l'iftar`, T`À dire au moment de rompre le jeûne`);
};
// ---------- Accueil TV : une scène. On choisit une voix et une sourate, la scène s'éclaire, OK lance ----------
const TV_SOURATES = [18, 36, 67, 55, 56, 1, 32, 112, 2, 12, 19, 78];
const tvs = { r: null, s: 18 };
const tvAt = () => (last && last.r === tvs.r && last.s === tvs.s ? last.i : 0); // on reprend où on s'était arrêté
function tvStage() {
  const r = RBY[tvs.r], s = tvs.s, i = tvAt(), ok = hasSurah(tvs.r, s);
  return `<div class="halo"></div>${portrait(r)}
    <div class="dit"><p class="cal" lang="ar" dir="rtl" aria-hidden="true">${NAMES_AR[s - 1]}</p>
      <h1>${NAMES_LATIN[s - 1]}</h1><p class="qui">${esc(r.name)}</p>
      <button class="tv-go" data-act="tv-play" ${ok ? '' : 'disabled'}>${I.play}${!ok ? T`Non disponible pour cette voix` : i ? T`Reprendre au verset ${i + 1}` : T`Écouter`}</button></div>`;
}
function tvHome() {
  if (!tvs.r) { tvs.r = voice(); tvs.s = last ? last.s : 18; }
  const ram = ramadan(), sky = nextSky(), vd = verseOfDay(), slot = isMorning() ? 'matin' : 'soir';
  const l = [...new Set([tvs.s, ...recent.map((x) => x.s), ...[...favs].map((k) => +k.split(':')[1]), ...TV_SOURATES])].slice(0, 16);
  return `<section class="scene-tv" id="tvstage" style="--tone:${RBY[tvs.r].tone}">${tvStage()}</section>
    <div class="rang voix hide-sb" role="group" aria-label="${T`Récitateurs`}">${RECITERS.filter((r) => r.photo).sort((x, y) => (y.id === tvs.r) - (x.id === tvs.r)).map((r) => `<button data-act="tv-play" data-r="${r.id}" class="${r.id === tvs.r ? 'on' : ''}">${portrait(r)}<b>${esc(r.short)}</b></button>`).join('')}</div>
    <div class="rang fil-s hide-sb" role="group" aria-label="${T`Sourates`}">${l.map((s) => `<button data-act="tv-play" data-s="${s}" class="${s === tvs.s ? 'on' : ''}"><span class="cal" lang="ar" dir="rtl" aria-hidden="true">${NAMES_AR[s - 1]}</span><b>${NAMES_LATIN[s - 1]}</b></button>`).join('')}<a href="#/recherche"><b>${T`Toutes les sourates`}</b></a></div>
    ${ram ? ramHead(ram, sky) : ''}
    <div class="lignes">${ram ? ramLines(ram) : ''}${prayer ? '' : `<button class="ligne" data-act="prayer-on"><span><b>${T`Horaires de prière`}</b><small>${T`Active-les : le soleil suivra le ciel de ta ville.`}</small></span><span class="am">${T`Activer`}</span></button>`}${ligne('#/adhkar', T(SLOTS[slot][1]), dhikrLeft(slot), perles(slot))}</div>
    <section class="vday" style="--tone:${surahTone(vd.s)}" aria-label="${T`Verset du jour`}"><p class="vday-k">${T`Verset du jour`}</p>
      <p class="vday-ar" lang="ar" dir="rtl" id="vday-ar">…</p><p class="vday-fr" id="vday-fr"></p><p class="vday-ref">${NAMES_LATIN[vd.s - 1]}, ${vd.s}:${vd.i + 1}</p>
      <div class="vday-act"><button class="btn-grad" data-act="playv" data-s="${vd.s}" data-i="${vd.i}">${I.play}${T`Écouter`}</button></div></section>`;
}
// La scène suit le bouton choisi à la télécommande (ou touché).
let tvTimer = 0;
function tvPick(b) {
  const { r, s } = b.dataset;
  if ((r || tvs.r) === tvs.r && (+s || tvs.s) === tvs.s) return;
  if (r) tvs.r = r; if (s) tvs.s = +s;
  clearTimeout(tvTimer); // la scène coûte cher à dessiner sur une TV : elle attend que la télécommande s'arrête
  tvTimer = setTimeout(() => { const box = $('#tvstage'); if (!box) return; keepFocus(box, tvStage()); box.style.setProperty('--tone', RBY[tvs.r].tone); }, 160);
  $$('.rang button').forEach((x) => x.classList.toggle('on', x.dataset.r ? x.dataset.r === tvs.r : +x.dataset.s === tvs.s));
}
document.addEventListener('focusin', (e) => { const b = e.target.closest('.rang button'); if (b) tvPick(b); });
function homeView() {
  if (prefs.tv) return tvHome();
  const cards = RECITERS.map((r, k) => `
    <a class="rcard ${k === 0 ? 'on' : ''}" href="#/recitateur/${r.id}" style="--tone:${r.tone}" aria-label="${T`Voir les sourates de ${esc(r.name)}`}">
      ${portrait(r)}<span class="meta"><b>${esc(r.name)}</b><small>${rinfo(r, T`Coran complet`)}</small></span>
    </a>`).join('');
  const vd = verseOfDay(), np = nextPrayer(), sky = nextSky(), ram = ramadan(), hd = hadithOfDay(), slot = isMorning() ? 'matin' : 'soir';
  return `
    ${skyHtml(prayer ? `<small>${ram ? sky.l : T`Prochaine prière` + (np.tomorrow ? T` · demain` : '')}</small><b>${ram ? '' : np.l + ' '}${sky.at}</b><small id="pleft" data-k="${sky.k}">${T`dans ${leftLabel(sky.left)}`}</small>` : '<span class="cal" lang="ar" dir="rtl">السلام عليكم</span>', 'bleed')}
    <header class="top over"><span class="logo only-phone">${I.logo}NŪN</span><span></span>
      <span class="acts"><button class="icon-btn" data-act="share-app" aria-label="${T`Partager l'app`}">${I.share}</button><button class="icon-btn" data-act="theme-cycle" aria-label="${T`Changer de thème`}">${I.moon}</button></span></header>
    ${ram ? ramHead(ram, sky) : `<h1 class="two">${greeting().replace(/,$/, '')}<br><span>${T`Quelle voix veux-tu écouter ?`}</span></h1>`}
    ${prayer ? `<section class="prow" aria-label="${T`Horaires de prière`}">${PRAYERS.map(([k, l]) => `<a href="#/profil" class="${k === np.k ? 'on' : ''}"><small>${l}</small>${pt(k)}</a>`).join('')}</section>` : ''}
    <div class="lignes">
      ${ram ? ramLines(ram) : ''}
      ${prayer ? '' : `<button class="ligne" data-act="prayer-on"><span><b>${T`Horaires de prière`}</b><small>${T`Active-les : le soleil suivra le ciel de ta ville.`}</small></span><span class="am">${T`Activer`}</span></button>`}
      ${ligne('#/adhkar', T(SLOTS[slot][1]), dhikrLeft(slot), perles(slot))}
    </div>
    <div class="row-head"><h2 class="sec">${T`Récitateurs`}</h2><a class="seeall" href="#/recitateurs">${T`Tout voir`}</a></div>
    <section aria-label="${T`Récitateurs`}"><div class="carousel hide-sb" id="car">${cards}</div></section>
    ${shelf(T`Écoutés récemment`, recent)}
    ${shelf(T`Tes favoris`, [...favs].reverse().map((k) => { const [r, s] = k.split(':'); return { r, s: +s }; }))}
    <section class="vday" style="--tone:${surahTone(vd.s)}" aria-label="${T`Verset du jour`}">
      <p class="vday-k">${T`Verset du jour`}</p>
      <p class="vday-ar" lang="ar" dir="rtl" id="vday-ar">…</p>
      <p class="vday-fr" id="vday-fr"></p>
      <p class="vday-ref">${NAMES_LATIN[vd.s - 1]}, ${vd.s}:${vd.i + 1}</p>
      <div class="vday-act">
        <button class="btn-grad" data-act="playv" data-s="${vd.s}" data-i="${vd.i}">${I.play}${T`Écouter`}</button>
        <button class="icon-btn" data-act="card" data-s="${vd.s}" data-i="${vd.i}" aria-label="${T`Image`}">${I.image}</button>
        <button class="icon-btn" data-act="verse" data-s="${vd.s}" data-i="${vd.i}" aria-label="${T`Plus d'actions`}">${I.share}</button>
      </div>
    </section>
    <a class="hday" href="${hUrl('nawawi', hd, 1)}"><span class="vday-k">${T`Hadith du jour`}</span>
      <span class="hq" id="hday-tr">${hTitle('nawawi', hd)}</span><small>${T`An-Nawawi`}, ${T`hadith ${hd}`}${I.fwd}</small></a>`;
}

function surahRows(r, q) {
  const needle = (q || '').trim().toLowerCase();
  const rows = [];
  for (let n = 1; n <= 114; n++) {
    const latin = NAMES_LATIN[n - 1], ar = NAMES_AR[n - 1];
    if (needle && !latin.toLowerCase().includes(needle) && String(n) !== needle && !ar.includes(q.trim())) continue;
    const on = st.r === r && st.s === n;
    if (!hasSurah(r, n)) { rows.push(`<li class="off"><span class="srow"><span class="n">${n}</span><span class="t"><b>${latin}</b><small>${T`Non disponible pour cette voix`}</small></span><span class="ar" lang="ar" dir="rtl">${ar}</span></span></li>`); continue; }
    const done = downloaded.has(dlKey(r, n));
    rows.push(`<li>
      <button class="srow ${on ? 'on' : ''}" data-act="play" data-r="${r}" data-s="${n}" aria-label="${T`Écouter ${latin}, sourate ${n}`}">
        <span class="n">${n}</span><span class="t"><b>${latin}</b><small>${T`${VERSES[n - 1]} versets`}</small></span><span class="ar" lang="ar" dir="rtl">${ar}</span>
      </button>
      ${RBY[r].nodl ? '' : `<button class="dl ${done ? 'done' : ''}" data-act="dl" data-r="${r}" data-s="${n}" aria-label="${done ? T`Disponible hors-ligne` : T`Télécharger ${latin}`}">${done ? I.check : I.dl}</button>`}
    </li>`);
  }
  return rows.length ? rows.join('') : `<li class="empty">${T`Aucune sourate ne correspond.`}</li>`;
}

function reciterView(id) {
  const r = RBY[id] || RECITERS[0];
  const fol = prefs.followed.includes(r.id);
  return `
    <div class="rhero" style="--tone:${r.tone}">${portrait(r)}<span class="fade"></span>
      <div class="hero-bar">${backBtn('glass-btn')}<span style="display:flex;gap:8px"><button class="glass-btn" data-act="share-reciter" data-r="${r.id}" aria-label="${T`Partager ce récitateur`}">${I.share}</button><button class="glass-btn" data-act="theme-cycle" aria-label="${T`Changer de thème`}">${I.moon}</button></span></div>
      <div class="meta"><span class="ar" lang="ar" dir="rtl">${r.ar}</span><b>${esc(r.name)}</b><small>${rinfo(r, r.riwaya || 'Hafs')}</small></div>
    </div>
    <div class="actions">
      <button class="btn-grad" data-act="play" data-r="${r.id}" data-s="${nextAvail(r.id, 0, 1)}">${I.play}${T`Tout écouter`}</button>
      <button class="btn-line" data-act="follow" data-r="${r.id}" aria-pressed="${fol}">${fol ? T`Suivi` : T`Suivre`}</button>
    </div>
    <div class="rlist-head"><h2>${T`Toutes les sourates`}</h2><span class="muted" style="font-size:13px">${T`${surahCount(r.id)} sourates`}</span></div>
    <label class="field">${I.search}<span class="sr">${T`Chercher une sourate`}</span><input id="q" type="search" placeholder="${T`Nom ou numéro de sourate`}" autocomplete="off" data-r="${r.id}"></label>
    <ul class="list" id="slist">${surahRows(r.id, '')}</ul>`;
}

const rtile = (r) => `<a class="rtile" href="#/recitateur/${r.id}" style="--tone:${r.tone}" data-name="${esc((r.name + ' ' + r.short + ' ' + r.ar).toLowerCase())}">
    ${portrait(r)}<span class="meta"><b>${esc(r.name)}</b><small>${rinfo(r, T`Coran complet`)}</small></span></a>`;
function recitersView() {
  const mine = prefs.followed.map((id) => RBY[id]).filter(Boolean);
  return `
    <div class="top">${backBtn()}<span></span></div>
    <h1 class="two">${T`Récitateurs`}<br><span>${T`${RECITERS.length} voix`}</span></h1>
    <label class="field" style="margin-top:20px">${I.search}<span class="sr">${T`Chercher une voix`}</span><input id="rq" type="search" placeholder="${T`Nom du récitateur`}" autocomplete="off"></label>
    ${mine.length ? `<h2 class="sec rsec">${T`Tes voix`}</h2><div class="rgrid">${mine.map(rtile).join('')}</div>` : ''}
    <h2 class="sec rsec">${T`Toutes les voix`}</h2>
    <div class="rgrid" id="rall">${[...RECITERS].sort((a, b) => a.name.localeCompare(b.name, 'fr', { sensitivity: 'base' })).map(rtile).join('')}</div>
    <p class="empty" id="rnone" hidden>${T`Aucune voix ne correspond.`}</p>`;
}
// ---------- Adhkars (Hisn al-Muslim) ----------
// Texte local (adhkar-data.js) : disponible hors-ligne ; seul l'audio vient de hisnmuslim.com.
const SLOTS = { matin: [27, 'Adhkars du matin', 'أذكار الصباح'], soir: [27, 'Adhkars du soir', 'أذكار المساء'], priere: [25, 'Après la prière', 'أذكار بعد الصلاة'] };
const LL = (x) => x[prefs.ui === 'en' ? 1 : 0]; // contenu [français, anglais]
const slotName = (slot) => (DOUA[slot] ? LL(DOUA[slot].t) : T(SLOTS[slot][1]));
const HISN = 'https://www.hisnmuslim.com/audio/ar/';
const getAdhkar = (slot) => DOUA[slot] ? DOUA[slot].l.map((x) => {
  const r = x.ref && ADHKAR_DATA[27].find((y) => y.id === x.ref); // déjà dans les adhkars : même texte
  return r ? { id: slot + ':' + r.id, n: r.n, ar: r.ar, ph: r.ph, tr: prefs.ui === 'en' ? r.en : ADHKAR_FR[r.id], q: T`Avant de dormir`, audio: `${HISN}${r.id}.mp3` }
    : { id: slot + ':' + x.id, n: x.n, ar: x.ar, ph: x.ph, tr: prefs.ui === 'en' ? x.en : x.fr, q: LL(x.q), audio: x.a ? `${HISN}${x.a}.mp3` : '' };
}) : ADHKAR_DATA[SLOTS[slot][0]].filter((x) => slot === 'priere' || !MOMENT[x.id] || MOMENT[x.id] === slot[0]).map((x) => {
  const soir = slot === 'soir' && x.soir; // au soir, les mots changent ; l'enregistrement, lui, dit la version du matin
  return { id: slot + ':' + x.id, n: x.n, ar: soir ? x.soir : x.ar, ph: soir ? x.soirPh : x.ph, tr: prefs.ui === 'en' ? (soir && SOIR_EN[x.id]) || x.en : (soir && SOIR_FR[x.id]) || ADHKAR_FR[x.id] || x.en, audio: soir ? '' : `https://www.hisnmuslim.com/audio/ar/${x.id}.mp3` };
});
// Compteurs du jour : remis à zéro chaque jour.
let dhikrDay = ls.get('nun.dhikr', { d: '', c: {} });
const dhikrCount = (id) => (dhikrDay.d === today() ? dhikrDay.c[id] || 0 : 0);
function addDhikr(id, n) {
  if (dhikrDay.d !== today()) dhikrDay = { d: today(), c: {} };
  dhikrDay.c[id] = Math.min(n, (dhikrDay.c[id] || 0) + 1);
  ls.set('nun.dhikr', dhikrDay);
  return dhikrDay.c[id];
}
// Le matin jusqu'à l'Asr, puis le soir : la carte de l'accueil le dit.
const isMorning = () => { const m = nowMin(); return prayer ? m < toMin(pt('Asr')) && m >= toMin(pt('Fajr')) - 60 : m >= 240 && m < 900; };
const dhikrAudio = new Audio();
const dhikrDone = (slot) => { const l = getAdhkar(slot); return [l.filter((x) => dhikrCount(x.id) >= x.n).length, l.length]; };
const dhikrLeft = (slot) => { const [d, n] = dhikrDone(slot), h = dhikrDay.d === today() && dhikrDay.t?.[slot]; return d >= n ? (h ? T`Terminés à ${h}` : T`Terminés`) : d ? T`Il t'en reste ${n - d} sur ${n}` : T`${n} invocations`; };
const perles = (slot) => { const [d, n] = dhikrDone(slot), k = d >= n ? 8 : Math.floor((d / n) * 8); return `<span class="perles" aria-hidden="true">${Array.from({ length: 8 }, (_, i) => `<i class="${i < k ? 'on' : ''}"></i>`).join('')}</span>`; };
const dsHtml = (slot) => `<section class="ds" data-act="dhikr" aria-label="${slotName(slot)}"></section>`;
function adhkarView(slot) {
  if (SLOTS[slot]) return dsHtml(slot);
  const now = isMorning() ? 'matin' : 'soir', other = now === 'matin' ? 'soir' : 'matin', [d, n] = dhikrDone(now);
  return `${skyHtml(`<span class="cal" lang="ar" dir="rtl">${SLOTS[now][2]}</span>`, 'bleed')}
    <header class="top over">${backBtn()}<span></span></header>
    <h1 class="two">${T(SLOTS[now][1])}<br><span>${dhikrLeft(now)}</span></h1>
    <a class="btn-grad big" href="#/adhkar/${now}">${I.play}${d >= n ? T`Recommencer` : d ? T`Reprendre` : T`Commencer`}</a>
    <div class="lignes">${[other, 'priere'].map((k) => ligne('#/adhkar/' + k, T(SLOTS[k][1]), dhikrLeft(k), perles(k))).join('')}</div>
    <p class="credits">${T`Arabe, anglais et audio : Hisn al-Muslim (hisnmuslim.com). Phonétique et traduction française proposées par Nūn.`}</p>`;
}
// Séance : une invocation par écran. Toucher n'importe où fait glisser une perle ; à la fin du compte, on passe à la suivante.
const ds = { slot: '', list: [], j: 0, lock: false };
function fillAdhkar(slot) {
  if (!$('.ds')) return;
  ds.slot = slot; ds.list = getAdhkar(slot); ds.lock = false;
  if (ds.list.every((x) => dhikrCount(x.id) >= x.n)) resetDhikr(slot); // déjà terminés : on recommence du début
  ds.j = ds.list.findIndex((x) => dhikrCount(x.id) < x.n);
  drawDhikr();
}
function resetDhikr(slot) { if (dhikrDay.d === today()) Object.keys(dhikrDay.c).forEach((k) => { if (k.startsWith(slot + ':')) delete dhikrDay.c[k]; }); ls.set('nun.dhikr', dhikrDay); }
function drawDhikr() {
  const box = $('.ds'), x = ds.list[ds.j];
  if (!box) return;
  const ticks = `<div class="ds-ticks" aria-hidden="true">${ds.list.map((y, k) => `<i class="${k === ds.j ? 'cur' : dhikrCount(y.id) >= y.n ? 'on' : ''}"></i>`).join('')}</div>`;
  const bar = (mid, right) => `<div class="ds-bar"><button class="icon-btn" data-act="back" aria-label="${T`Fermer`}">${I.close}</button><span>${mid}</span>${right}</div>`;
  if (!x) {
    const left = ds.list.filter((y) => dhikrCount(y.id) < y.n).length;
    box.innerHTML = `${ticks}${bar('', '<span class="icon-btn"></span>')}<div class="ds-end"><span class="perle"></span><h1>${left ? T`Il t'en reste ${left}` : slotName(ds.slot)}</h1><p>${left ? T`Tu peux les finir maintenant ou plus tard.` : T`Terminés. Qu'Allah les accepte de toi.`}</p>
      <button class="btn-grad big" data-act="${left ? 'dhikr-first' : 'back'}">${left ? T`Reprendre` : T`Fermer`}</button></div>`;
    return;
  }
  const k = dhikrCount(x.id), z = x.ar.length;
  box.innerHTML = `${ticks}${bar(T`${ds.j + 1} sur ${ds.list.length}`, x.audio ? `<button class="icon-btn" data-act="dhikr-play" data-src="${x.audio}" aria-label="${T`Écouter`}">${I.sound}</button>` : '<span class="icon-btn"></span>')}
    ${x.q ? `<p class="ds-q">${esc(x.q)}</p>` : ''}
    <div class="ds-txt" data-len="${z < 60 ? 's' : z < 130 ? 'm' : z < 260 ? 'l' : 'xl'}"><div>
      <p class="ds-ar" lang="ar" dir="rtl">${esc(x.ar)}</p><p class="ds-ph">${esc(x.ph)}</p>${prefs.tr ? `<p class="ds-tr">${esc(x.tr)}</p>` : ''}</div></div>
    ${x.n > 1 ? `<svg class="fil" aria-hidden="true"></svg>` : ''}
    <div class="ds-foot"><button class="icon-btn" data-act="dhikr-nav" data-v="-1" aria-label="${T`Invocation précédente`}" ${ds.j ? '' : 'disabled'}>${I.back}</button>
      ${x.n > 1 ? `<button class="ds-n" data-act="dhikr" aria-label="${T`Compter`}"><b aria-live="polite">${k}</b><small>${T`sur ${x.n}`}</small></button>` : `<button class="ds-n one" data-act="dhikr" aria-label="${T`Compter`}"><span class="perle ${k ? 'on' : ''}"></span><small>${T`Touche pour continuer`}</small></button>`}
      <button class="icon-btn" data-act="dhikr-nav" data-v="1" aria-label="${T`Invocation suivante`}">${I.fwd}</button></div>`;
  drawFil(k);
  fitDhikr();
}
// Réduit le texte juste assez pour qu'il tienne ; en dessous d'une taille lisible, seul ce texte défile.
function fitDhikr() {
  const t = $('.ds-txt');
  for (let z = 1; t && z > 0.72; z -= 0.04) { t.style.setProperty('--z', z.toFixed(2)); if (t.scrollHeight <= t.clientHeight + 1) break; }
}
// Le fil de perles : celles déjà dites ont glissé à gauche. done peut être fractionnaire pendant le glissement.
function drawFil(done) {
  const el = $('.fil'), x = ds.list[ds.j];
  if (!el || !x) return;
  const w = el.clientWidth, big = w > 700, r = big ? 20 : 15, gap = big ? 70 : 44, sag = big ? 60 : 30, step = r * 2.06, base = 26 + sag, h = base + r + 4;
  const Y = (px) => base - sag * ((px - w / 2) / (w / 2)) ** 2;
  let out = '', line = '';
  for (let px = -10; px <= w + 10; px += 10) line += (line ? 'L' : 'M') + px + ' ' + Y(px).toFixed(1);
  for (let k = 0; k < x.n; k++) {
    // u : 0 à droite du vide, 1 à gauche ; la perle qui glisse traverse le vide.
    const u = Math.max(0, Math.min(1, done - k)), px = u >= 1 ? w / 2 - gap - (done - 1 - k) * step : u <= 0 ? w / 2 + gap + (k - done) * step : w / 2 + gap - u * 2 * gap;
    if (px > -r && px < w + r) out += `<circle cx="${px.toFixed(1)}" cy="${Y(px).toFixed(1)}" r="${r}" fill="url(#${u > 0.5 ? 'p-on' : 'p-off'})"/>`;
  }
  el.setAttribute('viewBox', `0 0 ${w} ${h}`); el.style.height = h + 'px';
  el.innerHTML = `<defs>${['on', 'off'].map((c) => `<radialGradient id="p-${c}" cx=".36" cy=".3" r=".8"><stop offset="0" class="s1-${c}"/><stop offset=".48" class="s2-${c}"/><stop offset="1" class="s3-${c}"/></radialGradient>`).join('')}</defs><path d="${line}" class="cord"/>${out}`;
}
function tapDhikr() {
  const x = ds.list[ds.j];
  if (!x || ds.lock) return;
  const from = dhikrCount(x.id);
  if (from >= x.n) return goDhikr(1);
  const k = addDhikr(x.id, x.n), end = k >= x.n, t0 = performance.now(), j = ds.j;
  const b = $('.ds-n b'); if (b) b.textContent = k; else $('.ds-n .perle')?.classList.add('on');
  if (navigator.vibrate) navigator.vibrate(end ? [20, 40, 20] : 8);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const tick = (t) => { if (ds.j !== j || dhikrCount(x.id) !== k) return; const u = calm ? 1 : Math.min(1, (t - t0) / 260); drawFil(from + 1 - (1 - Math.max(0, u)) ** 3); if (u < 1) requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  if (!end) return;
  ds.lock = true;
  if (ds.list.every((y) => dhikrCount(y.id) >= y.n)) { dhikrDay.t = { ...dhikrDay.t, [ds.slot]: new Date().toTimeString().slice(0, 5) }; ls.set('nun.dhikr', dhikrDay); }
  setTimeout(() => { ds.lock = false; if (ds.j === j && $('.ds')) goDhikr(1); }, x.n > 1 ? 650 : 380);
}
function goDhikr(dir) {
  if (ds.lock) return;
  dhikrAudio.pause();
  ds.j = Math.max(0, Math.min(ds.list.length, ds.j + dir));
  drawDhikr();
  $('.ds')?.animate?.([{ opacity: 0.2 }, { opacity: 1 }], { duration: 220 });
}
window.addEventListener('resize', () => { if ($('.ds') && ds.list[ds.j]) { drawFil(dhikrCount(ds.list[ds.j].id)); fitDhikr(); } });
function douaView(k) {
  if (DOUA[k]) return dsHtml(k);
  return `<div class="top">${backBtn()}<span></span></div>
    <h1 class="two">${T`Doua`}<br><span>${T`pour chaque moment`}</span></h1>
    <div class="lignes">${Object.entries(DOUA).map(([m, { t, ar, l }]) => ligne('#/doua/' + m, LL(t), l.length > 1 ? T`${l.length} invocations` : T`1 invocation`, `<span class="lcal" lang="ar" dir="rtl">${ar}</span>`)).join('')}</div>
    <p class="credits">${T`Arabe et audio : Hisn al-Muslim (hisnmuslim.com). Français : HadeethEnc.com quand l'invocation y figure, sinon traduction de Nūn comparée à la Citadelle du Musulman. Phonétique : Nūn.`}</p>`;
}
// ---------- Les 99 noms : un nom par écran ----------
const nm = { i: ls.get('nun.nom', 0) };
const sBar = (mid, right = '<span class="icon-btn"></span>') => `<div class="ds-bar"><button class="icon-btn" data-act="back" aria-label="${T`Fermer`}">${I.close}</button><span>${mid}</span>${right}</div>`;
function drawNom(drag) {
  const box = $('.nom'), x = NOMS[nm.i] || NOMS[nm.i = 0], n = nm.i + 1;
  if (!box) return;
  ls.set('nun.nom', nm.i);
  const html = `${sBar(T`${n} sur 99`)}
    <div class="nomc"><p class="nomar" lang="ar" dir="rtl" data-len="${x.ar.length > 20 ? 'l' : ''}">${x.ar}</p><h1>${esc(x.tl)}</h1><p class="nomfr">${esc(LL(x.m))}</p><p class="nomx">${esc(LL(x.x))}</p></div>
    <div class="nomv"><small>${x.k === 1 ? T`Le nom n'est pas tel quel dans le Coran, mais son sens y est` : x.k === 2 ? T`Ce nom n'est pas dans le Coran sous cette forme. Il vient de la liste rapportée par At-Tirmidhî.` : x.k === 3 ? T`Ce nom n'est pas dans le Coran sous cette forme. Il vient de la Sunna.` : T`Dans le Coran`}</small>
      ${x.v.map((r) => { const [s, v] = r.split(':'), t = NVERS[r]; return `<a href="#/lire/${s}/${v}" class="${t[0].length > 170 ? 'long' : ''}"><span lang="ar" dir="rtl">${t[0]}</span><em>${esc(prefs.ui === 'en' ? t[2] : t[1])}</em><i>${NAMES_LATIN[s - 1]}, ${r}${I.fwd}</i></a>`; }).join('')}</div>
    <div class="nomf"><button class="icon-btn" data-act="nom" data-v="-1" aria-label="${T`Nom précédent`}" ${nm.i ? '' : 'disabled'}>${I.back}</button><input type="range" id="nomr" min="1" max="99" value="${n}" aria-label="${T`Choisir un nom`}" aria-valuetext="${esc(x.tl)}" style="--p:${nm.i / 0.98}%"><button class="icon-btn" data-act="nom" data-v="1" aria-label="${T`Nom suivant`}" ${n < 99 ? '' : 'disabled'}>${I.fwd}</button></div>`;
  if (!drag) return void (box.innerHTML = html);
  // Pendant le glissement, le curseur reste en place : on ne remplace que ce qui est au-dessus.
  const t = document.createElement('div');
  t.innerHTML = html;
  [0, 1, 2].forEach((k) => box.children[k].replaceWith(t.children[0]));
  const r = $('#nomr');
  r.style.setProperty('--p', nm.i / 0.98 + '%');
  r.setAttribute('aria-valuetext', x.tl);
  $$('.nomf button').forEach((b, k) => { b.disabled = k ? n === 99 : n === 1; });
}
function goNom(i, drag) {
  nm.i = Math.max(0, Math.min(98, i));
  drawNom(drag);
  $('.nomc')?.animate?.([{ opacity: 0.1 }, { opacity: 1 }], { duration: 320 });
}
// ---------- Qibla ----------
// Cap vers la Kaaba (21.4225 N, 39.8262 E) par le grand cercle, en degrés depuis le nord.
function qiblaFrom(lat, lon) {
  const r = Math.PI / 180, a = lat * r, b = 21.4225 * r, d = (39.8262 - lon) * r;
  return (Math.atan2(Math.sin(d), Math.cos(a) * Math.tan(b) - Math.sin(a) * Math.cos(d)) / r + 360) % 360;
}
const qb = { h: null, on: false };
const sideOf = (x) => ((x + 540) % 360) - 180; // écart entre -180 et 180
// shortcut: nord magnétique (déclinaison ignorée, 1 à 3° en Europe et au Maghreb), à corriger si l'app vise des pays où elle dépasse 5°.
function onCompass(e) {
  const c = e.webkitCompassHeading;
  if (c == null && !(e.absolute && e.alpha != null)) return;
  const turn = screen.orientation?.angle ?? window.orientation ?? 0, h = ((c != null ? c : 360 - e.alpha) + turn + 360) % 360;
  const first = qb.h == null;
  qb.h = first ? h : (qb.h + sideOf(h - qb.h) * 0.25 + 360) % 360; // lissage : les capteurs tremblent
  if (first) drawQibla(); else moveQibla();
}
const COMPASS = ['deviceorientationabsolute', 'deviceorientation'];
function startCompass() { if (!qb.on) { qb.on = true; COMPASS.forEach((n) => window.addEventListener(n, onCompass)); } }
function stopCompass() { if (qb.on) { qb.on = false; COMPASS.forEach((n) => window.removeEventListener(n, onCompass)); } qb.h = null; qb.ok = false; }
const askCompass = () => matchMedia('(pointer: coarse)').matches && window.DeviceOrientationEvent?.requestPermission; // iPhone et certains navigateurs : la boussole se demande au toucher
function roseSvg(q) {
  const t = (a, r) => [170 + r * Math.sin(a * Math.PI / 180), 170 - r * Math.cos(a * Math.PI / 180)].map((v) => v.toFixed(1)), [sx, sy] = t(q, 138);
  let g = '';
  for (let a = 0; a < 360; a += 5) { const [x, y] = t(a, 138), [z, w] = t(a, 138 - (a % 90 ? (a % 30 ? 5 : 9) : 14)); g += `<path d="M${x} ${y}L${z} ${w}" class="${a % 30 ? 'q-t' : 'q-T'}"/>`; }
  g += (prefs.ui === 'en' ? 'NESW' : 'NESO').split('').map((l, i) => { const [x, y] = t(i * 90, 108); return `<text x="${x}" y="${+y + 5}" text-anchor="middle">${l}</text>`; }).join('');
  return `<svg viewBox="-20 -20 380 380" aria-hidden="true"><defs><radialGradient id="hal"><stop offset="0" stop-color="#ffb066" stop-opacity=".8"/><stop offset="1" stop-color="#ffb066" stop-opacity="0"/></radialGradient></defs>
    <path d="M170 10l7 13h-14z" class="q-top"/><g class="rose">${g}<circle cx="${sx}" cy="${sy}" r="74" fill="url(#hal)" class="q-hal"/><circle cx="${sx}" cy="${sy}" r="16" class="q-sun"/></g>
    <g transform="translate(170 170)" class="kaaba"><path d="M-25 -21h50v44h-50z"/><path d="M-25 -9h50M-25 -4h50"/></g></svg>`;
}
function drawQibla() {
  const box = $('.qib');
  if (!box) return;
  const q = prayer && qiblaFrom(+prayer.lat, +prayer.lon), live = qb.h != null;
  box.innerHTML = `${sBar(T`Qibla`)}<div class="qwrap">${roseSvg(q || 0)}</div><div class="qtxt">${!prayer ? `<h1>${T`Où es-tu ?`}</h1><p>${T`Nūn a besoin de ta position pour trouver la direction. Elle est arrondie et sert seulement aux horaires et à la direction.`}</p><button class="btn-grad big" data-act="prayer-on">${T`Donner ma position`}</button>`
    : `<h1 id="qh" aria-live="polite">${T`${Math.round(q)}° depuis le nord`}</h1><p id="qp">${live ? T`Tiens le téléphone à plat, loin du métal. Boussole imprécise ? Dessine un 8 dans l'air.` : askCompass() ? T`Ton téléphone demande ton accord pour utiliser la boussole.` : T`Ouvre cette page sur ton téléphone : la boussole te guidera.`}</p>${!live && askCompass() ? `<button class="btn-grad big" data-act="compass">${T`Activer la boussole`}</button>` : ''}`}</div>`;
  moveQibla();
}
function moveQibla() {
  const box = $('.qib');
  if (!box) return stopCompass();
  if (!prayer) return box.style.setProperty('--g', 0.1);
  const q = qiblaFrom(+prayer.lat, +prayer.lon), live = qb.h != null, d = live ? sideOf(q - qb.h) : 180, ok = Math.abs(d) <= (qb.ok ? 6 : 4); // sort un peu plus tard qu'il n'entre : pas de clignotement
  box.style.setProperty('--h', live ? -qb.h : 0);
  box.style.setProperty('--g', live ? (0.06 + 0.94 * Math.max(0, 1 - Math.abs(d) / 90) ** 2).toFixed(3) : 0.3);
  if (ok && !qb.ok && navigator.vibrate) navigator.vibrate([20, 40, 20]);
  qb.ok = ok;
  box.classList.toggle('ok', ok);
  const t = ok ? T`Tu es face à la Kaaba` : d > 0 ? T`Tourne de ${Math.round(d)}° vers la droite` : T`Tourne de ${Math.round(-d)}° vers la gauche`, el = $('#qh');
  if (live && el && el.textContent !== t) el.textContent = t;
}
// ---------- Apprendre ----------
let learnt = ls.get('nun.lecons', []);
const lc = { id: '', i: 0, pick: -1 };
const nextLec = () => LECONS.find((l) => !learnt.includes(l.id));
const qDefs = `<defs><radialGradient id="q-halo"><stop offset=".2" stop-color="#ffb066" stop-opacity=".5"/><stop offset="1" stop-color="#ffb066" stop-opacity="0"/></radialGradient>${['on', 'off'].map((c) => `<radialGradient id="q-${c}" cx=".36" cy=".3" r=".8"><stop offset="0" class="s1-${c}"/><stop offset=".48" class="s2-${c}"/><stop offset="1" class="s3-${c}"/></radialGradient>`).join('')}</defs>`;
// Un fil de perles qui passe par les points p = [x, y, état] ; état : 2 faite, 1 en cours, 0 à venir.
const filPerles = (p, w, h, r = 14) => `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true">${qDefs}<path d="${p.map(([x, y], i) => (i ? `C${p[i - 1][0]} ${(p[i - 1][1] + y) / 2} ${x} ${(p[i - 1][1] + y) / 2} ${x} ${y}` : `M${x} ${y}`)).join('')}" class="cord"/>${p.map(([x, y, e]) => `${e === 1 ? `<circle cx="${x}" cy="${y}" r="${r * 3.7}" fill="url(#q-halo)"/>` : ''}<circle cx="${x}" cy="${y}" r="${e === 1 ? r * 1.42 : r}" fill="url(#q-${e ? 'on' : 'off'})"/>`).join('')}</svg>`;
function learnView(id) {
  if (LECONS.some((l) => l.id === id)) return '<section class="ds lecon"></section>';
  const nx = nextLec(), H = 88, pts = LECONS.map((l, i) => [+(34 + 20 * Math.sin(i * 1.15)).toFixed(1), 40 + i * H, learnt.includes(l.id) ? 2 : l === nx ? 1 : 0]);
  return `<div class="top">${backBtn()}<span></span></div>
    <h1 class="two">${T`Apprendre`}<br><span>${T`ta religion, pas à pas`}</span></h1>
    <p class="lead">${nx ? T`Les bases : ${learnt.length} sur ${LECONS.length}` : T`Les bases sont terminées. Qu'Allah t'accorde une science utile.`}</p>
    <div class="chemin" style="height:${LECONS.length * H}px">${filPerles(pts, 68, LECONS.length * H)}${LECONS.map((l, i) => `<a href="#/apprendre/${l.id}" style="top:${pts[i][1]}px" class="${['off', 'now', ''][pts[i][2]]}"><span><b>${esc(LL(l.t))}</b><small>${pts[i][2] === 2 ? T`Terminée` : pts[i][2] ? T`À suivre` : esc(LL(l.s))}</small></span>${I.fwd}</a>`).join('')}</div>
    <p class="credits">${T`Leçons écrites par Nūn, uniquement à partir des versets et des hadiths cités. Pour une question personnelle, demande à une personne de science.`}</p>`;
}
const srcOf = ([k, a, b]) => k === 'v' ? [`#/lire/${a}/${b}`, `${NAMES_LATIN[a - 1]}, ${a}:${b}`] : k === 'h' ? [hUrl('nawawi', a, 1), T`Hadith ${a} d'An-Nawawi`] : [hUrl('bukhari', 757, 10), T`Hadith ${757} d'Al-Bukhari`];
function drawLec(id) {
  const box = $('.lecon'), l = LECONS.find((x) => x.id === (id || lc.id));
  if (!box || !l) return;
  if (lc.id !== l.id) Object.assign(lc, { id: l.id, i: 0, pick: -1 }); // revenir d'un verset cité reprend où l'on était
  const n = l.p.length + l.q.length, x = l.p[lc.i], q = l.q[lc.i - l.p.length], src = (s, t = srcOf(s)[1]) => `<a class="src" href="${srcOf(s)[0]}">${t}${I.fwd}</a>`;
  const ticks = `<div class="ds-ticks" aria-hidden="true">${Array.from({ length: n }, (_, k) => `<i class="${k < lc.i ? 'on' : k === lc.i ? 'cur' : ''}"></i>`).join('')}</div>`;
  if (!x && !q) {
    if (!learnt.includes(l.id)) ls.set('nun.lecons', learnt = [...learnt, l.id]);
    const nx = nextLec();
    box.innerHTML = `${ticks}${sBar('')}<div class="ds-end"><span class="perle"></span><h1>${esc(LL(l.t))}</h1><p>${nx ? T`Leçon terminée.` : T`Les bases sont terminées. Qu'Allah t'accorde une science utile.`}</p>
      ${nx ? `<button class="btn-grad big" data-act="lec-next" data-v="${nx.id}">${T`Leçon suivante`}</button>` : ''}<button class="${nx ? 'btn-line' : 'btn-grad big'}" data-act="back">${T`Fermer`}</button></div>`;
    lc.id = '';
    return;
  }
  const won = q && lc.pick === q.ok;
  box.innerHTML = `${ticks}${sBar(x ? esc(LL(l.t)) : T`Question`)}<div class="lec"><div>${x ? `<p class="mk">${esc(LL(x.k))}</p><p class="lar" lang="ar" dir="rtl">${x.ar}</p><h1>${esc(LL(x.t))}</h1><p>${esc(LL(x.x))}</p>${src(x.src)}`
    : `<h1 class="q">${esc(LL(q.q))}</h1><div class="rep">${q.r.map((r, k) => `<button data-act="lec-rep" data-v="${k}" class="${lc.pick === k ? (won ? 'ok' : 'no') : ''}" ${won ? 'disabled' : ''}>${esc(LL(r))}${lc.pick === k ? `<small>${won ? esc(LL(q.why)) : T`Pas tout à fait. Essaie encore.`}</small>` : ''}</button>`).join('')}</div>${src(q.src, T`Relire la source`)}`}</div></div>
    <div class="lnext"><button class="icon-btn" data-act="lec" data-v="-1" aria-label="${T`Précédent`}" ${lc.i ? '' : 'disabled'}>${I.back}</button><button class="btn-grad big" data-act="lec" data-v="1" ${q && !won ? 'disabled' : ''}>${q ? T`Terminer` : T`Continuer`}</button></div>`;
}
function goLec(dir) {
  const l = LECONS.find((x) => x.id === lc.id), q = l && l.q[lc.i - l.p.length];
  if (!l || (dir > 0 && q && lc.pick !== q.ok)) return;
  lc.i = Math.max(0, lc.i + dir); lc.pick = -1;
  drawLec();
  $('.lecon')?.animate?.([{ opacity: 0.2 }, { opacity: 1 }], { duration: 220 });
}
// Les séances plein écran partagent les mêmes gestes : avancer ou reculer d'un pas.
const stepDs = (dir) => ($('.nom') ? goNom(nm.i + dir) : $('.lecon') ? goLec(dir) : $('.qib') ? null : goDhikr(dir));
// ---------- Hadiths (fawazahmed0/hadith-api, domaine public) ----------
const HB = 'https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions';
const HCOLS = { nawawi: ['Les 40 hadiths de an-Nawawi', 'الأربعون النووية'], bukhari: ['Sahih al-Bukhari', 'صحيح البخاري'], muslim: ['Sahih Muslim', 'صحيح مسلم'] };
const hlang = () => (prefs.ui === 'en' ? 'eng' : 'fra');
const jsonCache = new Map();
const getJSON = (url) => {
  if (!jsonCache.has(url)) { const p = fetch(url).then((r) => (r.ok ? r.json() : Promise.reject(new Error('HTTP ' + r.status)))); jsonCache.set(url, p); p.catch(() => jsonCache.delete(url)); }
  return jsonCache.get(url);
};
const hBooks = () => getJSON('hadith-books.json');
const hclean = (t) => String(t || '').replace(/<br\s*\/?>/gi, ' ').replace(/\s+/g, ' ').trim(); // la source contient parfois des <br>
const hmem = new Map(); // c:n -> hadith affiché, pour les favoris et les images
function hSection(c, sec) {
  return Promise.all([getJSON(`${HB}/ara-${c}/sections/${sec}.min.json`), getJSON(`${HB}/${hlang()}-${c}/sections/${sec}.min.json`)]).then(([a, t]) => {
    const tr = new Map(t.hadiths.map((h) => [h.hadithnumber, hclean(h.text)]));
    return a.hadiths.filter((h) => h.text || tr.get(h.hadithnumber)).map((h) => ({ c, n: h.hadithnumber, ar: hclean(h.text), tr: tr.get(h.hadithnumber) || '' }));
  });
}
let hfav = ls.get('nun.hfav', []);
const isHfav = (c, n) => hfav.some((h) => h.c === c && h.n === n);
const hTitle = (c, n) => (c === 'nawawi' ? esc(NAWAWI[n - 1][prefs.ui === 'en' ? 1 : 0].replace("'", '’')) : T`Hadith ${n}`);
const hName = { nawawi: 'An-Nawawi', bukhari: 'Al-Bukhari', muslim: 'Muslim' };
const hUrl = (c, n, sec = '') => `#/hadiths/${c}/${sec}-${n}`; // sans livre connu, la page le retrouve par le numéro
const hBook = (b, c, sec) => { const k = b[c].findIndex(([x]) => x === +sec); return k < 0 ? '' : prefs.ui === 'en' ? b[c][k][1].trim() : LIVRES[c][k]; };
// Le livre d'un hadith : le plus petit intervalle qui contient son numéro.
const hFind = (b, c, n) => (c === 'nawawi' ? 1 : b[c].filter(([, , f, l]) => n >= f && n <= l).sort((x, y) => x[3] - x[2] - (y[3] - y[2]))[0]?.[0]);
// Sépare la chaîne de transmission des paroles rapportées, seulement quand le texte est sans ambiguïté (une seule citation).
function hSplit(t) {
  const q = t.match(/^([^«“]*)[«“]\s*([^«»“”]+?)\s*[»”]([^«“]*)$/) || t.match(/^([^"]*)"\s*([^"]+?)\s*"([^"]*)$/);
  if (q && q[2].length > q[1].length * 0.4) return [q[1].trim(), q[2], q[3].replace(/^[\s.‏]+/, '').trim()];
  const m = /[«“"]/.test(t) ? null : t.match(/^(.{8,260}?\(ﷺ\)[^:]{0,30}:\s*)(.+)$/s) || t.match(/^(.{8,420}?صلى الله عليه و ?سلم[^:]{0,24}:\s*)(.+)$/s);
  return m && !/\(ﷺ\)|صلى الله عليه/.test(m[2]) ? [m[1].trim(), m[2].trim(), ''] : ['', t, ''];
}
const hRow = (h, sec) => `<a class="srow" href="${hUrl(h.c, h.n, sec)}"><span class="n">${h.n}</span><span class="t"><b>${h.c === 'nawawi' ? hTitle(h.c, h.n) : hName[h.c]}</b><small>${esc(hSplit(h.tr || h.ar)[1].slice(0, 110))}</small></span>${I.fwd}</a>`;
const livre = (c) => `<a class="livre ${c}" href="#/hadiths/${c}"><span class="tranche"><span lang="ar" dir="rtl">${HCOLS[c][1].replace(' ', '<br>')}</span><i></i></span></a>`;
function hadithsView(c, sec) {
  const top = (right = '<span></span>') => `<div class="top">${backBtn()}${right}</div>`;
  if (c === 'favoris') return `${top()}<h1 class="two">${T`Tes favoris`}<br><span>${(hfav.length ? T`${hfav.length} hadith(s)` : T`Aucun pour l'instant`)}</span></h1>
    <div class="hbooks">${hfav.length ? [...hfav].reverse().map((h) => hRow(h)).join('') : `<p class="empty">${T`Touche le cœur d'un hadith pour le garder ici.`}</p>`}</div>`;
  if (HCOLS[c]) {
    if (sec) return `<article class="hread" id="hread" data-c="${c}" data-ref="${esc(sec)}"><p class="spin">${T`Chargement…`}</p></article>`;
    const head = `${top()}<h1 class="two">${hName[c]}<br><span>${esc(T(HCOLS[c][0]))}</span></h1>`;
    if (c === 'nawawi') return `${head}<div class="hbooks">${NAWAWI.map((_, k) => `<a class="srow" href="${hUrl('nawawi', k + 1, 1)}"><span class="n">${k + 1}</span><span class="t"><b>${hTitle('nawawi', k + 1)}</b></span>${I.fwd}</a>`).join('')}</div>`;
    return `${head}<form class="hsearch" id="hform" role="search"><label class="field">${I.search}<input id="hq" type="search" placeholder="${T`Chercher un mot dans ce recueil`}" aria-label="${T`Chercher un mot dans ce recueil`}" enterkeyhint="search"></label></form>
      <div id="hlist" data-c="${c}"><p class="spin">${T`Chargement…`}</p></div>`;
  }
  const hd = hadithOfDay(), hl = ls.get('nun.hlast', null);
  return `${top()}
    <a class="hday first" href="${hUrl('nawawi', hd, 1)}"><span class="vday-k">${T`Hadith du jour`}</span><span class="hq" id="hday-tr">${hTitle('nawawi', hd)}</span><small>${T`An-Nawawi`}, ${T`hadith ${hd}`}${I.fwd}</small></a>
    <div class="etagere">${['nawawi', 'bukhari', 'muslim'].map(livre).join('')}</div>
    <div class="plaques" aria-hidden="true">${[['nawawi', T`${42} hadiths`], ['bukhari', T`${97} livres`], ['muslim', T`${56} livres`]].map(([k, t]) => `<a href="#/hadiths/${k}" tabindex="-1"><b>${hName[k]}${I.fwd}</b>${t}</a>`).join('')}</div>
    <div class="lignes">${hl ? ligne(hUrl(hl.c, hl.n, hl.sec), T`Reprendre`, `${hName[hl.c]}, ${T`hadith ${hl.n}`}`) : ''}${ligne('#/hadiths/favoris', T`Tes favoris`, (hfav.length ? T`${hfav.length} hadith(s)` : T`Aucun pour l'instant`))}</div>
    <p class="credits">Hadith API (fawazahmed0), ${T`domaine public`}. ${T`Titres proposés par Nūn.`}</p>`;
}
const hFail = (box) => { if (box.isConnected) box.innerHTML = `<p class="empty">${T`Les hadiths demandent une connexion la première fois.`}</p>`; };
function fillHadiths() {
  if ($('#hread')) return fillHadith();
  if ($('#hday-tr')) return fillHadithOfDay();
  const box = $('#hlist');
  if (!box) return;
  const { c } = box.dataset;
  hBooks().then((b) => {
    if (box.isConnected) box.innerHTML = `<div class="hbooks">${b[c].map(([k, , f, l]) => `<a class="srow" href="#/hadiths/${c}/${k}-${f}"><span class="n">${k}</span><span class="t"><b>${esc(hBook(b, c, k).replace("'", '’'))}</b><small>${T`Hadiths ${f} à ${l}`}</small></span>${I.fwd}</a>`).join('')}</div>`;
  }).catch(() => hFail(box));
  $('#hform').onsubmit = (e) => { e.preventDefault(); hSearch(c, $('#hq').value); };
}
// Un hadith par page.
async function fillHadith() {
  const box = $('#hread'), { c, ref } = box.dataset, [s0, n0] = ref.split('-');
  const back = `<div class="top">${backBtn()}`;
  try {
    const b = await hBooks(), sec = +s0 || hFind(b, c, +n0), l = await hSection(c, sec);
    if (!box.isConnected) return;
    const k = Math.max(0, l.findIndex((x) => x.n === +n0)), h = l[k], nx = l[k + 1], pv = l[k - 1], on = isHfav(c, h.n);
    hmem.set(c + ':' + h.n, h); ls.set('nun.hlast', { c, sec, n: h.n });
    const [nar, said, src] = hSplit(h.tr), aq = nar && h.ar.match(/^([^"]*:\s*)"\s*([^"]+?)\s*"/), [anar, asaid] = aq ? [aq[1], aq[2]] : nar ? hSplit(h.ar) : ['', h.ar], cut = nar && said.search(/[.!?](\s|$)/) + 1, lead = cut > 0 && cut < 190 ? cut : nar && said.length < 190 ? said.length : 0;
    box.innerHTML = `${back}<span class="muted">${hName[c]}, ${T`${k + 1} sur ${l.length}`}</span><span class="acts"><button class="icon-btn" data-act="hfav" data-c="${c}" data-n="${h.n}" aria-pressed="${on}" aria-label="${T`Ajouter aux favoris`}">${I.heart}</button></span></div>
      <div class="hbody"><h1 class="two">${hTitle(c, h.n)}${c === 'nawawi' ? '' : `<br><span>${esc(hBook(b, c, sec))}</span>`}</h1>
        ${h.ar ? `<p class="h-ar ${asaid.length > 230 ? 'long' : ''}" lang="ar" dir="rtl">${esc(asaid)}</p>` : ''}
        ${nar ? `<p class="h-nar">${esc(nar)}</p>` : ''}
        ${lead ? `<p class="h-lead">${esc(said.slice(0, lead))}</p>` : ''}${said.length > lead ? `<p class="h-txt">${esc(said.slice(lead).trim())}</p>` : ''}
        ${src ? `<p class="h-nar">${esc(src)}</p>` : ''}
        ${anar ? `<details class="credits"><summary>${T`Texte arabe complet`}</summary><p class="h-ar long" lang="ar" dir="rtl">${esc(h.ar)}</p></details>` : ''}</div>
      <nav class="hnav">${pv ? `<a class="icon-btn" data-act="hgo" href="${hUrl(c, pv.n, sec)}" aria-label="${T`Hadith précédent`}">${I.back}</a>` : ''}
        <span class="t">${nx ? `<small>${T`Suivant`}</small><b>${hTitle(c, nx.n)}</b>` : `<b>${T`Dernier hadith`}</b>`}</span>
        ${h.ar ? `<button class="icon-btn" data-act="hcard" data-c="${c}" data-n="${h.n}" aria-label="${T`Image`}">${I.image}</button>` : ''}
        ${nx ? `<a class="round amber" data-act="hgo" href="${hUrl(c, nx.n, sec)}" aria-label="${T`Hadith suivant`}">${I.fwd}</a>` : ''}</nav>`;
  } catch { if (box.isConnected) box.innerHTML = `${back}</div><p class="empty">${T`Les hadiths demandent une connexion la première fois.`}</p>`; }
}
const fold = (x) => x.normalize('NFD').replace(/[̀-ًͯ-ْٰ]/g, '').toLowerCase();
async function hSearch(c, q) {
  const box = $('#hlist'); q = fold(q.trim());
  if (!q || q.length < 2) return fillHadiths();
  box.innerHTML = `<p class="spin">${T`Recherche dans tout le recueil…`}</p>`;
  try {
    const ar = /[؀-ۿ]/.test(q), ed = await getJSON(`${HB}/${ar ? 'ara' : hlang()}-${c}.min.json`);
    const hits = ed.hadiths.filter((h) => h.text && fold(h.text).includes(q)).slice(0, 50);
    if (!box.isConnected) return;
    box.innerHTML = hits.length ? `<p class="hd-count">${T`${hits.length === 50 ? '50+' : hits.length} résultat(s)`}</p>` + `<div class="hbooks">${hits.map((h) => hRow({ c, n: h.hadithnumber, ar: '', tr: hclean(h.text) })).join('')}</div>` : `<p class="empty">${T`Aucun hadith trouvé.`}</p>`;
  } catch { if (box.isConnected) box.innerHTML = `<p class="empty">${T`Les hadiths demandent une connexion la première fois.`}</p>`; }
}
// Hadith du jour : un des 42 hadiths d'an-Nawawi, le même pour tout le monde ce jour-là.
const hadithOfDay = () => (Math.floor(Date.parse(today()) / 86400000) % 42) + 1;
// La première phrase des paroles rapportées, si elle se lit d'un coup ; sinon le titre reste.
function fillHadithOfDay() {
  hSection('nawawi', 1).then((l) => {
    const h = l.find((x) => x.n === hadithOfDay()), el = $('#hday-tr'), [nar, said] = h ? hSplit(h.tr) : [];
    const cut = nar ? said.search(/[.!?](\s|$)/) : -1, t = cut > 0 ? said.slice(0, cut) : said;
    if (el && nar && t.length < 190) el.textContent = prefs.ui === 'en' ? `“${t}”` : `« ${t} »`;
  }).catch(() => {});
}
// Chaque entrée a son image, dessinée en grand puis réduite à la largeur de la colonne.
function plusView() {
  const nx = nextLec(), cal = (t) => `<span class="vcal" lang="ar" dir="rtl">${t}</span>`, arc = Array.from({ length: 11 }, (_, k) => [20 + k * 32, 214 + 46 * (1 - ((k - 5) / 5) ** 2), k < 6 ? 2 : 0]);
  const it = [
    ['apprendre', T`Apprendre`, nx ? T`Les bases, pas à pas` : T`Les bases, terminées`, `<div class="v-lec">${filPerles([[70, 262, 2], [150, 214, 2], [236, 150, 1], [300, 84, 0], [338, 26, 0]], 360, 300, 19)}</div>`],
    ['adhkar', T`Adhkars`, T`Matin, soir et après la prière`, skyHtml(`<span class="cal" lang="ar" dir="rtl">${SLOTS[isMorning() ? 'matin' : 'soir'][2]}</span>`)],
    ['doua', T`Doua`, T`Pour chaque moment de la vie`, `<div class="v-doua">${cal('الدعاء')}${filPerles(arc, 360, 300, 15)}</div>`],
    ['noms', T`Les 99 noms`, T`Un nom, son sens, ses versets`, `<div class="v-nom">${cal('الرَّحْمٰن')}</div>`],
    ['hadiths', T`Hadiths`, T`An-Nawawi, Al-Bukhari et Muslim`, `<div class="etagere">${['nawawi', 'bukhari', 'muslim'].map((c) => livre(c).replace(/^<a/, '<span').replace(/<\/a>$/, '</span>').replace(/ href="[^"]*"/, '')).join('')}</div>`],
    ['qibla', T`Qibla`, T`La direction de la prière`, `<div class="v-qib ok">${roseSvg(32)}</div>`]];
  return `
    <h1 class="two">${T`Plus`}<br><span>${T`pour le cœur et l'esprit`}</span></h1>
    <div class="scenes">${it.map(([h, t, s, v]) => `<a class="scene" href="#/${h}"><span class="vig" aria-hidden="true">${v.replace(/<div/g, '<span').replace(/<\/div>/g, '</span>')}</span><b>${t}${I.fwd}</b><small>${s}</small></a>`).join('')}</div>`;
}
function searchView() {
  return `
    <div class="top">${backBtn()}<span></span></div>
    <h1 class="two">${T`Rechercher`}<br><span>${T`une sourate ou une voix`}</span></h1>
    <label class="field" style="margin-top:20px">${I.search}<span class="sr">${T`Recherche`}</span><input id="q" type="search" placeholder="Al-Kahf, 36, Alafasy…" autocomplete="off" data-r="${voice()}"></label>
    <div class="voices hide-sb" id="qvoices">${voiceChips('')}</div>
    <div id="qtext"></div>
    <p class="muted" style="font-size:13px;margin:18px 0 0">${T`Les sourates sont lues avec la voix que tu écoutes : ${esc(RBY[voice()].name)}.`}</p>
    <ul class="list" id="slist">${surahRows(voice(), '')}</ul>`;
}
function voiceChips(q) {
  const needle = q.trim().toLowerCase();
  return RECITERS.filter((r) => !needle || r.name.toLowerCase().includes(needle)).map((r) => `
    <a class="voice" href="#/recitateur/${r.id}"><span class="av" style="--tone:${r.tone}">${r.photo ? `<img src="${r.photo}" alt="">` : ''}</span>${esc(r.short)}</a>`).join('');
}

function readView(arg, verse) {
  const n = clampSurah(+arg || (st.r ? st.s : last ? last.s : 1));
  return `<div class="read-wrap">
    <div class="read-top">
      ${backBtn()}
      <div class="c"><b>${NAMES_LATIN[n - 1]}</b><small id="rmeta">${T`Sourate ${n} · ${VERSES[n - 1]} versets`}</small></div>
      <button class="icon-btn" data-act="sheet" aria-label="${T`Réglages de lecture`}">${I.sliders}</button>
    </div>
    <div class="seg" role="radiogroup" aria-label="${T`Affichage du texte`}">
      ${[[false, 'Verset par verset'], [true, 'Texte continu']].map(([v, l]) => `<button role="radio" aria-checked="${prefs.flow === v}" data-act="set" data-k="flow" data-v="${v}">${T(l)}</button>`).join('')}
    </div>
    <div id="rbody" data-s="${n}" data-goto="${verse ? +verse - 1 : ''}"><p class="spin">${T`Chargement du texte…`}</p></div>
    <button class="btn-line done-btn" data-act="khatm" data-s="${n}" aria-pressed="${khatm.has(n)}">${khatm.has(n) ? `${I.check}${T`Sourate terminée`}` : T`Marquer comme terminée`}</button>
    <nav class="pager" aria-label="${T`Sourates voisines`}">
      ${n > 1 ? `<a class="btn-line" href="#/lire/${n - 1}">${I.back}${NAMES_LATIN[n - 2]}</a>` : '<span></span>'}
      ${n < 114 ? `<a class="btn-line" href="#/lire/${n + 1}">${NAMES_LATIN[n]}${I.fwd}</a>` : ''}
    </nav></div>`;
}

function fillRead() {
  const box = $('#rbody');
  if (!box) return;
  const n = +box.dataset.s;
  getSurah(n).then((v) => {
    if (!box.isConnected) return;
    const style = `font-family:${FONTS[prefs.font][0]};font-size:${prefs.size}px;line-height:${SPACING[prefs.spacing][1]}`;
    const cur = st.r && st.s === n && prefs.follow && !st.pre ? st.i : -1;
    liveVerse.on = null;
    $('#rmeta').textContent = T`Sourate ${n} · page ${v[0].page} · juz' ${v[0].juz}`;
    const head = `<h1 class="two rt">${NAMES_LATIN[n - 1]}<br><span lang="ar" dir="rtl" class="ar">سورة ${NAMES_AR[n - 1]}</span></h1>
      ${hasBism(n) ? `<p class="bism-line ar" lang="ar" dir="rtl">${BISM}</p>` : ''}
      ${prefs.tajwid ? `<p class="tj-legend">${TJ_LEGEND.map(([c, l]) => `<span><i class="tj-${c}">●</i>${T(l)}</span>`).join('')}</p>` : ''}`;
    if (prefs.flow) {
      box.innerHTML = `${head}<p class="flow" lang="ar" dir="rtl" style="${style}">${v.map((a, i) => `<button class="fv ${i === cur ? 'on' : ''}" data-i="${i}" data-act="verse" data-s="${n}" aria-label="${T`Verset ${i + 1}`}"><span class="arv">${arHtml(a)}</span><span class="fn" aria-hidden="true">${i + 1}</span></button>`).join(' ')}</p>
        ${prefs.ph ? `<p class="flow-fr flow-ph">${v.map((a, i) => `<span><b>${i + 1}</b> ${esc(a.ph)}</span>`).join(' ')}</p>` : ''}
        ${prefs.tr ? `<p class="flow-fr">${v.map((a, i) => `<span><b>${i + 1}</b> ${esc(a.fr)}</span>`).join(' ')}</p>` : ''}`;
    } else {
      box.innerHTML = `${head}<ol class="vlist ${cur >= 0 ? 'follow' : ''}">${v.map((a, i) => `<li class="${i === cur ? 'on' : ''}" data-i="${i}">
          <div class="vhead"><button data-act="playv" data-s="${n}" data-i="${i}" aria-label="${T`Écouter à partir du verset ${i + 1}`}">${String(i + 1).padStart(2, '0')}</button>${marks.has(n + ':' + i) ? `<span class="vmark" aria-label="${T`Verset marqué`}">${I.marked}</span>` : ''}</div>
          <button class="vtext" data-act="verse" data-s="${n}" data-i="${i}" aria-label="${T`Actions pour le verset ${i + 1}`}">
            <span class="arv" lang="ar" dir="rtl" style="${style}">${arHtml(a)}</span>
            ${prefs.ph ? `<span class="ph">${esc(a.ph)}</span>` : ''}
            ${prefs.tr ? `<span class="fr">${esc(a.fr)}</span>` : ''}
          </button></li>`).join('')}</ol>`;
    }
    if (cur >= 0) liveVerse(box);
    const go = box.dataset.goto;
    if (go !== '') {
      box.dataset.goto = '';
      const el = $(`[data-i="${go}"]`, box);
      if (el) { el.classList.add('flash'); el.scrollIntoView({ block: 'center' }); }
    }
  }).catch(() => {
    if (box.isConnected) box.innerHTML = `<p class="empty">${T`Texte indisponible hors-ligne. Ouvre cette sourate une fois avec une connexion pour la garder.`}</p>`;
  });
}

// Dans Lire, seul le verset récité est découpé en mots : le reste du texte garde sa forme.
function liveVerse(box) {
  const old = liveVerse.on, el = prefs.aid && !st.pre && st.verses && st.vs === st.s ? $(`[data-i="${st.i}"] .arv`, box) : null;
  if (old?.el === el && el) return;
  if (old?.el.isConnected) old.el.innerHTML = old.html;
  liveVerse.on = el ? { el, html: el.innerHTML } : null;
  if (el) { el.innerHTML = wordsHtml(st.verses[st.i], st.s, st.i).replace(/ data-act="word"/g, '').replace(/<small[^>]*><\/small>/g, ''); startKaraoke(); }
}
// Crédits photo : en anglais, on traduit les quelques mots français.
const credit = (src) => (prefs.ui === 'en' ? src.replace(/« /g, '“').replace(/ »/g, '”').replace('domaine public', 'public domain').replace('auteur inconnu', 'unknown author').replace('usage libre', 'free use').replace('(Inde)', '(India)') : src);
const ligneBtn = (act, t, s) => `<button class="ligne" data-act="${act}"><span><b>${t}</b><small>${s}</small></span>${I.fwd}</button>`;
// ---------- Sauvegarde ----------
function saveBackup() {
  const data = Object.fromEntries(KEEP.map((k) => [k, ls.get(k, null)]));
  data['nun.stats'] = stats; // l'enregistrement est différé de quelques secondes
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'nun', date: new Date().toISOString(), data })], { type: 'application/json' }));
  a.download = `nun-sauvegarde-${today()}.json`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  toast(T('Sauvegarde enregistrée dans tes téléchargements.'));
}
let backup = null;
function pickBackup() {
  const f = document.createElement('input');
  f.type = 'file'; f.accept = '.json,application/json';
  f.onchange = async () => {
    const file = f.files[0];
    if (!file) return;
    backup = file.size < 5e6 ? readBackup(await file.text(), { verses: VERSES, reciters: new Set(RECITERS.map((r) => r.id)), books: new Set(Object.keys(hName)), lessons: new Set(LECONS.map((l) => l.id)), defaults: DEFAULTS }) : null;
    if (!backup) return toast(T('Ce fichier n’est pas une sauvegarde de Nūn.'));
    const d = backup.data, n = (k) => (d[k] || []).length;
    pushOv('sheet');
    $('#layer').innerHTML = `<div class="scrim" data-act="close-sheet"></div><section class="sheet hide-sb" role="dialog" aria-modal="true" aria-label="${T`Restaurer cette sauvegarde ?`}">
      <span class="grab" aria-hidden="true"></span><h2>${T`Restaurer cette sauvegarde ?`}</h2>${backup.date ? `<p class="lead">${T`Faite le ${backup.date.toLocaleDateString(prefs.ui, { day: 'numeric', month: 'long', year: 'numeric' })}`}</p>` : ''}
      <div class="lignes info">${[[T`Favoris`, n('nun.favs') + n('nun.hfav')], [T`Ma khatma`, T`${n('nun.khatm')} sourate(s)`], [T`Marque-pages`, n('nun.marks')], [T`Leçons terminées`, T`${n('nun.lecons')} sur ${LECONS.length}`]].map(([t, v]) => `<div class="ligne"><span><b>${t}</b></span><i>${v}</i></div>`).join('')}</div>
      <p class="lead sm">${T`Elle remplacera ce qui est sur cet appareil. Les sourates téléchargées ici ne changent pas.`}</p>
      <button class="btn-grad big" data-act="restore">${T`Restaurer`}</button><button class="btn-line" data-act="close-sheet">${T`Annuler`}</button></section>`;
  };
  f.click();
}
function restoreBackup() {
  if (!backup) return;
  players.forEach((p) => p.pause()); // la lecture réécrirait la position restaurée
  KEEP.forEach((k) => (backup.data[k] == null ? localStorage.removeItem(k) : ls.set(k, backup.data[k])));
  Object.assign(stats, { days: {}, verses: 0 }, backup.data['nun.stats']); // réenregistré à la fermeture de la page
  location.reload();
}
// ---------- Confidentialité et signalement ----------
function privacyView() {
  const bl = (t, p) => `<h2 class="sec">${t}</h2><p class="lead">${p}</p>`;
  return `<div class="conf"><div class="top">${backBtn()}<span></span></div>
    <h1 class="two">${T`Confidentialité`}<br><span>${T`Nūn n'a ni compte, ni publicité, ni mesure d'audience.`}</span></h1>
    ${bl(T`Ce qui reste sur ton appareil`, T`Tes favoris, ta khatma, tes marque-pages, tes leçons, ton temps d'écoute, tes réglages et tes sourates téléchargées. Nūn ne les reçoit jamais.`)}
    ${bl(T`Ta position`, T`Seulement si tu actives les horaires. Elle est arrondie à environ 1 km, puis envoyée à aladhan.com pour calculer les prières. La direction de la Qibla est calculée sur ton appareil.`)}
    ${bl(T`Les sites qui fournissent le contenu`, T`Comme tout site que tu ouvres, ils voient ton adresse IP et ce que tu demandes : une sourate, un mot recherché.`)}
    <div class="lignes info">${[[T`Récitations`, 'everyayah.com, mp3quran.net, archive.org, naatify.com'], [T`Textes et recherche`, 'alquran.cloud, quran.com, jsdelivr.net'], [T`Invocations`, 'hisnmuslim.com'], [T`Horaires de prière`, 'aladhan.com'], [T`Polices et hébergement`, 'Google Fonts, GitHub Pages']].map(([t, s]) => `<div class="ligne"><span><b>${t}</b><small>${s}</small></span></div>`).join('')}</div>
    ${bl(T`Tout effacer`, T`Supprime l'app et les données du site dans ton navigateur : il ne reste rien.`)}
    <p class="credits">${T`Mise à jour : décembre 2026`}</p></div>`;
}
const rp = { k: 0, h: '', t: '' }; // signalement : type, adresse et nom de la dernière page ouverte
const REPORT = ['Un texte', 'Un son', 'Autre'];
const reportView = () => `<div class="conf"><div class="top">${backBtn()}<span></span></div>
    <h1 class="two">${T`Signaler`}<br><span>${T`une erreur ou une idée`}</span></h1>
    <p class="lbl">${T`De quoi s'agit-il ?`}</p><div class="seg" role="radiogroup" aria-label="${T`De quoi s'agit-il ?`}">${REPORT.map((l, k) => `<button role="radio" aria-checked="${rp.k === k}" data-act="rp" data-v="${k}">${T(l)}</button>`).join('')}</div>
    ${rp.t ? `<div id="rpw"><p class="lbl">${T`Où ?`}</p><div class="ligne"><span><b>${esc(rp.t)}</b><small>${T`La dernière page ouverte`}</small></span><button class="rm" data-act="rp-page">${T`Retirer`}</button></div></div>` : ''}
    <label class="lbl" for="rpm">${T`Que faut-il corriger ?`}</label><textarea id="rpm" maxlength="1500"></textarea>
    <button class="btn-grad big" data-act="rp-send">${T`Ouvrir mon e-mail`}</button><p class="lead sm">${T`Ton message s'ouvre déjà écrit, avec la version de Nūn. Rien ne part avant que tu l'envoies.`}</p></div>`;
function sendReport() {
  const body = [$('#rpm').value.trim(), '', rp.t && `${rp.t} : ${appUrl(rp.h)}`, `Nūn ${VERSION}`].filter((x, k) => x || k === 1).join('\n');
  location.href = `mailto:${MAIL}?subject=${encodeURIComponent('Nūn : ' + T(REPORT[rp.k]))}&body=${encodeURIComponent(body)}`;
}
function profileView() {
  const sw = (k, label, hint) => `<div class="swrow"><span><b>${label}</b><small>${hint}</small></span><button class="switch" role="switch" aria-checked="${!!prefs[k]}" aria-label="${label}" data-act="flip" data-k="${k}"></button></div>`;
  const week = Object.entries(stats.days).filter(([d]) => (Date.now() - new Date(d)) / 86400000 < 7).reduce((a, [, s]) => a + s, 0);
  let streak = 0;
  for (let d = new Date(); stats.days[d.toISOString().slice(0, 10)] > 30; d.setDate(d.getDate() - 1)) streak++;
  const mk = [...marks].map((k) => k.split(':').map(Number)).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  return `
    <div class="top">${backBtn()}<button class="icon-btn" data-act="share-app" aria-label="${T`Partager l'app`}">${I.share}</button></div>
    <h1 class="two">${T`Profil`}<br><span>${T`et préférences`}</span></h1>
    <p class="hint">${T`Sans compte`}. ${T`Tes préférences restent sur ton appareil. Aucune donnée n'est collectée.`}</p>
    <div class="statgrid">
      <div><b>${Math.round(week / 60)}</b><small>${T`minutes d'écoute cette semaine`}</small></div>
      <div><b>${stats.verses}</b><small>${T`versets écoutés`}</small></div>
      <div><b>${streak}</b><small>${streak > 1 ? T`jours d'affilée` : T`jour d'affilée`}</small></div>
    </div>
    <h2 class="sec">${T`Ma khatma`}</h2>
    <div class="khatm">
      <div class="khead"><b>${khatmPct()} %</b><small class="muted">${T`${khatm.size} sur 114 sourates · une sourate se coche quand tu l'écoutes jusqu'au bout ou la marques dans Lire`}</small></div>
      <div class="kbar" aria-hidden="true"><i style="width:${khatmPct()}%"></i></div>
      <div class="kgrid" role="list" aria-label="${T`Sourates terminées`}">${VERSES.map((_, k) => `<a role="listitem" href="#/lire/${k + 1}" class="${khatm.has(k + 1) ? 'on' : ''}" title="${NAMES_LATIN[k]}" aria-label="${NAMES_LATIN[k]}${khatm.has(k + 1) ? T`, terminée` : ''}"></a>`).join('')}</div>
      ${khatm.size ? `<button class="btn-line" data-act="khatm-reset" style="margin-top:12px">${T`Recommencer une khatma`}</button>` : ''}
    </div>
    <h2 class="sec">${T`Marque-pages`}</h2>
    ${mk.length ? `<ul class="list">${mk.map(([s, i]) => `<li><a class="srow" href="#/lire/${s}/${i + 1}"><span class="n">${s}:${i + 1}</span><span class="t"><b>${NAMES_LATIN[s - 1]}</b><small>${T`verset ${i + 1}`}</small></span><span class="ar" lang="ar" dir="rtl">${NAMES_AR[s - 1]}</span></a></li>`).join('')}</ul>` : `<p class="muted" style="font-size:14px">${T`Touche un verset dans Lire puis « Marquer » pour le retrouver ici.`}</p>`}
    <h2 class="sec">${T`Écoute`}</h2>
    ${sw('whole', T`Audio en continu`, T`La sourate en un seul enregistrement, sans coupure entre les versets`)}
    ${sw('chain', T`Enchaîner les sourates`, T`Dans l'ordre du Coran`)}
    <h2 class="sec">${T`Lecture`}</h2>
    ${aidSeg()}
    <p class="lbl">${T`Taille du texte`}</p>
    <div class="seg sizes" role="radiogroup" aria-label="${T`Taille du texte`}">${SIZES.map((v, k) => `<button role="radio" aria-checked="${prefs.size === v}" data-act="set" data-k="size" data-v="${v}" aria-label="${T`Taille ${k + 1}`}" style="font-size:${12 + k * 2.5}px">A</button>`).join('')}</div>
    ${sw('tajwid', T`Tajwid en couleur`, T`Les règles de récitation colorées, avec la légende`)}
    ${sw('ph', T`Phonétique`, T`La prononciation en lettres latines sous l’arabe`)}
    ${sw('tr', T`Traduction`, T`Le sens du verset sous le texte`)}
    ${sw('follow', T`Suivre la récitation`, T`Le verset récité est mis en avant dans Lire`)}
    <p class="lbl">${T`Langue de la traduction`}</p>
    <select class="field pselect" id="tl" aria-label="${T`Langue de la traduction`}">${LANGS.map(([id, l]) => `<option value="${id}" ${lang()[0] === id ? 'selected' : ''}>${l}</option>`).join('')}</select>
    <h2 class="sec">${T`Horaires de prière`}</h2>
    ${prayer ? `<div class="swrow"><span><b>${T`Activés`}</b><small>${T`Ta position, arrondie à 1 km environ, est envoyée à aladhan.com pour les calculer.`}</small></span><button class="btn-line" data-act="prayer-off">${T`Désactiver`}</button></div>
    <p class="lbl">${T`Méthode de calcul · choisis celle de ta mosquée`}</p>
    <select class="field pselect" id="pm" aria-label="${T`Méthode de calcul`}">${METHODS.map(([v, l]) => `<option value="${v}" ${prefs.method === v ? 'selected' : ''}>${T(l)}</option>`).join('')}</select>
    <p class="lbl">${T`Heure du Asr`}</p>
    <div class="seg" role="radiogroup" aria-label="${T`Heure du Asr`}">${[[0, 'Standard'], [1, 'Hanafite']].map(([v, l]) => `<button role="radio" aria-checked="${prefs.asr === v}" data-act="set" data-k="asr" data-v="${v}">${T(l)}</button>`).join('')}</div>
    <p class="lbl">${T`Début de Ramadan chez toi`}</p>
    <div class="seg" role="radiogroup" aria-label="${T`Début de Ramadan chez toi`}">${[[1, 'Un jour avant'], [0, 'Calendrier'], [-1, 'Un jour après']].map(([v, l]) => `<button role="radio" aria-checked="${prefs.ramadan === v}" data-act="set" data-k="ramadan" data-v="${v}">${T(l)}</button>`).join('')}</div>
    <p class="lbl">${T`Ajuster sur ta mosquée · en minutes`}</p>
    <div class="tune">${PRAYERS.map(([k, l]) => { const o = prefs.tune[k] || 0; return `<div><small>${l}</small><b>${pt(k)}</b><span><button data-act="tune" data-k="${k}" data-v="-1" aria-label="${T`${l} une minute plus tôt`}">−</button><i>${o > 0 ? '+' : ''}${o}</i><button data-act="tune" data-k="${k}" data-v="1" aria-label="${T`${l} une minute plus tard`}">+</button></span></div>`; }).join('')}</div>` : `<div class="swrow"><span><b>${T`Désactivés`}</b><small>${T`Nūn demande ta position une seule fois, l'arrondit, puis calcule les horaires.`}</small></span><button class="btn-line" data-act="prayer-on">${T`Activer`}</button></div>`}
    <h2 class="sec">${T`Apparence`}</h2>
    <p class="lbl">Langue · Language</p>
    <div class="seg" role="radiogroup" aria-label="Langue · Language">${[['fr', 'Français'], ['en', 'English']].map(([v, l]) => `<button role="radio" lang="${v}" aria-checked="${prefs.ui === v}" data-act="set" data-k="ui" data-v="${v}">${l}</button>`).join('')}</div>
    ${sw('tv', T`Mode TV`, T`Grand affichage et navigation à la télécommande (flèches, OK, retour)`)}
    <p class="lbl">${T`Thème`}</p>
    <div class="seg" role="radiogroup" aria-label="${T`Thème`}">${[['nuit', 'Nuit'], ['jour', 'Jour'], ['auto', 'Auto']].map(([v, l]) => `<button role="radio" aria-checked="${prefs.theme === v}" data-act="set" data-k="theme" data-v="${v}">${T(l)}</button>`).join('')}</div>
    <p class="muted" style="font-size:12px;margin:8px 2px 0">${prayer ? T`Auto : jour de Fajr (${pt('Fajr')}) à Maghrib (${pt('Maghrib')}), nuit le reste du temps.` : T`Auto : jour de 6 h à 18 h, nuit le reste du temps.`}</p>
    <h2 class="sec">${T`Stockage`}</h2>
    <div class="swrow"><span><b>${T`Sourates hors-ligne`}</b><small id="storage">${T`${downloaded.size} sourate(s) téléchargée(s)`}</small></span><button class="btn-line" data-act="clear-dl">${T`Vider`}</button></div>
    <h2 class="sec">${T`Tes données`}</h2>
    <p class="lead sm">${T`Favoris, khatma, marque-pages, leçons et réglages ne sont gardés que sur cet appareil.`}</p>
    <div class="lignes">${ligneBtn('backup', T`Sauvegarder`, T`Un petit fichier à garder ou à t'envoyer`)}${ligneBtn('backup-pick', T`Restaurer`, T`Depuis un fichier de sauvegarde`)}</div>
    <h2 class="sec">${T`Partager Nūn`}</h2>
    <button class="btn-grad" data-act="share-app">${I.share}${T`Envoyer l'app à un proche`}</button>
    <h2 class="sec">${T`À propos`}</h2>
    <div class="lignes">${MAIL ? ligne('#/signaler', T`Signaler une erreur`, T`Un texte, un son ou un problème`) : ''}${ligne('#/confidentialite', T`Confidentialité`, T`Ce que Nūn garde et ce qui sort`)}</div>
    <p class="credits">${T`Nūn est gratuit, sans publicité et sans compte.`}<br>${T`Texte : Tanzil (écriture uthmani et tajwid), traductions et phonétique via alquran.cloud. Audio : everyayah.com, mp3quran.net, Internet Archive et naatify.com (Be Heaven).`}</p>
    <details class="credits"><summary>${T`Crédits des photos`}</summary>${T`(Wikimedia Commons, fond retiré) :`}<br>${CREDITS.filter(([who]) => RECITERS.some((r) => r.photo && r.short === who)).map(([who, src]) => `${esc(who)} : ${esc(credit(src))}`).join('<br>')}</details>`;
}

// ---------- Cadres communs ----------
const NAV = [['', 'Accueil', I.home], ['recitateurs', 'Récitateurs', I.mic], ['recherche', 'Rechercher', I.search], ['lire', 'Lire', I.book], ['plus', 'Plus', I.grid], ['profil', 'Profil', I.user]];
function renderSide(route) {
  if (prefs.tv) {
    const np = nextPrayer(), sky = nextSky();
    $('#side').innerHTML = `<span class="logo">${I.logo}NŪN</span><nav>${NAV.map(([p, l]) => `<a href="#/${p}" ${route === p ? 'aria-current="page"' : ''}>${T(l)}</a>`).join('')}</nav>${prayer ? `<span class="tv-pray"><i></i>${ramadan() ? sky.l : np.l} ${sky.at}<small id="pleft" data-k="${sky.k}">${T`dans ${leftLabel(sky.left)}`}</small></span>` : ''}`;
    return;
  }
  $('#side').innerHTML = `<span class="logo">${I.logo}NŪN</span>
    <nav>${NAV.map(([p, l, ic]) => `<a href="#/${p}" ${route === p ? 'aria-current="page"' : ''}>${ic}${T(l)}</a>`).join('')}</nav>
    <h3>${T`Tes voix`}</h3>
    ${prefs.followed.filter((id) => RBY[id]).map((id) => { const r = RBY[id]; return `<a class="fv" href="#/recitateur/${r.id}"><i style="--tone:${r.tone}">${r.photo ? `<img src="${r.photo}" alt="">` : ''}</i><span>${esc(r.short)}<small>${r.country ? T(r.country) : ''}</small></span></a>`; }).join('')}`;
}

// À la télécommande, redessiner une zone ne doit pas faire perdre le bouton choisi.
function keepFocus(box, html) {
  const f = box.contains(document.activeElement) && document.activeElement, k = f && $$('button, a[href], [tabindex="0"]', box).indexOf(f);
  box.innerHTML = html;
  if (f) $$('button, a[href], [tabindex="0"]', box)[k]?.focus({ preventScroll: true });
}
function renderDock(route) {
  const cur = st.r ? st : last;
  // Les commandes de lecture prennent la couleur du récitateur écouté.
  if (cur) document.documentElement.style.setProperty('--rt', RBY[cur.r].tone);
  document.documentElement.toggleAttribute('data-rt', !!cur);
  const playing = st.r && !A().paused;
  if (prefs.tv) {
    const k = cur && cur.r + ':' + cur.s, noSync = st.r && st.cont && !st.tm;
    keepFocus($('#dock'), !cur ? '' : `<div class="mini tvb"><span class="bar"><i class="js-fill"></i></span>
      <button class="now" data-act="open" aria-label="${T`Ouvrir le lecteur`}"><b>${NAMES_LATIN[cur.s - 1]}</b><small>${esc(RBY[cur.r].name)}</small></button>
      <span class="ctrls"><button data-act="prev" aria-label="${T`Sourate précédente`}">${I.prev}</button><button class="pp" data-act="toggle" aria-label="${playing ? T`Pause` : T`Lancer la lecture`}">${playing ? I.pause : I.play}</button><button data-act="next" aria-label="${T`Sourate suivante`}">${I.next}</button></span>
      <span class="ext"><small><span class="js-time">${noSync ? '0:00' : cur.i + 1}</span> / <span class="js-dur">${noSync ? '' : VERSES[cur.s - 1]}</span></small><button data-act="fav" aria-pressed="${favs.has(k)}" aria-label="${favs.has(k) ? T`Retirer des favoris` : T`Ajouter aux favoris`}">${favs.has(k) ? I.heartOn : I.heart}</button><a href="#/lire/${cur.s}/${cur.i + 1}" aria-label="${T`Lire le texte`}">${I.book}</a><button data-act="open" aria-label="${T`Plein écran`}">${I.full}</button></span></div>`);
    return progress();
  }
  $('#dock').innerHTML = `
    <div class="mini" ${cur ? '' : 'hidden'}>
      ${cur ? `<button class="open" data-act="open" aria-label="${T`Ouvrir le lecteur`}"></button>
      ${RBY[cur.r].photo ? `<span class="face"><img src="${RBY[cur.r].photo}" alt=""></span>` : surahArt(cur.s)}
      <span class="t"><b>${st.r && st.cont && !st.tm ? NAMES_LATIN[cur.s - 1] : T`${NAMES_LATIN[cur.s - 1]} · verset ${cur.i + 1}`}</b><small>${esc(RBY[cur.r].name)}</small></span>
      <span class="ctrls"><button data-act="prev" aria-label="${T`Sourate précédente`}">${I.prev}</button><button class="pp" data-act="toggle" aria-label="${playing ? T`Pause` : T`Lancer la lecture`}">${playing ? I.pause : I.play}</button><button data-act="next" aria-label="${T`Sourate suivante`}">${I.next}</button></span>
      <button class="pp" data-act="toggle" aria-label="${playing ? T`Pause` : T`Lancer la lecture`}">${playing ? I.pause : I.play}</button>
      <button class="imm only-desk" data-act="open">${I.full}${T`Immersion`}</button>
      <span class="bar"><i class="js-fill"></i></span>` : ''}
    </div>
    <nav class="tabs" aria-label="${T`Navigation principale`}">${NAV.map(([p, l, ic]) => `<a href="#/${p}" ${route === p ? 'aria-current="page"' : ''}>${ic}${T(l)}</a>`).join('')}</nav>`;
}

function renderPlayer() {
  const el = $('#player');
  el.hidden = !st.open;
  if (!st.open) return;
  const cur = st.r ? st : last;
  if (!cur) { st.open = false; el.hidden = true; return; }
  const r = RBY[cur.r], n = VERSES[cur.s - 1];
  const v = st.verses && st.vs === cur.s ? st.verses[cur.i] : null;
  if (!v) getSurah(cur.s).then((vs) => { st.verses = vs; st.vs = cur.s; if (st.open) renderPlayer(); }).catch(() => {});
  const pre = st.r && st.pre;
  const noSync = st.r && st.cont && !st.tm; // enregistrement continu sans horaires de versets
  const ar = pre ? esc(BISM) : v ? (prefs.aid && st.r ? wordsHtml(v, cur.s, cur.i) : arHtml(v)) : '…';
  const fr = pre ? lang()[2] : v ? v.fr : '';
  const ph = pre ? BISM_PH : v ? v.ph : '';
  const paused = !st.r || A().paused;
  el.classList.toggle('paused', paused);
  el.classList.toggle('zen', !!st.zen || !!prefs.tv);
  el.style.setProperty('--tone', surahTone(cur.s));
  // Longueur du verset affiché : en plein écran, la taille du texte s'y adapte pour qu'il tienne toujours à l'écran.
  const len = (pre ? BISM : v ? v.ar : '').length;
  el.dataset.len = len < 70 ? 's' : len < 170 ? 'm' : len < 330 ? 'l' : 'xl';
  el.dataset.aid = prefs.aid;
  const vs = st.verses && st.vs === cur.s ? st.verses : [], ghost = (x) => `<p class="ghost" lang="ar" dir="rtl" aria-hidden="true">${x ? esc(x.ar) : ''}</p>`;
  keepFocus(el, `
    <div class="p-bar"><button class="icon-btn" data-act="close" aria-label="${T`Fermer le lecteur`}">${I.down}</button>
      <span class="acts"><button class="icon-btn" data-act="fav" aria-pressed="${favs.has(cur.r + ':' + cur.s)}" aria-label="${favs.has(cur.r + ':' + cur.s) ? T`Retirer des favoris` : T`Ajouter aux favoris`}">${favs.has(cur.r + ':' + cur.s) ? I.heartOn : I.heart}</button><button class="icon-btn" data-act="flip" data-k="tr" aria-pressed="${prefs.tr}" aria-label="${T`Traduction`}">${I.bubble}</button><a class="icon-btn" href="#/lire/${cur.s}/${cur.i + 1}" data-act="close-go" aria-label="${T`Lire le texte`}">${I.book}</a><button class="icon-btn" data-act="share-surah" aria-label="${T`Partager la sourate`}">${I.share}</button><button class="icon-btn" data-act="fullscreen" aria-label="${T`Plein écran`}">${I.full}</button></span></div>
    <div class="p-title"><h1>${NAMES_LATIN[cur.s - 1]}</h1><a href="#/recitateur/${r.id}" data-act="close-go" class="p-reciter">${esc(r.name)}</a></div>
    <div class="p-scene">${noSync ? `<div class="p-nom"><span class="cal" lang="ar" dir="rtl">${NAMES_AR[cur.s - 1]}</span><p>${T`Lecture en continu · le verset en cours n’est pas suivi pour ce récitateur.`}</p></div>` : `
      ${ghost(!pre && vs[cur.i - 1])}
      <button class="p-verse" data-act="verse" data-s="${cur.s}" data-i="${cur.i}" aria-label="${T`Actions pour ce verset`}" ${pre ? 'disabled' : ''}><span class="arv" lang="ar" dir="rtl">${ar}</span>${prefs.ph && ph ? `<span class="ph">${esc(ph)}</span>` : ''}${prefs.tr && fr ? `<span class="fr">${esc(fr)}</span>` : ''}</button>
      ${ghost(vs[pre ? 0 : cur.i + 1])}`}</div>
    ${noSync ? '' : `<div class="p-modes" role="group" aria-label="${T`Aide à la lecture`}">${AIDS.map(([m, l]) => `<button data-act="aid" data-v="${m}" aria-pressed="${prefs.aid === m}">${T(l)}</button>`).join('')}</div>`}
    <div class="scrub"><span class="js-time">${noSync ? '0:00' : pre ? 'Basmala' : cur.i + 1}</span>
      <span class="track ${!noSync && n <= 30 ? 'seg-n' : ''}" style="--n:${n}" data-act="seek" role="slider" tabindex="0" aria-label="${T`Position dans la sourate`}" aria-valuemin="1" aria-valuemax="${n}" aria-valuenow="${cur.i + 1}"><span class="rail"><span class="fill js-fill"></span></span></span>
      <span class="js-dur">${noSync ? '' : n}</span></div>
    <div class="transport">
      <button class="tside" data-act="rate" aria-label="${T`Vitesse de lecture ${prefs.rate} fois`}">${prefs.ui === 'en' ? prefs.rate : String(prefs.rate).replace('.', ',')}×</button>
      <button data-act="prev" aria-label="${T`Sourate précédente`}">${I.prev}</button>
      <button class="main" data-act="toggle" aria-label="${paused ? T`Lancer la lecture` : T`Pause`}">${paused ? I.play : I.pause}</button>
      <button data-act="next" aria-label="${T`Sourate suivante`}">${I.next}</button>
      ${noSync ? '<span></span>' : `<button class="tside" data-act="rep" aria-pressed="${st.rep > 1}" aria-label="${T`Répéter chaque verset (${st.rep} fois)`}">${I.repeat}${st.rep > 1 ? `<span class="badge">${st.rep}</span>` : ''}</button>`}
    </div>`);
  progress();
  startKaraoke();
  if (prefs.aid === 'mots' && v && !pre && st.r) quranWords(cur.s, cur.i).then((ws) => $$('#player .w small').forEach((g, k) => { g.textContent = (prefs.ui === 'en' ? ws[k]?.translation?.text : ws[k]?.transliteration?.text) || ''; })).catch(() => {});
}

function renderSheet() {
  const opt = (k, v, inner, label) => `<button class="opt" role="radio" aria-checked="${prefs[k] === v}" data-act="set" data-k="${k}" data-v="${v}" aria-label="${label}">${inner}</button>`;
  const sw = (k, label, hint, disabled) => `<div class="swrow"><span><b>${label}</b><small>${hint}</small></span><button class="switch" role="switch" aria-checked="${!disabled && !!prefs[k]}" aria-disabled="${!!disabled}" aria-label="${label}" ${disabled ? '' : `data-act="flip" data-k="${k}"`}></button></div>`;
  pushOv('sheet');
  $('#layer').innerHTML = `<div class="scrim" data-act="close-sheet"></div>
    <section class="sheet hide-sb" role="dialog" aria-modal="true" aria-label="${T`Réglages de lecture`}">
      <span class="grab" aria-hidden="true"></span>
      <div class="top"><h2>${T`Lecture`}</h2><button class="btn-grad" data-act="close-sheet">${T`Terminé`}</button></div>
      ${aidSeg()}
      <p class="lbl">${T`Taille du texte`}</p><div class="opts" role="radiogroup" aria-label="${T`Taille du texte`}">${SIZES.map((v, k) => opt('size', v, `<span class="ar" style="font-size:${14 + k * 5}px">ع</span>`, T`Taille ${k + 1}`)).join('')}</div>
      <p class="lbl">${T`Écriture arabe`}</p><div class="opts" role="radiogroup" aria-label="${T`Écriture arabe`}">${FONTS.map(([f, l], k) => opt('font', k, `<span class="ar" style="font-family:${f}">بِسْمِ</span>${l}`, l)).join('')}</div>
      <p class="lbl">${T`Interligne`}</p><div class="seg" style="margin:0" role="radiogroup" aria-label="${T`Interligne`}">${SPACING.map(([l], k) => `<button role="radio" aria-checked="${prefs.spacing === k}" data-act="set" data-k="spacing" data-v="${k}">${T(l)}</button>`).join('')}</div>
      <div style="margin-top:10px">
        ${sw('tajwid', T`Tajwid en couleur`, T`Les règles de récitation colorées, avec la légende`)}
        ${sw('ph', T`Phonétique`, T`La prononciation en lettres latines sous l’arabe`)}
        ${sw('tr', T`Traduction`, T`Le sens du verset sous le texte`)}
        ${sw('follow', T`Suivre la récitation`, T`Le verset récité est mis en avant`)}
      </div>
      <p class="lbl">${T`Langue de la traduction`}</p>
      <select class="field pselect" id="tl" aria-label="${T`Langue de la traduction`}">${LANGS.map(([id, l]) => `<option value="${id}" ${lang()[0] === id ? 'selected' : ''}>${l}</option>`).join('')}</select>
    </section>`;
  $('.sheet button')?.focus();
}

// Feuille d'actions d'un verset : écouter, copier, partager, image, marquer.
function renderVerseSheet(s, i) {
  getSurah(s).then((v) => {
    const a = v[i];
    const marked = marks.has(s + ':' + i);
    pushOv('sheet');
    $('#layer').innerHTML = `<div class="scrim" data-act="close-sheet"></div>
      <section class="sheet vsheet hide-sb" role="dialog" aria-modal="true" aria-label="${T`Verset ${i + 1}`}" style="--tone:${surahTone(s)}">
        <span class="grab" aria-hidden="true"></span>
        <p class="vday-k">${NAMES_LATIN[s - 1]} · ${s}:${i + 1}</p>
        <p class="vs-ar" lang="ar" dir="rtl">${arHtml(a)}</p>
        <p class="vs-fr">${esc(a.fr)}</p>
        <div class="vs-grid">
          <button data-act="playv" data-s="${s}" data-i="${i}">${I.play}<span>${T`Écouter d'ici`}</span></button>
          <button data-act="copy-verse" data-s="${s}" data-i="${i}">${I.copy}<span>${T`Copier`}</span></button>
          <button data-act="share-verse" data-s="${s}" data-i="${i}">${I.share}<span>${T`Partager`}</span></button>
          <button data-act="card" data-s="${s}" data-i="${i}">${I.image}<span>${T`Image`}</span></button>
          <button data-act="mark" data-s="${s}" data-i="${i}" aria-pressed="${marked}">${marked ? I.marked : I.mark}<span>${marked ? T`Marqué` : T`Marquer`}</span></button>
        </div>
      </section>`;
    $('.vsheet button')?.focus();
  }).catch(() => toast(T('Texte indisponible hors-ligne.')));
}
// ---------- Bouton retour de l'appareil ----------
// Le lecteur plein écran et les feuilles ajoutent une entrée d'historique : « retour » les ferme au lieu de quitter la page.
const pushOv = (ov) => { if (history.state?.ov !== ov) history.pushState({ ov }, ''); };
function openPlayer() {
  if (!st.r && !last) return;
  st.open = true; renderPlayer(); pushOv('player'); wake();
  $('#player [data-act="close"]')?.focus();
}
function closePlayer() {
  st.zen = false;
  if (document.fullscreenElement) document.exitFullscreen();
  if (history.state?.ov === 'player') return history.back(); // popstate ferme le lecteur
  st.open = false; renderPlayer();
}
// silent : vider sans toucher à l'historique (navigation déjà en cours).
function closeSheet(silent) {
  if (!$('#layer .sheet')) return;
  if (!silent && history.state?.ov === 'sheet') return history.back();
  $('#layer').innerHTML = '';
}
window.addEventListener('popstate', (e) => {
  const ov = e.state?.ov;
  if (ov !== 'sheet') $('#layer').innerHTML = '';
  if (!ov && st.open) { st.open = false; if (document.fullscreenElement) document.exitFullscreen(); renderPlayer(); }
});

// ---------- Mises à jour ----------
let route = '';
const IN_PLUS = ['adhkar', 'hadiths', 'doua', 'noms', 'qibla', 'apprendre'], IN_PROFILE = ['profil', 'confidentialite', 'signaler'];
const navOf = (r) => (r === 'recitateur' ? 'recitateurs' : IN_PLUS.includes(r) ? 'plus' : IN_PROFILE.includes(r) ? 'profil' : r);
function render() {
  applyTheme();
  document.documentElement.lang = prefs.ui;
  document.title = T`Nūn — Récitations du Coran`;
  $('#player').setAttribute('aria-label', T`Lecteur`);
  const [p, a, b] = location.hash.replace(/^#\/?/, '').split('/');
  route = ['recitateur', 'recitateurs', 'lire', 'recherche', 'profil', 'adhkar', 'plus', 'hadiths', 'doua', 'noms', 'qibla', 'apprendre', 'confidentialite', ...(MAIL ? ['signaler'] : [])].includes(p) ? p : '';
  $('#view').innerHTML = route === 'confidentialite' ? privacyView() : route === 'signaler' ? reportView() : route === 'doua' ? douaView(a) : route === 'noms' ? '<section class="ds nom"></section>' : route === 'qibla' ? '<section class="ds qib"></section>' : route === 'apprendre' ? learnView(a) : route === 'hadiths' ? hadithsView(a, b) : route === 'adhkar' ? adhkarView(a) : route === 'plus' ? plusView() : route === 'recitateurs' ? recitersView() : route === 'recitateur' ? reciterView(a) : route === 'lire' ? readView(a, b) : route === 'recherche' ? searchView() : route === 'profil' ? profileView() : homeView();
  const navRoute = navOf(route);
  if (!IN_PROFILE.includes(route)) { rp.h = location.hash; rp.t = route === 'lire' && +a ? NAMES_LATIN[a - 1] + (b ? ' ' + a + ':' + b : '') : $('#view h1')?.innerText.split('\n')[0] || $('.ds')?.getAttribute('aria-label') || T`Accueil`; }
  $('#view').classList.toggle('tinted', route === 'recitateur');
  document.documentElement.classList.toggle('focus', !!$('.ds, .hread'));
  $('#view').classList.toggle('pview', route === 'profil'); // Profil : réglages en listes groupées
  $('#view').style.setProperty('--t', (RBY[a] || RECITERS[0]).tone);
  renderSide(navRoute);
  renderDock(navRoute);
  renderPlayer();
  if (route === 'lire') fillRead();
  if (route === 'noms') { if (+a >= 1 && +a <= 99) nm.i = +a - 1; drawNom(); }
  if (route === 'apprendre') drawLec(a);
  if (route === 'qibla') { drawQibla(); startCompass(); } else stopCompass();
  if (route === 'adhkar' || route === 'doua') fillAdhkar(a);
  else dhikrAudio.pause();
  if (route === 'hadiths') fillHadiths();
  if (route === '' && prefs.tv && !st.open && document.activeElement === document.body) $('.tv-go')?.focus({ preventScroll: true });
  if (route === '') { setupCarousel(); fillVerseOfDay(); fillHadithOfDay(); }
  if (route === 'profil' && navigator.storage?.estimate) navigator.storage.estimate().then(({ usage }) => { const el = $('#storage'); if (el) el.textContent = T`${downloaded.size} sourate(s) · ${(usage / 1048576).toFixed(0)} Mo utilisés`; });
}

function fillVerseOfDay() {
  const { s, i } = verseOfDay();
  getSurah(s).then((v) => {
    const ar = $('#vday-ar'), fr = $('#vday-fr');
    if (ar) ar.textContent = v[i].ar;
    if (fr) fr.textContent = v[i].fr;
  }).catch(() => { const ar = $('#vday-ar'); if (ar) ar.textContent = T('Disponible avec une connexion.'); });
}

function sync() {
  renderDock(navOf(route));
  renderPlayer();
  $$('.srow.on').forEach((b) => b.classList.remove('on'));
  if (st.r) $(`.srow[data-r="${st.r}"][data-s="${st.s}"]`)?.classList.add('on');
  const box = $('#rbody');
  if (box && st.r && +box.dataset.s === st.s && prefs.follow) {
    let target = null;
    $$('.vlist li, .fv', box).forEach((el) => { const on = +el.dataset.i === st.i && !st.pre; el.classList.toggle('on', on); if (on) target = el; });
    $('.vlist', box)?.classList.add('follow');
    liveVerse(box);
    if (target && !A().paused && sync.lastScrolled !== `${st.s}:${st.i}`) { sync.lastScrolled = `${st.s}:${st.i}`; target.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
  }
}

function progress() {
  const cur = st.r ? st : last;
  if (!cur) return;
  const n = VERSES[cur.s - 1];
  const p = A();
  const part = st.r && p.duration ? p.currentTime / p.duration : 0;
  // Avec les horaires, la barre avance verset par verset ; sans eux, elle suit le temps de l'enregistrement.
  const tm = st.r && st.cont && st.tm && !st.pre && st.tm[st.i];
  const pct = tm ? ((st.i + Math.max(0, Math.min(1, (p.currentTime - tm.a) / (tm.b - tm.a)))) / n) * 100 : st.r && st.cont ? (st.tm ? 0 : part * 100) : Math.min(100, ((cur.i + (st.pre ? 0 : part)) / n) * 100);
  if (st.r && st.cont && !st.tm) {
    const mmss = (x) => `${Math.floor(x / 60)}:${String(Math.floor(x % 60)).padStart(2, '0')}`;
    $$('.js-time').forEach((el) => { el.textContent = mmss(p.currentTime || 0); });
    $$('.js-dur').forEach((el) => { el.textContent = p.duration ? mmss(p.duration) : ''; });
  }
  $$('.js-fill').forEach((el) => { el.style.width = pct + '%'; });
}

function setupCarousel() {
  const car = $('#car');
  if (!car) return;
  car.addEventListener('scroll', () => {
    const k = Math.max(0, Math.min(RECITERS.length - 1, Math.round(car.scrollLeft / $('.rcard', car).offsetWidth)));
    $$('.rcard', car).forEach((c, j) => c.classList.toggle('on', j === k));
  }, { passive: true });
}

const toTop = () => { window.scrollTo(0, 0); $('#view').scrollTop = 0; };
let toastTimer = 0;
function toast(msg) {
  let el = $('.toast');
  if (!el) { el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status'); document.body.append(el); }
  el.textContent = msg;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.remove(), 3500);
}

// ---------- Actions ----------
document.addEventListener('click', async (e) => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  const d = el.dataset;
  const s = +d.s, i = +d.i;
  switch (d.act) {
    case 'play': play(d.r || voice(), s); break;
    case 'tv-play': tvPick(el); play(tvs.r, tvs.s, tvAt()); break;
    case 'playv': closeSheet(); play(voice(), s, i); break;
    case 'toggle': toggle(); break;
    case 'prev': skipSurah(-1); break;
    case 'next': skipSurah(1); break;
    case 'rep': setRep(); break;
    case 'rate': {
      const R = [0.75, 1, 1.25, 1.5];
      prefs.rate = R[(R.indexOf(prefs.rate) + 1) % R.length];
      savePrefs(); applyRate(); renderPlayer();
      break;
    }
    case 'fav': {
      const cur = st.r ? st : last;
      if (!cur) break;
      const k = cur.r + ':' + cur.s;
      if (favs.has(k)) { favs.delete(k); toast(T('Retiré des favoris.')); } else { favs.add(k); toast(T('Ajouté aux favoris.')); }
      ls.set('nun.favs', [...favs]);
      renderPlayer();
      break;
    }
    case 'open': openPlayer(); break;
    case 'close': closePlayer(); break;
    case 'close-go': {
      e.preventDefault();
      const to = d.href || el.getAttribute('href');
      st.open = false; closeSheet(true);
      if (document.fullscreenElement) document.exitFullscreen();
      // L'entrée « lecteur ouvert » est remplacée par la page visée : le bouton retour ramène à la page d'avant.
      if (history.state?.ov) { history.replaceState(null, '', to); render(); toTop(); } else location.hash = to;
      renderPlayer();
      break;
    }
    case 'back': if (history.length > 1) history.back(); else location.hash = '#/'; break;
    case 'fullscreen': // mode épuré ; vrai plein écran quand le navigateur le permet (pas sur iPhone)
      st.zen = !st.zen;
      if (st.zen) document.documentElement.requestFullscreen?.().catch(() => {}); else if (document.fullscreenElement) document.exitFullscreen();
      renderPlayer(); wake();
      break;
    case 'seek': {
      if (!st.r) break;
      const rect = el.getBoundingClientRect();
      const at = Math.max(0, Math.min(0.9999, (e.clientX - rect.left) / rect.width)), x = at * VERSES[st.s - 1], k = Math.floor(x);
      if (st.cont) { if (st.tm) A().currentTime = st.tm[k].a + (x - k) * (st.tm[k].b - st.tm[k].a); else if (A().duration) A().currentTime = at * A().duration; break; }
      goAyah(k);
      break;
    }
    case 'verse': renderVerseSheet(s, i); break;
    case 'copy-verse': {
      const a = (await getSurah(s))[i];
      toast((await copyText(`${a.ar}\n${a.fr}\n— ${NAMES_LATIN[s - 1]} ${s}:${i + 1}`)) ? T('Verset copié.') : T('Impossible de copier ici.'));
      closeSheet();
      break;
    }
    case 'share-verse': {
      const a = (await getSurah(s))[i];
      closeSheet();
      share(`${NAMES_LATIN[s - 1]} ${s}:${i + 1}`, `${a.ar}\n${a.fr}\n— ${NAMES_LATIN[s - 1]} ${s}:${i + 1}`, `#/lire/${s}/${i + 1}`);
      break;
    }
    case 'card': closeSheet(); toast(T('Création de l’image…')); verseCard(s, i).catch(() => toast(T('Impossible de créer l’image.'))); break;
    case 'mark': toggleMark(s, i); closeSheet(); if (route === 'lire') fillRead(); break;
    case 'share-app': share(T('Nūn — Récitations du Coran'), T('Nūn : écouter et lire le Coran avec les plus belles voix. Gratuit, sans pub, sans compte.'), '#/'); break;
    case 'share-reciter': { const r = RBY[d.r]; share(r.name, T`Écoute ${r.name} sur Nūn.`, `#/recitateur/${r.id}`); break; }
    case 'share-surah': { const cur = st.r ? st : last; if (cur) share(NAMES_LATIN[cur.s - 1], T`${NAMES_LATIN[cur.s - 1]} récitée par ${RBY[cur.r].name}, sur Nūn.`, `#/lire/${cur.s}`); break; }
    case 'dl': download(d.r, s, el); break;
    case 'clear-dl': clearDownloads(); break;
    case 'follow': {
      const k = prefs.followed.indexOf(d.r);
      if (k >= 0) prefs.followed.splice(k, 1); else prefs.followed.push(d.r);
      savePrefs();
      el.setAttribute('aria-pressed', k < 0);
      el.textContent = k < 0 ? T`Suivi` : T`Suivre`;
      renderSide(route);
      break;
    }
    case 'theme-cycle': prefs.theme = document.documentElement.dataset.theme === 'nuit' ? 'jour' : 'nuit'; savePrefs(); applyTheme(); if (route === 'profil') render(); break;
    case 'set': {
      const v = d.v === 'true' ? true : d.v === 'false' ? false : /^-?\d+$/.test(d.v) ? +d.v : d.v;
      // En changeant la langue de l'interface, la traduction par défaut suit (français ↔ anglais).
      if (d.k === 'ui' && prefs.tl === (v === 'en' ? 'fr.hamidullah' : 'en.sahih')) { prefs.tl = v === 'en' ? 'en.sahih' : 'fr.hamidullah'; st.verses = null; st.vs = 0; }
      prefs[d.k] = v;
      savePrefs();
      if (prayerStale()) refreshPrayer();
      if ($('#layer .sheet')) { renderSheet(); fillRead(); $(`#layer [data-k="${d.k}"][data-v="${d.v}"]`)?.focus(); } else render();
      break;
    }
    case 'flip':
      prefs[d.k] = !prefs[d.k];
      savePrefs();
      if (d.k === 'whole' && st.r) play(st.r, st.s, st.i); // on reprend au même verset dans le nouveau format
      if ($('#layer .sheet')) { renderSheet(); fillRead(); $(`#layer [data-k="${d.k}"]`)?.focus(); }
      else if (st.open) renderPlayer();
      else render();
      break;
    case 'prayer-on': toast(T('Calcul des horaires…')); enablePrayer(); break;
    case 'tune': prefs.tune = { ...prefs.tune, [d.k]: (prefs.tune[d.k] || 0) + +d.v }; savePrefs(); render(); break;
    case 'prayer-off': prayer = null; ls.set('nun.prayer', null); render(); break;
    case 'khatm':
      if (khatm.has(s)) { khatm.delete(s); ls.set('nun.khatm', [...khatm]); toast(T('Sourate décochée.')); } else finishSurah(s);
      el.setAttribute('aria-pressed', khatm.has(s));
      el.innerHTML = khatm.has(s) ? `${I.check}${T`Sourate terminée`}` : T`Marquer comme terminée`;
      break;
    case 'khatm-reset':
      if (confirm(T('Recommencer ta khatma ? Les sourates cochées seront décochées.'))) { khatm.clear(); ls.set('nun.khatm', []); render(); }
      break;
    case 'nom': goNom(nm.i + +d.v); break;
    case 'lec': goLec(+d.v); break;
    case 'lec-rep': lc.pick = +d.v; drawLec(); break;
    case 'lec-next': location.replace('#/apprendre/' + d.v); break;
    case 'compass': askCompass().call(DeviceOrientationEvent).then((r) => { if (r === 'granted') { stopCompass(); startCompass(); setTimeout(() => { if ($('.qib') && qb.h == null) toast(T('Aucune boussole trouvée sur cet appareil.')); }, 2000); } else toast(T('Sans la boussole, Nūn montre seulement l’angle.')); }).catch(() => {}); break;
    case 'juz': {
      const [, y] = ramadan() || [0, 0], l = juzRead(y), k = +d.v;
      if (!y) break;
      l.has(k) ? l.delete(k) : l.add(k);
      ls.set('nun.juz', juz = { y, l: [...l] });
      if (navigator.vibrate) navigator.vibrate(8);
      render(); $(`.trente [data-v="${k}"]`)?.focus({ preventScroll: true });
      break;
    }
    case 'dhikr': tapDhikr(); break;
    case 'dhikr-nav': goDhikr(+d.v); break;
    case 'dhikr-first': ds.j = ds.list.findIndex((x) => dhikrCount(x.id) < x.n); drawDhikr(); break;
    case 'hgo': e.preventDefault(); location.replace(el.getAttribute('href')); break; // le retour ramène à la liste, pas au hadith d'avant
    case 'aid': prefs.aid = prefs.aid === d.v ? '' : d.v; savePrefs(); renderPlayer(); break;
    case 'dhikr-play':
      if (dhikrAudio.src === d.src && !dhikrAudio.paused) { dhikrAudio.pause(); break; }
      A().pause(); dhikrAudio.src = d.src; dhikrAudio.play().catch(() => toast(T('Audio indisponible. Vérifie ta connexion ou télécharge la sourate pour l’écouter hors-ligne.')));
      break;
    case 'hfav': {
      const c = d.c, n = +d.n, h = hmem.get(c + ':' + n);
      if (isHfav(c, n)) { hfav = hfav.filter((x) => !(x.c === c && x.n === n)); toast(T('Retiré des favoris.')); }
      else if (h) { hfav.push({ c, n, ar: h.ar, tr: h.tr }); toast(T('Ajouté aux favoris.')); }
      else break;
      ls.set('nun.hfav', hfav);
      el.setAttribute('aria-pressed', isHfav(c, n));
      break;
    }
    case 'hcard': {
      const h = hmem.get(d.c + ':' + d.n);
      if (!h) break;
      toast(T('Création de l’image…'));
      drawTextCard({ ar: h.ar, fr: h.tr }, HCOLS[d.c][1], `${HCOLS[d.c][0].toUpperCase()} · ${d.n}`, '#4b3a2a')
        .then((cv) => saveCard(cv, `nun-hadith-${d.c}-${d.n}.png`, T('Image du hadith enregistrée.'))).catch(() => toast(T('Impossible de créer l’image.')));
      break;
    }
    case 'word': renderWordSheet(s, i, +d.k).catch(() => toast(T('Texte indisponible hors-ligne.'))); break;
    case 'word-play': if (d.src) playWord(d.src, +d.n); break;
    case 'sheet': renderSheet(); break;
    case 'close-sheet': closeSheet(); break;
    case 'backup': saveBackup(); break;
    case 'backup-pick': pickBackup(); break;
    case 'restore': restoreBackup(); break;
    case 'rp': rp.k = +d.v; $$('[data-act="rp"]').forEach((b, k) => b.setAttribute('aria-checked', k === rp.k)); break;
    case 'rp-page': rp.t = ''; $('#rpw').remove(); break;
    case 'rp-send': sendReport(); break;
  }
});

// Recherche dans tout le Coran (traduction française), via alquran.cloud.
let searchTimer = 0;
function searchText(q) {
  const box = $('#qtext');
  if (!box) return;
  clearTimeout(searchTimer);
  const word = q.trim();
  if (word.length < 3 || /^\d+$/.test(word)) { box.innerHTML = ''; return; }
  box.innerHTML = `<p class="spin">${T`Recherche dans le Coran…`}</p>`;
  searchTimer = setTimeout(async () => {
    try {
      const res = await fetch(`https://api.alquran.cloud/v1/search/${encodeURIComponent(word)}/all/${lang()[0]}`);
      const j = res.ok ? await res.json() : null;
      if (!box.isConnected || $('#q')?.value.trim() !== word) return;
      const m = j && j.data && j.data.matches ? j.data.matches : [];
      const rx = new RegExp(word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
      box.innerHTML = m.length ? `<h2 class="sec">${T`Dans le Coran`} <span class="muted" style="font-size:14px;font-weight:500">${j.data.count > 1 ? T`${j.data.count} versets` : T`${j.data.count} verset`}</span></h2>
        <ul class="hits">${m.slice(0, 40).map((h) => `<li><a href="#/lire/${h.surah.number}/${h.numberInSurah}"><small>${NAMES_LATIN[h.surah.number - 1]} · ${h.surah.number}:${h.numberInSurah}</small><span>${esc(h.text).replace(rx, (x) => `<mark>${x}</mark>`)}</span></a></li>`).join('')}</ul>`
        : `<p class="muted" style="margin-top:18px">${T`Aucun verset ne contient ce mot.`}</p>`;
    } catch {
      if (box.isConnected) box.innerHTML = `<p class="muted" style="margin-top:18px">${T`La recherche dans le texte demande une connexion.`}</p>`;
    }
  }, 450);
}

document.addEventListener('input', (e) => {
  if (e.target.id === 'rq') { // filtre de la page Récitateurs
    const q = e.target.value.trim().toLowerCase();
    let n = 0;
    $$('#view .rtile').forEach((t) => { const on = !q || t.dataset.name.includes(q); t.hidden = !on; if (on && t.closest('#rall')) n++; });
    $$('#view .rsec').forEach((h) => { h.hidden = !!q && h.nextElementSibling.id !== 'rall'; });
    $$('#view .rgrid').forEach((g) => { if (g.id !== 'rall') g.hidden = !!q; });
    $('#rnone').hidden = n > 0;
    return;
  }
  if (e.target.id !== 'q') return;
  const q = e.target.value;
  $('#slist').innerHTML = surahRows(e.target.dataset.r, q);
  const vs = $('#qvoices');
  if (vs) { vs.innerHTML = voiceChips(q); searchText(q); }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { if ($('#layer .sheet')) closeSheet(); else if (st.open) closePlayer(); }
  if (e.target.matches?.('.track') && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); goAyah(st.i + (e.key === 'ArrowRight' ? 1 : -1)); }
  if ($('.ds') && !st.open && !prefs.tv) {
    if (e.target.matches?.('input')) return; // le curseur des noms garde ses flèches
    if (e.key === ' ' && $('.ds[data-act="dhikr"]') && !e.target.closest?.('button')) { e.preventDefault(); return tapDhikr(); }
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); return stepDs(e.key === 'ArrowRight' ? 1 : -1); }
    if (e.key === 'Escape') return history.back();
  }
  if (e.key === ' ' && !e.target.matches('input, button, a, [role="slider"]') && st.r) { e.preventDefault(); toggle(); }
});

window.addEventListener('hashchange', () => { closeSheet(true); render(); if (!/^#\/lire\/\d+\/\d+/.test(location.hash)) toTop(); });
window.addEventListener('pagehide', () => ls.set('nun.stats', stats));
setInterval(() => {
  if (prefs.theme === 'auto') applyTheme();
  if (prayerStale()) return refreshPrayer(); // minuit passé : horaires du nouveau jour
  const np = nextSky(), el = $('#pleft');
  if (np && el) { if (el.dataset.k !== np.k) render(); else el.textContent = T`dans ${leftLabel(np.left)}`; }
}, 60000);
document.addEventListener('input', (e) => { if (e.target.id === 'nomr') goNom(+e.target.value - 1, true); });
document.addEventListener('change', (e) => {
  if (e.target.id === 'tl') {
    prefs.tl = e.target.value;
    savePrefs();
    st.verses = null; st.vs = 0; // le lecteur recharge le texte dans la nouvelle langue
    if (route === 'profil') render(); else fillRead();
    if (st.r) getSurah(st.s).then((v) => { st.verses = v; st.vs = st.s; renderPlayer(); }).catch(() => {});
    return;
  }
  if (e.target.id !== 'pm') return;
  prefs.method = /^\d+$/.test(e.target.value) ? +e.target.value : e.target.value;
  savePrefs();
  toast(T('Recalcul des horaires…'));
  refreshPrayer();
});
if (history.state?.ov) history.replaceState(null, ''); // état d'un ancien overlay conservé par un rechargement

// Sortie du plein écran par le navigateur (Échap) : on quitte aussi le mode épuré.
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && st.zen) { st.zen = false; renderPlayer(); } wake(); });

// ---------- Lecteur : concentration ----------
// Pendant l'écoute, après 4 s sans geste, les boutons s'effacent : il ne reste que la sourate et le verset.
// Le premier toucher, clic ou touche ne fait que les réafficher.
let calmTimer = 0;
function wake() {
  const p = $('#player');
  clearTimeout(calmTimer); calmTimer = 0;
  const was = p.classList.contains('calm');
  p.classList.remove('calm');
  if (st.open && st.r && !A().paused && p.classList.contains('zen')) calmTimer = setTimeout(() => { calmTimer = 0; if (st.open && !$('#layer .sheet')) p.classList.add('calm'); }, 4000);
  return was;
}
['pointermove', 'pointerdown', 'keydown', 'wheel'].forEach((ev) => document.addEventListener(ev, () => { if (st.open) wake(); }, { passive: true, capture: true }));
$('#player').addEventListener('click', (e) => { if (e.target.closest('#player') && $('#player').dataset.waking) { e.preventDefault(); e.stopPropagation(); } }, true);
// Sur window : passe avant le réveil (document) pour savoir si les commandes étaient cachées au moment du toucher.
window.addEventListener('pointerdown', () => { $('#player').dataset.waking = st.open && $('#player').classList.contains('calm') ? '1' : ''; }, true);
// Entre deux versets, le son s'arrête un instant : seule une vraie pause (plus d'une seconde et demie) ramène les boutons.
players.forEach((p) => {
  p.addEventListener('play', () => { if (st.open && !calmTimer && !$('#player').classList.contains('calm')) wake(); });
  p.addEventListener('pause', () => setTimeout(() => { if (A().paused) { clearTimeout(calmTimer); calmTimer = 0; $('#player').classList.remove('calm'); } }, 1500));
});

// ---------- Télécommande (mode TV) ----------
// Flèches : on passe à l'élément le plus proche dans la direction ; OK valide ; Retour revient en arrière.
const BACK_KEYS = new Set(['GoBack', 'BrowserBack', 'Backspace']);
function moveFocus(dir) {
  const cur = document.activeElement && document.activeElement !== document.body ? document.activeElement.getBoundingClientRect() : null;
  const cx = cur ? cur.left + cur.width / 2 : 0, cy = cur ? cur.top + cur.height / 2 : 0;
  const isDir = (el) => { const r = el.getBoundingClientRect(), dx = r.left + r.width / 2 - cx, dy = r.top + r.height / 2 - cy; return dir === 'ArrowRight' ? dx > 4 : dir === 'ArrowLeft' ? dx < -4 : dir === 'ArrowDown' ? dy > 4 : dy < -4; };
  // On cherche d'abord dans la zone où se trouve le focus (page, barre du bas, menu), puis ailleurs.
  const zones = st.open ? [$('#player')] : $('#layer .sheet') ? [$('#layer .sheet')] : [$('#view'), $('#dock'), $('#side')];
  const here = zones.find((z) => z.contains(document.activeElement)) || zones[0];
  const pick = (scope) => $$('a[href], button:not([disabled]), select, input, [tabindex="0"]', scope).filter((el) => { const r = el.getBoundingClientRect(); return r.width && r.height && !el.closest('[hidden]') && getComputedStyle(el).visibility !== 'hidden'; });
  let els = pick(here);
  if (!cur) return els[0]?.focus();
  if (!els.some((el) => el !== document.activeElement && isDir(el))) els = zones.flatMap(pick);
  let best = null, bd = Infinity;
  for (const el of els) {
    if (el === document.activeElement) continue;
    if (!isDir(el)) continue;
    const r = el.getBoundingClientRect(), dx = r.left + r.width / 2 - cx, dy = r.top + r.height / 2 - cy;
    const along = dir === 'ArrowLeft' || dir === 'ArrowRight' ? Math.abs(dx) : Math.abs(dy), across = dir === 'ArrowLeft' || dir === 'ArrowRight' ? Math.abs(dy) : Math.abs(dx);
    const d = along + across * 2.5;
    if (d < bd) { bd = d; best = el; }
  }
  // Au centre : l'élément n'est jamais caché sous la barre du bas.
  if (!best) return;
  const row = best.closest('.rang'), on = row && !row.contains(document.activeElement) && $('.on', row);
  if (on) best = on; // en entrant dans un rang, on retrouve son choix au lieu d'en changer
  if (best.type === 'search') best.readOnly = true; // passer dessus n'ouvre pas le clavier de la TV, OK l'ouvre
  best.focus({ preventScroll: true });
  if (best.closest('.rang, .scene-tv')) { $('#view').scrollTop = 0; best.scrollIntoView({ block: 'nearest', inline: 'center' }); } // la scène reste entière
  else best.scrollIntoView({ block: 'center', inline: 'nearest' });
}
document.addEventListener('keydown', (e) => {
  const k = e.key, code = e.keyCode;
  // Touches multimédia des télécommandes et claviers
  if (k === 'MediaPlayPause' || k === 'MediaPlay' || k === 'MediaPause') { e.preventDefault(); return toggle(); }
  if (k === 'MediaTrackNext' || k === 'MediaFastForward') { e.preventDefault(); return skipSurah(1); }
  if (k === 'MediaTrackPrevious' || k === 'MediaRewind') { e.preventDefault(); return skipSurah(-1); }
  if (!prefs.tv) return;
  const typing = e.target.matches?.('input, select, textarea');
  if ((BACK_KEYS.has(k) && !typing) || code === 10009 || code === 461) { // 10009 Tizen, 461 webOS
    e.preventDefault();
    if ($('#layer .sheet')) closeSheet(); else if (st.open) closePlayer(); else if (location.hash && location.hash !== '#/') history.back();
    return;
  }
  if (k === 'Enter' && e.target.type === 'search' && e.target.readOnly) { e.preventDefault(); const q = e.target; q.readOnly = false; q.blur(); q.focus(); return; }
  // Haut et bas sortent toujours d'un champ ; gauche et droite y restent tant qu'il y a du texte à parcourir.
  const leave = e.target.matches?.('input') && (k === 'ArrowUp' || k === 'ArrowDown' || (e.target.type === 'search' && (e.target.readOnly || !e.target.value)));
  if (k.startsWith('Arrow') && (!typing || leave)) {
    e.preventDefault();
    if (st.open && $('#player').classList.contains('calm')) return; // la touche réaffiche seulement les commandes
    moveFocus(k);
  }
}, true);

// ---------- Retour en glissant depuis le bord gauche (comme sur iPhone) ----------
let edge = null;
document.addEventListener('touchstart', (e) => {
  const t = e.touches[0];
  edge = t.clientX < 24 && e.touches.length === 1 && !st.open && !$('#layer .sheet') && location.hash && location.hash !== '#/' ? { x: t.clientX, y: t.clientY, dx: 0 } : null;
}, { passive: true });
document.addEventListener('touchmove', (e) => {
  if (!edge) return;
  const t = e.touches[0], dx = t.clientX - edge.x, dy = t.clientY - edge.y;
  if (Math.abs(dy) > Math.abs(dx) && dx < 30) { edge = null; $('#view').style.transform = ''; return; } // c'est un défilement vertical
  edge.dx = Math.max(0, dx);
  const v = $('#view'); v.style.transition = 'none'; v.style.transform = `translateX(${edge.dx}px)`;
}, { passive: true });
document.addEventListener('touchend', () => {
  if (!edge) return;
  const v = $('#view'), go = edge.dx > 90;
  edge = null;
  v.style.transition = 'transform .22s ease';
  v.style.transform = go ? 'translateX(100%)' : '';
  setTimeout(() => { v.style.transition = ''; v.style.transform = ''; if (go) history.back(); }, go ? 200 : 230);
}, { passive: true });

// ---------- Gestes tactiles ----------
// Lecteur : glisser vers le bas pour fermer, gauche/droite pour changer de verset.
// Mini-lecteur : gauche/droite pour changer de verset, vers le haut pour ouvrir. Feuilles : vers le bas pour fermer.
let swipe = null;
document.addEventListener('touchstart', (e) => {
  const t = e.touches[0], zone = e.target.closest('#player, .mini, .sheet, .ds, .hread');
  swipe = zone && e.touches.length === 1 && !e.target.closest('.track, input, select') ? { zone, x: t.clientX, y: t.clientY, at: Date.now(), top: e.target.closest('.p-bar, .grab') ? 0 : (e.target.closest('.p-scene') || zone).scrollTop } : null;
}, { passive: true });
document.addEventListener('touchend', (e) => {
  if (!swipe) return;
  const { zone, x, y, at, top } = swipe;
  swipe = null;
  const t = e.changedTouches[0], dx = t.clientX - x, dy = t.clientY - y;
  if (Date.now() - at > 700) return;
  const horiz = Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5;
  const down = dy > 70 && dy > Math.abs(dx) * 1.5 && top <= 0, up = dy < -50 && -dy > Math.abs(dx) * 1.5;
  if (zone.matches('.sheet')) { if (down) closeSheet(); return; }
  if (zone.matches('#player') && down) return closePlayer();
  if (horiz && zone.matches('.ds')) return stepDs(dx < 0 ? 1 : -1);
  if (zone.matches('.ds')) return;
  if (zone.matches('.hread')) { if (horiz) $$('.hnav [data-act="hgo"]').find((x) => x.classList.contains('amber') === dx < 0)?.click(); return; }
  if (horiz) {
    if (!st.r) return;
    skipSurah(dx < 0 ? 1 : -1);
    if (navigator.vibrate) navigator.vibrate(8);
    return;
  }
  if (up && zone.matches('.mini')) openPlayer();
}, { passive: true });

render();

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
