import { RECITERS, VERSES, NAMES_AR, NAMES_LATIN, CREDITS, CADRES, CALLI } from './data.js';
import { EN } from './i18n.js';
import { ADHKAR_FR, SOIR_FR, SOIR_EN, MOMENT } from './adhkar.js';
import { NAWAWI, LIVRES } from './titles.js';
import { ADHKAR_DATA } from './adhkar-data.js';
import { DOUA } from './doua.js';
import { NOMS, NVERS } from './noms.js';
import { LECONS } from './lecons.js';
import { KEEP, readBackup } from './backup.js';
import { lustre, viser, place, coupole } from './lustre.js';
import { barres, serie, somme, duree } from './stats.js';
import { PAGES, page, dessine, ajuste } from './mushaf.js';
import { phonetique } from './phonetique.js';

if (!CSS.supports('color', 'color-mix(in oklab, red, red)')) import('./compat.js').then((m) => m.start()).catch(() => {}); // TV d'avant 2023
const VERSION = 60; // la même que dans sw.js (vérifié par selfcheck)
const MAIL = ['hichamabdoulkarim', 'gmail.com'].join('@'); // reçoit les messages ; vide : « Contacter » et « Signaler une erreur » restent cachés
const COMPTEUR = 'nun-coran'; // code du compteur GoatCounter (xxx dans xxx.goatcounter.com) ; vide : rien n'est compté ni envoyé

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
// Phonétique : précise (ā ḥ ʿ, tirée de l'arabe) ou simple (celle d'alquran.cloud, à l'anglaise).
const phon = (a) => (prefs.phs === 'simple' ? a.ph : (a.pp = a.pp || phonetique(a.ar)));
const BISM_PH = () => (prefs.phs === 'simple' ? 'Bismillaahir Rahmaanir Raheem' : 'bismillāhir-raḥmānir-raḥīm');
const hasBism = (s) => s !== 1 && s !== 9;
const today = () => new Date().toLocaleDateString('sv-SE'); // AAAA-MM-JJ à l'heure locale (pas UTC)

const ls = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* stockage indisponible : on continue sans */ } }
};

// ---------- Préférences et données locales (rien n'est envoyé) ----------
const UI0 = (navigator.language || 'fr').toLowerCase().startsWith('fr') ? 'fr' : 'en';
const DEFAULTS = { ui: UI0, theme: 'auto', size: 28, font: 0, spacing: 1, tr: true, follow: true, chain: true, phs: 'precise', flow: false, mus: 'veillee', mt: 0, tv: /SmartTV|Tizen|Web0S|webOS|BRAVIA|Android TV|GoogleTV|AFT[A-Z]|CrKey|HbbTV|Roku|Viera|NetCast/i.test(navigator.userAgent), method: 'auto', asr: 0, tune: {}, tl: UI0 === 'en' ? 'en.sahih' : 'fr.hamidullah', ph: false, tajwid: false, ramadan: 0, trente: 0, lustre: true, aid: 'suivre', compte: true, rate: 1, whole: true, followed: ['alafasy', 'husary', 'muaiqly', 'minshawi'] };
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
const stats = { days: {}, verses: 0, r: {}, s: {}, ...ls.get('nun.stats', {}) }; // r, s : secondes par récitateur et par sourate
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
// Calendrier d'Umm al-Qura, décalable d'un jour dans les réglages quand le croissant est annoncé autrement. plus : dans combien de jours.
// prefs.trente : année où l'on jeûne un 30e jour alors que le calendrier n'en compte que 29.
function hijriDe(plus = 0) {
  try {
    const f = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { timeZone: prayer?.tz, day: 'numeric', month: 'numeric', year: 'numeric' });
    if (f.resolvedOptions().calendar !== 'islamic-umalqura') return null; // calendrier absent de ce navigateur
    const p = Object.fromEntries(f.formatToParts(Date.now() + (prefs.ramadan + plus) * 86400000).map((x) => [x.type, parseInt(x.value)]));
    if (p.month === 10 && prefs.trente === p.year) return p.day === 1 ? { day: 30, month: 9, year: p.year } : { ...p, day: p.day - 1 };
    return p;
  } catch { return null; }
}
// Jour de jeûne : [jour, année] ou null.
function ramadan() { const p = hijriDe(); return p?.month === 9 ? [p.day, p.year] : null; }
// La nuit précède son jour : après le Maghrib (21 h sans horaires), on est déjà au lendemain.
const soir = () => nowMin() >= (prayer ? toMin(pt('Maghrib')) : 1260);
// Le moment du Ramadan que l'app montre : k (jour, iftar, nuit, dix, aid), d le jour ou la nuit, n la durée du mois. null hors Ramadan.
function moment() {
  const s = soir(), p = prefs.lustre && hijriDe(s ? 1 : 0), m = nowMin(), hier = s && ramadan();
  if (!p) return null;
  if (hier && prayer && m - toMin(pt('Maghrib')) < 20) return { k: 'iftar', d: hier[0], n: 30 - (p.month === 10 && hier[0] === 29), y: hier[1] };
  if (p.month === 10 && p.day === 1) { const n = hijriDe(s ? 0 : -1)?.day || 30; return { k: 'aid', d: n, n, y: p.year }; }
  if (p.month !== 9) return null;
  const n = hijriDe(30 - p.day + (s ? 1 : 0))?.month === 9 ? 30 : 29;
  return { k: s || m < (prayer ? toMin(pt('Fajr')) : 240) ? (p.day > 20 ? 'dix' : 'nuit') : 'jour', d: p.day, n, y: p.year };
}
// Ce que le ciel de l'accueil compte : la prochaine prière, ou l'iftar et la fin du suhoor pendant Ramadan.
function nextSky() {
  const np = nextPrayer();
  if (!np || hijriDe(soir() ? 1 : 0)?.month !== 9) return np;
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
  const R = moment(), chez = route === '' && R; // l'accueil du Ramadan garde toujours la couleur de son moment
  const t = R && (chez || prefs.theme === 'auto') ? (R.k === 'aid' && (chez || !prefs.tv) ? 'jour' : 'nuit') : prefs.theme === 'auto' ? (day && !prefs.tv ? 'jour' : 'nuit') : prefs.theme;
  if (R) document.documentElement.dataset.ramadan = R.k; else delete document.documentElement.dataset.ramadan;
  const motif = R && route ? (t === 'jour' ? 'aid' : R.k) : ''; // la lumière de la roue sur le haut des autres pages, peinte une fois par moment
  if (motif && motif !== applyTheme.motif) { const u = coupole(applyTheme.motif = motif); document.documentElement.style.setProperty('--coupole', u ? `url(${u})` : 'none'); }
  document.documentElement.dataset.theme = t;
  document.documentElement.dataset.mus = prefs.mus;
  document.documentElement.classList.toggle('tv', !!prefs.tv);
  document.documentElement.style.setProperty('--ts', prefs.size / 28); // la traduction et la phonétique suivent la taille choisie
  $('meta[name="theme-color"]').content = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || '#070605';
}

// ---------- Icônes ----------
const svg = (body, fill = false) => `<svg viewBox="0 0 24 24" aria-hidden="true" ${fill ? 'fill="currentColor"' : 'fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"'}>${body}</svg>`;
const I = {
  play: svg('<path d="M8 5v14l11-7z"/>', true),
  pause: svg('<rect x="6" y="5" width="4" height="14" rx="1.2"/><rect x="14" y="5" width="4" height="14" rx="1.2"/>', true),
  prev: svg('<rect x="4" y="5" width="2.6" height="14" rx="1"/><path d="M20 5.6v12.8a.8.8 0 0 1-1.2.7L8.6 12.7a.8.8 0 0 1 0-1.4l10.2-6.4a.8.8 0 0 1 1.2.7z"/>', true),
  next: svg('<rect x="17.4" y="5" width="2.6" height="14" rx="1"/><path d="M4 5.6v12.8a.8.8 0 0 0 1.2.7l10.2-6.4a.8.8 0 0 0 0-1.4L5.2 4.9A.8.8 0 0 0 4 5.6z"/>', true),
  home: svg('<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>'),
  search: svg('<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>'),
  book: svg('<path d="M12 6c-2-1.5-5-2-8-1.5V19c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V4.5c-3-.5-6 0-8 1.5zM12 6v14.5"/>'),
  user: svg('<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4.5 4.5-6.5 8-6.5s7 2 8 6.5"/>'),
  grid: svg('<circle cx="6" cy="6" r="2"/><circle cx="18" cy="6" r="2"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>'),
  mic: svg('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'),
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
  image: svg('<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>')
};
// Portrait sous la lumière commune, cadré pour que tous les visages aient la même taille ; sans photo, le nom en calligraphie.
const calli = (l, w) => `<span class="calli${l[1] ? ' l2' : ''}" style="--em:${w}" lang="ar" dir="rtl" aria-hidden="true">${l.join('<br>')}</span>`;
const coupe = (ar) => { const m = ar.split(' '), k = m.length > 3 || /^(عبد|أبو)$/.test(m[0]) ? 2 : Math.max(1, m.length - 1); return [m.slice(0, k).join(' '), m.slice(k).join(' ')].filter(Boolean); };
const portrait = (r) => { const [z, x, y] = CADRES[r.id] || []; return r.photo ? `<img class="portrait" src="${r.photo}" alt="" style="--z:${z};--cx:${x};--cy:${y}">` : calli(coupe(r.ar), CALLI[r.id]); };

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
  const lens = els.map((el) => +el.dataset.n || $('.wi', el).textContent.replace(/[^ء-يٱ-ۓ]/g, '').length || 1), tot = lens.reduce((x, y) => x + y, 0);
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
  kara.els = [...$$(`.kv[data-v="${key}"]`).map((v) => $$('.w', v)), $$('.mus .mr.on .mw')].filter((l) => l.length);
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
    $$('.mw.ici').forEach((el) => el.classList.remove('ici'));
    if ($('.mus') && !st.pre) { const t = $('.mus-tr'); if (t.scrollHeight > t.clientHeight + 4) t.scrollTo({ top: f * (t.scrollHeight - t.clientHeight), behavior: 'smooth' }); } // traduction plus longue que sa place
    if ($('.mus') && !st.pre) for (const els of kara.els) if (els[cur]?.matches('.mw')) els[cur].classList.add('ici');
    if ($('.mus')) musVoir();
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
    <section class="sheet vsheet wsheet hide-sb" role="dialog" aria-modal="true" aria-label="${T`Mot ${k + 1}`}">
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

// La sourate d'après. Un juz lancé d'un bouton va jusqu'à sa fin, même quand « Enchaîner les sourates » est coupé.
function suite() {
  const s = (prefs.chain || st.juz) && nextAvail(st.r, st.s, 1);
  return s && !prefs.chain && !dansJuz(st.juz, s, 0) ? 0 : s;
}
function nextItem() {
  if (st.pre) return { pre: false, s: st.s, i: 0 };
  if (st.i + 1 < VERSES[st.s - 1]) return { pre: false, s: st.s, i: st.i + 1 };
  const s = suite();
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
  st.r = r; st.juz = 0;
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
  const { r } = st, s = suite(), key = r + ':' + s;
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
  const n = suite(), j = st.juz;
  if (n) { play(st.r, n); st.juz = j; return; }
  A().pause();
  sync();
}
function toggle() {
  if (!st.r) { const l = last || { r: voice(), s: 1, i: 0 }; return play(l.r, l.s, l.i); }
  if (A().paused) A().play().catch(() => {}); else pauseUser();
}

// ---------- Continuer écran verrouillé ou app quittée ----------
// iPhone : « lecture » et non « bruitage », sinon le système coupe le son au verrouillage.
if (navigator.audioSession) navigator.audioSession.type = 'playback';
let userPause = 0, sysPause = 0, hiddenAt = 0;
function pauseUser() { userPause = Date.now(); A().pause(); }
// Si le système coupe le son juste au moment où l'on quitte l'app, on relance. Plus tard, c'est un appel ou une autre app : on n'insiste pas.
function relance() {
  const now = Date.now();
  if (st.r && A().paused && !A().ended && document.hidden && now - hiddenAt < 3000 && now - sysPause < 3000 && userPause < sysPause - 50) A().play().catch(() => {});
}
document.addEventListener('visibilitychange', () => { if (document.hidden) { hiddenAt = Date.now(); relance(); } });
// Android ne garde en vie que les sons de plus de 5 secondes : verset par verset, un silence en boucle tient l'app éveillée.
const silence = /Android/.test(navigator.userAgent) ? new Audio() : null;
if (silence) {
  const n = 80000, v = new DataView(new ArrayBuffer(44 + n)), txt = (o, s) => [...s].forEach((c, k) => v.setUint8(o + k, c.charCodeAt(0)));
  txt(0, 'RIFF'); v.setUint32(4, 36 + n, true); txt(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); // PCM, mono
  v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); txt(36, 'data'); v.setUint32(40, n, true);
  new Uint8Array(v.buffer).fill(128, 44); // 128 : le zéro du son sur 8 bits
  silence.src = URL.createObjectURL(new Blob([v], { type: 'audio/wav' })); silence.loop = true;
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
  p.addEventListener('play', () => { if (p !== A()) return; if (silence && !st.cont) silence.play().catch(() => {}); if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'playing'; sync(); startKaraoke(); });
  p.addEventListener('pause', () => {
    if (p !== A()) return;
    sysPause = Date.now(); sync();
    setTimeout(relance, 100);
    setTimeout(() => { if (!A().paused) return; silence?.pause(); if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused'; }, 1500); // entre deux versets, le son ne s'arrête qu'un instant
  });
  p.addEventListener('timeupdate', () => {
    if (p !== A()) return;
    const t = p.currentTime;
    if (st.cont) contTick(t);
    if (!p.paused && t > lastT && t - lastT < 2) { const plus = (o, k) => { o[k] = (o[k] || 0) + t - lastT; }; plus(stats.days, today()); plus(stats.r, st.r); plus(stats.s, st.s); }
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
  const art = r.photo ? { src: new URL(r.photo, location.href).href, sizes: '512x512', type: 'image/webp' } : { src: new URL('icons/nun-512.png', location.href).href, sizes: '512x512', type: 'image/png' };
  navigator.mediaSession.metadata = new MediaMetadata({ title: st.cont && !st.tm ? NAMES_LATIN[st.s - 1] : T`${NAMES_LATIN[st.s - 1]} · verset ${st.i + 1}`, artist: r.name, album: 'Nūn', artwork: [art] });
}
if ('mediaSession' in navigator) {
  const ms = navigator.mediaSession;
  ms.setActionHandler('play', () => { if (A().paused) toggle(); });
  ms.setActionHandler('pause', pauseUser);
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
  return drawTextCard((await getSurah(s))[i], `سورة ${NAMES_AR[s - 1]}`, `${NAMES_LATIN[s - 1].toUpperCase()} · ${s}:${i + 1}`);
}
async function drawTextCard(v, headAr, headLat) {
  await Promise.all(["56px 'Amiri Quran'", '40px Amiri', "400 34px 'Bricolage Grotesque'"].map((f) => document.fonts.load(f).catch(() => {})));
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
  // Fond : brun vers noir, lumière douce en haut
  const g = ctx.createLinearGradient(0, 0, W * 0.35, H);
  g.addColorStop(0, '#2c2019'); g.addColorStop(1, '#070605');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W * 0.5, 0, 0, W * 0.5, 0, 900);
  glow.addColorStop(0, 'rgba(255,220,180,.22)'); glow.addColorStop(1, 'rgba(255,220,180,0)');
  ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  // En-tête : sourate en arabe, puis référence latine espacée
  ctx.direction = 'rtl'; ctx.fillStyle = 'rgba(255,240,226,.82)'; ctx.font = '44px Amiri, serif';
  ctx.fillText(headAr, W / 2, 150);
  ctx.direction = 'ltr'; ctx.fillStyle = '#e3c3a0'; ctx.font = LAT_FONT(24);
  ctx.letterSpacing = '4px'; ctx.fillText(headLat, W / 2, 200); ctx.letterSpacing = '0px';
  // Verset, centré verticalement dans la zone libre
  let y = TOP + (H - TOP - BOTTOM - L.h) / 2 + L.ar;
  ctx.direction = 'rtl'; ctx.fillStyle = '#fff6ec'; ctx.font = AR_FONT(L.ar);
  for (const l of L.aL) { ctx.fillText(l, W / 2, y); y += L.ar * 1.95; }
  // Séparateur : petit losange entre deux traits
  y += 55 - L.ar * 0.95;
  ctx.strokeStyle = 'rgba(227,195,160,.55)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(W / 2 - 70, y); ctx.lineTo(W / 2 - 14, y); ctx.moveTo(W / 2 + 14, y); ctx.lineTo(W / 2 + 70, y); ctx.stroke();
  ctx.fillStyle = '#e3c3a0'; ctx.beginPath(); ctx.moveTo(W / 2, y - 7); ctx.lineTo(W / 2 + 7, y); ctx.lineTo(W / 2, y + 7); ctx.lineTo(W / 2 - 7, y); ctx.fill();
  y += 55 + L.tr;
  ctx.direction = 'ltr'; ctx.fillStyle = 'rgba(255,244,232,.82)'; ctx.font = LAT_FONT(L.tr);
  for (const l of L.tL) { ctx.fillText(l, W / 2, y); y += L.tr * 1.5; }
  // Pied : marque discrète
  ctx.fillStyle = 'rgba(255,244,232,.18)'; ctx.fillRect(W / 2 - 30, H - 150, 60, 2);
  ctx.fillStyle = 'rgba(255,244,232,.62)'; ctx.font = LAT_FONT(28); ctx.letterSpacing = '10px';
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
const backBtn = (cls = 'icon-btn') => `<button class="${cls}" data-act="back" aria-label="${T`Retour`}">${I.back}</button>`;
const large = matchMedia('(min-width: 960px)');
const wide = () => prefs.tv || large.matches; // menu en haut, texte à gauche, image à droite
large.addEventListener('change', () => render());
// « Pays · Coran complet » ou « 105 sourates » quand le Coran n'est pas complet ; pays omis s'il n'est pas connu.
const rinfo = (r, tail) => [r.country && T(r.country), surahCount(r.id) < 114 ? T`${surahCount(r.id)} sourates` : tail].filter(Boolean).join(' · ');
const ligne = (href, t, s = '', right = '') => `<a class="ligne" href="${href}"><span><b>${t}</b>${s ? `<small>${s}</small>` : ''}</span>${right}${I.fwd}</a>`;
const fond = (img) => `<div class="fond" aria-hidden="true"><div class="visage">${img}</div></div>`;
const today2 = () => { const R = moment(), s = nextSky(); if (R && route === '') return R.k === 'aid' ? T`1 chawwal` : R.k === 'jour' ? T`${R.d} ramadan` : R.k === 'iftar' ? pt('Maghrib') : prayer ? `Fajr ${pt('Fajr')}` : T`Ramadan`; return s ? `${s.l} ${s.at}` : T`Aujourd'hui`; };
const haut = (left) => `<header class="haut">${left}<span class="acts"><a class="jour" href="#/jour">${today2()}</a><a class="icon-btn" href="#/recherche" aria-label="${T`Rechercher`}">${I.search}</a></span></header>`;

// ---------- Accueil : une sourate remplit l'écran, on glisse vers la suivante ----------
const hm = { r: null, s: 0, was: 0 }; // r : voix choisie à la télécommande, avant de lancer
const hv = () => hm.r || voice();
const homeAt = () => { const r = hv(); return st.r === r && st.s === hm.s ? st.i : last && last.r === r && last.s === hm.s ? last.i : 0; };
const homeOn = () => st.r === hv() && st.s === hm.s;
function homeSurahs() {
  const r = hv(), l = VERSES.map((_, k) => k + 1).filter((s) => hasSurah(r, s)), cur = st.r ? st.s : last ? last.s : 18;
  if (!l.includes(hm.s)) hm.s = l.includes(cur) ? cur : l[0];
  hm.was = st.s;
  return l;
}
// ---------- Accueil du Ramadan : le lustre des trente lampes ----------
const dansJuz = (j, s, i) => { const x = s * 1000 + i + 1, b = (k) => { const [a, v] = (JUZ[k - 1] || '115:1').split(':').map(Number); return a * 1000 + v; }; return j > 0 && x >= b(j) && x < b(j + 1); };
const juzNoms = (j, fin = j) => { const l = VERSES.map((_, k) => k + 1).filter((s) => dansJuz(j, s, 0) || dansJuz(fin, s, 0) || JUZ[j - 1].startsWith(s + ':')).map((s) => NAMES_LATIN[s - 1]); return l.length === 1 ? l[0] : l.length === 2 ? T`${l[0]} et ${l[1]}` : T`${l[0]} à ${l[l.length - 1]}`; };
const juzOn = (j) => st.r && dansJuz(j, st.s, st.i);
function juzGo(j) {
  if (juzOn(j)) return toggle();
  if (!st.r && last && dansJuz(j, last.s, last.i)) play(last.r, last.s, last.i);
  else { const [s, v] = JUZ[j - 1].split(':').map(Number), r = VERSES.every((_, k) => !dansJuz(j, k + 1, 0) || hasSurah(voice(), k + 1)) && hasSurah(voice(), s) ? voice() : 'alafasy'; play(r, s, v - 1); }
  st.juz = j;
}
function lusGo(R, j = R.d) {
  const on = juzOn(j), playing = on && !A().paused, cur = on ? st : !st.r && last && dansJuz(j, last.s, last.i) ? last : null, lu = juzRead(R.y).has(j), court = on || R.k === 'jour' || j !== R.d;
  const deux = j === 29 && R.n === 29, t = court ? (deux ? T`Juz 29 et 30` : T`Juz ${j}`) : deux ? T`Écouter les juz 29 et 30` : T`Écouter le juz ${j}`; // mois de 29 jours : les deux derniers juz le même jour
  return `<button class="rond" data-act="juz-go" data-v="${j}" aria-label="${playing ? T`Pause` : court ? T`Écouter ${t}` : t}">${playing ? I.pause : I.play}</button>
    <button class="go-t" data-act="${on ? 'open' : 'juz-go'}" data-v="${j}"><span>${t}<small>${cur ? `${NAMES_LATIN[cur.s - 1]}, ${T`verset ${cur.i + 1}`}` : juzNoms(j, deux ? 30 : j)}</small></span></button>
    <button class="lu" data-act="juz" data-v="${j}" aria-pressed="${lu}" aria-label="${lu ? T`${t} : lu` : T`Marquer ${t} comme lu`}">${I.check}<small>${lu ? T`Lu` : T`À lire`}</small></button>`;
}
// Jour choisi sur la roue ; 0 : aujourd'hui.
let vise = 0;
function lusPied(R) {
  const sky = nextSky(), dua = DOUA.iftar.l[0], en = prefs.ui === 'en', go = (j) => `<div class="go" id="lus-go">${lusGo(R, j)}</div>`;
  if (vise) {
    const e = R.k === 'aid' ? vise - R.n - (soir() ? 0 : 1) : vise - R.d + (soir() && R.k !== 'iftar' ? 1 : 0), d = new Date(Date.now() + e * 86400000), f = (o) => new Intl.DateTimeFormat(prefs.ui, { timeZone: prayer?.tz, ...o }).format(d);
    const q = R.k === 'aid' ? '' : e === 0 ? T`aujourd'hui` : e === -1 ? T`hier` : e === 1 ? T`demain` : e < 0 ? T`il y a ${-e} jours` : T`dans ${e} jours`;
    return `<div class="lus-j"><h1 aria-label="${T`${vise} ramadan`}">${vise}</h1><p><small>${f({ weekday: 'long' })}</small><b>${f({ day: 'numeric', month: 'short' })}</b><small>${q || '&nbsp;'}</small></p></div>${go(vise)}<button class="vers" data-act="auj">${R.k === 'aid' ? T`Revenir à l'Aïd` : T`Revenir à aujourd'hui`}</button>`;
  }
  const pied = R.k === 'jour' ? `<div class="lus-j"><h1 aria-label="${T`${R.d} ramadan`}">${R.d}</h1>${prayer ? `<p><small>${sky.l}</small><b>${sky.at}</b><small id="pleft" data-k="${sky.k}">${T`dans ${leftLabel(sky.left)}`}</small></p>` : ''}</div>${go()}`
    : R.k === 'iftar' ? `<h1 class="t">${T`C'est l'heure`}</h1><a href="#/doua/iftar"><p class="ar" lang="ar" dir="rtl">${dua.ar}</p><p class="fr">${en ? dua.en : dua.fr}</p></a>`
    : R.k === 'nuit' ? `<h1 class="t">${T`La nuit<br>du Coran`}</h1>${go()}`
    : R.k === 'dix' ? `<h1 class="t">${en ? T`${R.d}e nuit` : `${R.d}<sup>e</sup> nuit`}</h1><p class="ar" lang="ar" dir="rtl">سَلَٰمٌ هِىَ حَتَّىٰ مَطْلَعِ ٱلْفَجْرِ</p><p class="fr">${T`Elle est paix et salut jusqu'à l'apparition de l'aube.`}</p>${go()}`
    : `<h1 class="t">${T`Aïd<br>moubarak`}</h1><p class="fr">${T`Qu'Allah accepte ton jeûne et tes prières.`}</p>`;
  return `${pied}<a class="vers" href="#/sourates">${T`Toutes les sourates`}${I.fwd}</a>${R.k === 'aid' && R.n === 29 ? `<button class="vers" data-act="trente" data-v="${R.y}">${T`Je jeûne encore un jour`}</button>` : ''}`;
}
const lustreView = (R) => `<section class="ecran lus lus-${R.k}"><div class="lus-f" id="lustre"></div>${haut(`<span class="logo">NŪN</span>`)}
    <div class="anneau" id="anneau" role="slider" tabindex="0" aria-label="${T`Jours du Ramadan`}" aria-valuemin="1" aria-valuemax="${R.n}"></div>
    ${ls.get('nun.roue', 0) ? '' : `<p class="aide" id="aide">${T`Fais tourner la roue`}</p>`}
    <div class="pied" id="pied">${lusPied(R)}</div></section>`;
// Lampes allumées : un jour de jeûne accompli par lampe ; celle du jour se remplit de l'aube au Maghrib.
function lampes(R) {
  if (R.k === 'aid') return R.n;
  if (R.k === 'iftar') return R.d;
  if (R.k !== 'jour') return R.d - 1;
  const c = skyNow();
  return R.d - 1 + (c.day ? Math.round(Math.max(.02, Math.min(.98, c.d)) * 100) / 100 : nowMin() < 720 ? .02 : .98);
}
// La roue prend la place que le texte d'aujourd'hui lui laisse, sur tous les écrans.
function poserLustre() {
  const box = $('#lustre'), R = box && moment();
  if (!R) return;
  const w = box.clientWidth, h = box.clientHeight, pied = $('#pied'), max = prefs.tv ? 9e5 : 1.7e6, e = { k: R.k, d: vise || R.d, n: R.n, on: lampes(R), lu: juzRead(R.y) };
  if (!pied) return void lustre(box, e, { x: w / 2, y: h / 2, r: Math.min(w, h) * .43, bas: 3, max });
  let g;
  if (wide()) g = { x: w * .7, y: h * .53, r: Math.min(h * .41, w * .26), bas: 1, large: true, max };
  else {
    if (!vise || !poserLustre.y || poserLustre.h !== h) { poserLustre.y = pied.offsetTop - 14; poserLustre.h = h; } // choisir un jour ne déplace pas la roue
    const haut = 64, y1 = poserLustre.y, r = Math.max(60, Math.min(w * .445, (y1 - haut) / 2.14));
    g = { x: w / 2, y: Math.max(haut + r * 1.07, Math.min(h * .335, y1 - r * 1.07)), r, bas: y1 / h, max };
  }
  const an = $('#anneau');
  an.hidden = !lustre(box, e, g); // sans WebGL, pas de roue à tourner
  Object.assign(an.style, { left: g.x - g.r * 1.06 + 'px', top: g.y - g.r * 1.06 + 'px', width: g.r * 2.12 + 'px', height: g.r * 2.12 + 'px' });
  const j = vise || R.d;
  an.setAttribute('aria-valuenow', j); an.setAttribute('aria-valuetext', T`${j} ramadan`);
}
function choisir(j, direct) {
  const R = moment(), an = $('#anneau');
  if (!R || !an) return;
  const d = viser(j, direct), v = d === R.d && R.k !== 'aid' ? 0 : d;
  if ($('#aide')) { $('#aide').remove(); ls.set('nun.roue', 1); }
  if (v === vise) return;
  vise = v;
  $('#pied').innerHTML = lusPied(R);
  an.setAttribute('aria-valuenow', d); an.setAttribute('aria-valuetext', T`${d} ramadan`);
  if (navigator.vibrate) navigator.vibrate(4);
}
// Le doigt entraîne la roue ; une touche amène la lampe en haut, ou la lune ramène à aujourd'hui.
let tour = null;
const angleSur = (e) => { const b = $('#anneau').getBoundingClientRect(), x = e.clientX - b.left - b.width / 2, y = e.clientY - b.top - b.height / 2; return { a: Math.atan2(x, -y), l: Math.hypot(x, y) / (b.width / 2.12) }; };
document.addEventListener('pointerdown', (e) => {
  if (e.target.id !== 'anneau' || e.button) return;
  const { a, l } = angleSur(e);
  if (l > 1.06) return;
  tour = { a, l, p: place(), bouge: 0, v: 0, t: e.timeStamp };
  e.target.setPointerCapture(e.pointerId);
});
document.addEventListener('pointermove', (e) => {
  const R = tour && $('#anneau') && moment();
  if (!R) return;
  const { a, l } = angleSur(e), d = Math.atan2(Math.sin(a - tour.a), Math.cos(a - tour.a)), pas = 2 * Math.PI / R.n;
  tour.a = a; tour.bouge += Math.abs(d) * l;
  if (l < .2 || tour.bouge < .05) return;
  tour.v = .6 * tour.v + .4 * (-d / pas) / Math.max(1, e.timeStamp - tour.t); tour.t = e.timeStamp;
  tour.p -= d / pas;
  choisir(tour.p, true);
});
const lacher = (e) => {
  const o = tour, R = o && $('#anneau') && moment();
  tour = null;
  if (!R) return;
  if (o.bouge >= .05) return choisir(Math.round(o.p + (e.timeStamp - o.t < 80 ? Math.max(-6, Math.min(6, o.v * 160)) : 0))); // un geste vif lance la roue
  if (e.type === 'pointercancel') return;
  if (o.l < .4) return auj();
  choisir(Math.round(o.p + o.a / (2 * Math.PI / R.n)));
};
document.addEventListener('pointerup', lacher);
document.addEventListener('pointercancel', lacher);
function auj() {
  const R = moment();
  if (!R || !$('#pied')) return;
  viser(R.d); vise = 0;
  keepFocus($('#pied'), lusPied(R));
  $('#anneau').setAttribute('aria-valuenow', R.d);
}
// Clavier et télécommande, quand la roue est choisie : gauche et droite la font tourner, bas revient au texte.
function roueJours(k) {
  if (document.activeElement?.id !== 'anneau') return false;
  const c = (vise || moment()?.d || 1);
  if (k === 'ArrowLeft' || k === 'ArrowRight') { choisir(c + (k === 'ArrowRight' ? 1 : -1)); return true; }
  if (k === 'ArrowDown' || k === 'Enter') { $('#pied button, #pied a')?.focus({ preventScroll: true }); return true; }
  return false;
}
window.addEventListener('resize', poserLustre);
document.fonts?.ready.then(poserLustre);

function homeView() {
  const R = route === '' && moment();
  if (R) return lustreView(R);
  const l = homeSurahs(), r = RBY[hv()];
  if (prefs.tv) return roueView('sourates', { img: portrait(r), items: l.map((s) => ({ id: s, t: NAMES_LATIN[s - 1] })), at: hm.s });
  return `<section class="ecran acc">${fond(portrait(r))}${haut(`<span class="logo">NŪN</span>`)}
    <h1 class="sr">${T`Accueil`}</h1>
    <div class="pellicule hide-sb" id="pel" role="group" aria-label="${T`Sourates`}">${l.map((s) => `<button data-act="pel" data-s="${s}" class="${s === hm.s ? 'on' : ''}" style="--n:${NAMES_LATIN[s - 1].length}">${NAMES_LATIN[s - 1]}</button>`).join('')}</div>
    <div class="sous" id="sous">${homeSous()}</div></section>`;
}
function homeSous() {
  const on = homeOn(), playing = on && !A().paused, i = homeAt();
  return `<a class="qui" href="#/recitateurs">${esc(RBY[hv()].name)}${I.fwd}</a>
    <div class="go"><button class="rond" data-act="home-go" aria-label="${playing ? T`Pause` : T`Écouter ${NAMES_LATIN[hm.s - 1]}, sourate ${hm.s}`}">${playing ? I.pause : I.play}</button>
      <button class="go-t" data-act="${on ? 'open' : 'home-go'}">${on ? (st.cont && !st.tm ? T`En cours` : T`Verset ${i + 1}`) + I.fwd : i ? T`Reprendre au verset ${i + 1}` : T`Écouter`}</button>
      <span class="pas"><button class="icon-btn" data-act="home-pas" data-v="-1" aria-label="${T`Sourate précédente`}">${I.back}</button><button class="icon-btn" data-act="home-pas" data-v="1" aria-label="${T`Sourate suivante`}">${I.fwd}</button></span></div>`;
}
function homeGo() {
  if (homeOn()) return prefs.tv && !A().paused ? openPlayer() : toggle();
  const r = hv(), i = homeAt();
  play(r, hm.s, i);
}
// Déplacement demandé par un bouton : tant que la page glisse, le défilement ne choisit pas ; une fois arrêtée, il reprend la main.
const verrou = (o, pick, ms) => { clearTimeout(o.to); o.to = setTimeout(() => { o.to = 0; pick(); }, ms); };
const pl = { to: 0 };
function pelPick() {
  const pel = $('#pel');
  if (!pel) return;
  const x = pel.scrollLeft + pel.firstElementChild.offsetLeft;
  let best = null, d = Infinity;
  for (const b of pel.children) { const e = Math.abs(b.offsetLeft - x); if (e < d) { d = e; best = b; } }
  homePick(+best.dataset.s);
}
function pelGo(s, smooth = true) {
  const pel = $('#pel'), b = pel && $(`[data-s="${s}"]`, pel);
  if (!b) return;
  verrou(pl, pelPick, 200);
  pel.scrollTo({ left: b.offsetLeft - pel.firstElementChild.offsetLeft, behavior: smooth ? 'smooth' : 'auto' });
  homePick(s);
}
function homePick(s) {
  if (s === hm.s && $('#pel .on')?.dataset.s === String(s)) return;
  hm.s = s;
  $$('#pel button').forEach((b) => b.classList.toggle('on', +b.dataset.s === s));
  keepFocus($('#sous'), homeSous());
}
const homePas = (d) => { const l = homeSurahs(), k = l.indexOf(hm.s) + d; if (l[k]) pelGo(l[k]); };
function setupHome() {
  const pel = $('#pel');
  if (!pel) return;
  pelGo(hm.s, false);
  document.fonts?.ready.then(() => pel.isConnected && pelGo(hm.s, false)); // la police change la largeur des noms
  pel.addEventListener('scroll', () => (pl.to ? verrou(pl, pelPick, 200) : pelPick()), { passive: true });
  let t = 0;
  pel.addEventListener('wheel', (e) => { // molette de souris : une sourate par cran
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    e.preventDefault();
    if (Date.now() - t > 260) { t = Date.now(); homePas(e.deltaY > 0 ? 1 : -1); }
  }, { passive: false });
}
// Appelée à chaque verset : l'accueil suit la sourate qui joue, sans se redessiner.
function syncHome() {
  if ($('#lus-go')) { const R = moment(); if (R) keepFocus($('#lus-go'), lusGo(R, vise || R.d)); }
  if (!$('#pel') && !$('#roue')) return;
  if (route !== '' && route !== 'sourates') return;
  const moved = st.r && st.s !== hm.was;
  if (moved && hm.r && hm.r !== st.r) hm.r = null;
  if (moved) { hm.was = st.s; if ($('#pel')) pelGo(st.s); else roueSet(rl.items.findIndex((x) => x.id === st.s)); }
  if ($('#sous')) keepFocus($('#sous'), homeSous());
  if ($('#rdet')) roueDet();
}

// ---------- La roue : des noms sous le pouce, celui du milieu grandit et l'image change avec lui ----------
const rl = { page: '', items: [], k: 0, at: {}, to: 0, vis: 0 };
function roueView(page, { img, items, at, top = '' }) {
  Object.assign(rl, { page, items });
  rl.k = Math.max(0, items.findIndex((x) => x.id === at));
  return `<section class="ecran r-${page}">${fond(img)}${top}
    <div class="roue hide-sb" id="roue" role="group">${items.map((x, k) => `<button data-act="roue" data-k="${k}" tabindex="${k === rl.k ? 0 : -1}" class="${roueCls(k)}" style="--n:${x.t.length}"><span>${x.t}</span></button>`).join('')}</div>
    <div class="rdet" id="rdet"></div></section>`;
}
const roueCls = (k) => 'd' + Math.min(4, Math.abs(k - rl.k));
function roueDet() {
  const x = rl.items[rl.k], box = $('#rdet');
  if (!x || !box) return;
  let html = '';
  if (rl.page === 'sourates') { hm.s = x.id; const on = homeOn(), i = homeAt(); html = `<b>${on ? (A().paused ? T`En pause` : T`En cours`) : i ? T`Reprendre au verset ${i + 1}` : T`Écouter`}</b><p>${esc(RBY[hv()].name)}<small>${T`Gauche et droite : changer de voix · Retour : menu`}</small></p>`; }
  if (rl.page === 'voix') html = `<button class="rond" data-act="voix-go" aria-label="${T`Écouter ${x.t}`}">${st.r === x.id && !A().paused ? I.pause : I.play}</button><a href="#/recitateur/${x.id}">${x.sub}${I.fwd}</a>`;
  if (rl.page === 'plus') html = `<a class="icon-btn" href="#/${x.id}" aria-label="${x.t}">${I.fwd}</a><p>${x.sub}</p>`;
  keepFocus(box, html);
  const n = $('#rnum'); if (n) n.textContent = `${rl.k + 1} / ${rl.items.length}`;
}
// Le nom choisi change tout de suite ; l'image attend que le doigt (ou la télécommande) s'arrête.
function rouePick(k) {
  if (k === rl.k || !rl.items[k]) return;
  rl.k = k; rl.at[rl.page] = rl.items[k].id;
  $$('#roue button').forEach((b, j) => { const c = roueCls(j); if (b.className !== c) { b.className = c; b.tabIndex = j === k ? 0 : -1; } });
  roueDet();
  if (rl.items[k].img) roueImg(() => rl.items[rl.k].img());
}
function roueImg(html) {
  clearTimeout(rl.vis);
  rl.vis = setTimeout(() => {
    const v = $('.visage');
    if (!v) return;
    v.innerHTML = html();
    v.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 420, easing: 'ease-out' });
  }, 160);
}
function roueScroll() {
  const box = $('#roue');
  if (box) rouePick(Math.max(0, Math.min(rl.items.length - 1, Math.round(box.scrollTop / box.firstElementChild.offsetHeight))));
}
function roueSet(k, smooth = true) {
  const box = $('#roue');
  if (!box || !rl.items[k]) return;
  verrou(rl, roueScroll, 200);
  box.scrollTo({ top: k * box.firstElementChild.offsetHeight, behavior: smooth ? 'smooth' : 'auto' });
  const f = box.contains(document.activeElement);
  rouePick(k);
  if (f) box.children[k].focus({ preventScroll: true });
}
function setupRoue() {
  const box = $('#roue');
  if (!box) return;
  roueSet(rl.k, false); roueDet();
  box.addEventListener('scroll', () => (rl.to ? verrou(rl, roueScroll, 200) : roueScroll()), { passive: true });
}
function roueOpen() {
  const x = rl.items[rl.k];
  if (rl.page === 'sourates') return homeGo();
  if (rl.page === 'voix' && prefs.tv) { hm.r = x.id; location.hash = moment() ? '#/sourates' : '#/'; return; } // à la télé, on choisit ensuite la sourate sur l'accueil
  location.hash = '#/' + (rl.page === 'voix' ? 'recitateur/' : '') + x.id;
}
// Flèches du clavier et de la télécommande. Renvoie true quand la roue a pris la touche.
function roueKey(key) {
  const box = $('#roue'), f = document.activeElement;
  if (!box || st.open || $('#layer .sheet')) return false;
  const back = () => box.children[rl.k].focus({ preventScroll: true });
  if ($('#side').contains(f) || $('#dock').contains(f)) { if (key === ($('#side').contains(f) ? 'ArrowDown' : 'ArrowUp')) { back(); return true; } return false; }
  if (!box.contains(f)) back();
  if (key === 'ArrowDown') roueSet(rl.k + 1);
  else if (key === 'ArrowUp') { if (rl.k) roueSet(rl.k - 1); else $('#side [aria-current]')?.focus(); }
  else if (rl.page === 'sourates') homeVoix(key === 'ArrowRight' ? 1 : -1);
  else if (key === 'ArrowRight') { if (box.contains(f)) $('#rdet button, #rdet a')?.focus(); }
  else if (box.contains(f)) $('#side [aria-current]')?.focus();
  return true;
}
const VOIX = [...RECITERS].sort((a, b) => a.short.localeCompare(b.short, 'fr', { sensitivity: 'base' }));
function homeVoix(d) {
  const l = VOIX.filter((r) => hasSurah(r.id, hm.s)), r = l[(l.findIndex((x) => x.id === hv()) + d + l.length) % l.length];
  hm.r = r.id;
  roueDet();
  roueImg(() => { const s = homeSurahs(); if (s.length !== rl.items.length) setTimeout(render); return portrait(RBY[hv()]); });
}
function surahRows(r, q, l = VERSES.map((_, k) => k + 1)) {
  const needle = fold((q || '').trim());
  const rows = [];
  for (const n of l) {
    const latin = NAMES_LATIN[n - 1], ar = NAMES_AR[n - 1];
    if (needle && !surahMatch(n, needle)) continue;
    const on = st.r === r && st.s === n;
    if (!hasSurah(r, n)) { rows.push(`<li class="off"><span class="srow"><span class="n">${n}</span><span class="t"><b>${latin}</b><small>${T`Non disponible pour cette voix`}</small></span><span class="ar" lang="ar" dir="rtl">${ar}</span></span></li>`); continue; }
    const done = downloaded.has(dlKey(r, n));
    rows.push(`<li>
      <button class="srow ${on ? 'on' : ''}" data-act="play" data-r="${r}" data-s="${n}" aria-label="${T`Écouter ${latin}, sourate ${n}`}">
        <span class="n">${n}</span><span class="t"><b>${latin}</b></span><span class="ar" lang="ar" dir="rtl">${ar}</span>
      </button>
      ${RBY[r].nodl || prefs.tv ? '' : `<button class="dl ${done ? 'done' : ''}" data-act="dl" data-r="${r}" data-s="${n}" aria-label="${done ? T`Disponible hors-ligne` : T`Télécharger ${latin}`}">${done ? I.check : I.dl}</button>`}
    </li>`);
  }
  return rows.length ? rows.join('') : `<li class="empty">${T`Aucune sourate ne correspond.`}</li>`;
}
const plat = (x) => fold(x).replace(/[^a-z0-9ء-ي]/g, '');
const surahMatch = (n, needle) => (/^\d+$/.test(needle) ? n === +needle : plat(needle) !== '' && (plat(NAMES_LATIN[n - 1]).includes(plat(needle)) || plat(NAMES_AR[n - 1]).includes(plat(needle))));

function reciterView(id) {
  const r = RBY[id] || RECITERS[0], fol = prefs.followed.includes(r.id);
  return `<div class="duo-p">${fond(portrait(r))}
    <div class="top">${backBtn()}<span class="acts"><button class="suivre" data-act="follow" data-r="${r.id}" aria-pressed="${fol}">${fol ? T`Suivi` : T`Suivre`}</button><button class="icon-btn" data-act="share-reciter" data-r="${r.id}" aria-label="${T`Partager ce récitateur`}">${I.share}</button></span></div>
    <div class="tete"><h1 class="two" style="--n:${r.short.length}">${esc(r.short)}<span>${rinfo(r, T`114 sourates`)}</span></h1><button class="rond" data-act="play" data-r="${r.id}" data-s="${nextAvail(r.id, 0, 1)}" aria-label="${T`Tout écouter`}">${I.play}</button></div>
    <label class="field">${I.search}<span class="sr">${T`Chercher une sourate`}</span><input id="q" type="search" placeholder="${T`Nom ou numéro de sourate`}" autocomplete="off" data-r="${r.id}"></label>
    <ul class="list" id="slist">${surahRows(r.id, '')}</ul></div>`;
}
const recitersView = () => roueView('voix', { img: portrait(RBY[rl.at.voix || voice()]), at: rl.at.voix || voice(),
  items: VOIX.map((r) => ({ id: r.id, t: esc(r.short), sub: rinfo(r, T`Coran complet`), img: () => portrait(r) })), top: `<h1 class="sr">${T`Récitateurs`}</h1>` + haut(`<span class="num" id="rnum">1 / ${RECITERS.length}</span>`) });

// ---------- Aujourd'hui : la course du soleil, les prières, et ce qui attend dans la journée ----------
const arcSvg = () => {
  const { d, day } = skyNow(), a = Math.PI * (1 - d), x = 178 + Math.cos(a) * 170, y = 190 - Math.sin(a) * 176;
  return `<svg class="arc ${day ? '' : 'nuit'}" viewBox="0 0 356 222" aria-hidden="true"><defs><radialGradient id="soleil"><stop offset="0" class="so-0"/><stop offset="1" class="so-1"/></radialGradient></defs>
    <path d="M8 190A170 176 0 0 1 348 190M-28 190H384"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="80" fill="url(#soleil)"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="8" class="astre"/></svg>`;
};
// Où en est le jour (0 au Fajr, 1 au Maghrib) ou la nuit. Sans horaires : 6 h à 18 h.
function skyNow() {
  const f = prayer ? toMin(pt('Fajr')) : 360, g = prayer ? toMin(pt('Maghrib')) : 1080, m = nowMin(), day = m >= f && m < g;
  return { day, d: day ? (m - f) / (g - f) : ((m - g + 1440) % 1440) / (1440 - g + f) };
}
const hijri = () => { try { return new Intl.DateTimeFormat(prefs.ui + '-u-ca-islamic-umalqura', { day: 'numeric', month: 'long' }).format(Date.now() + (prefs.ramadan - (prefs.trente && prefs.trente === hijriDe()?.year && hijriDe().month === 10 ? 1 : 0)) * 86400000); } catch { return ''; } };
const JUZ = ['1:1', '2:142', '2:253', '3:93', '4:24', '4:148', '5:82', '6:111', '7:88', '8:41', '9:93', '11:6', '12:53', '15:1', '17:1', '18:75', '21:1', '23:1', '25:21', '27:56', '29:46', '33:31', '36:28', '39:32', '41:47', '46:1', '51:31', '58:1', '67:1', '78:1'];
const juzPages = (j) => (j === 1 ? 21 : j === 30 ? 23 : 20); // mushaf de Médine, 604 pages
let juz = ls.get('nun.juz', { y: 0, l: [] }); // juz lus pendant ce Ramadan
const juzRead = (y) => new Set(juz.y === y ? juz.l : []);
const ramHead = ([day, y], sky) => {
  const read = juzRead(y);
  return `<div class="pr"><div><b class="tres">${day}</b><small>${day === 1 ? T`premier jour de jeûne` : T`jours de jeûne`}</small></div>${sky ? `<div><small>${sky.l}</small><b>${sky.at}</b><small id="pleft" data-k="${sky.k}">${T`dans ${leftLabel(sky.left)}`}</small></div>` : ''}</div>
    <div class="trente" role="group" aria-label="${T`Juz lus`}">${JUZ.map((_, k) => `<button data-act="juz" data-v="${k + 1}" aria-pressed="${read.has(k + 1)}" class="${read.has(k + 1) ? 'on' : ''} ${k + 1 === day ? 'auj' : ''}" aria-label="${T`Juz ${k + 1}`}"></button>`).join('')}</div>
    <p class="lead sm">${T`Un juz par jour. Touche un trait quand tu l'as lu.`}</p>`;
};
const ramLines = ([day, y]) => {
  const read = juzRead(y), nx = JUZ.findIndex((_, k) => !read.has(k + 1)) + 1, late = JUZ.filter((_, k) => k + 1 < day && !read.has(k + 1)).length;
  const s = !nx ? T`Terminée. Qu'Allah l'accepte de toi.` : T`Juz ${nx}, ${juzPages(nx)} pages` + (late > 1 ? T` · ${late} juz à rattraper` : nx === day ? T` · aujourd'hui` : nx > day ? T` · en avance` : '');
  return ligne('#/lire/' + (JUZ[nx - 1] || '1:1').replace(':', '/'), T`Ta khatma`, s) + ligne('#/doua/iftar', T`Doua de l'iftar`);
};
function jourView() {
  const np = nextPrayer(), sky = nextSky(), ram = ramadan(), vd = verseOfDay(), hd = hadithOfDay(), slot = isMorning() ? 'matin' : 'soir', m = nowMin();
  return `<div class="duo-j${moment() ? ' duo-l' : ''}"><div class="top">${backBtn()}<span class="mid">${ram ? T`Ramadan` : T`Aujourd'hui`}</span><span class="acts"><span class="muted">${ram ? ram[1] : hijri()}</span></span></div>
    ${moment() ? `<a class="ciel lus-c" id="lustre" href="#/" aria-label="${T`Jours du Ramadan`}"></a>` : `<div class="ciel">${arcSvg()}</div>`}
    <div class="jr">${ram ? ramHead(ram, sky) : prayer ? `<div class="pr"><div><small>${T`Prochaine prière` + (np.tomorrow ? T` · demain` : '')}</small><b>${np.l}</b><small id="pleft" data-k="${np.k}">${T`dans ${leftLabel(np.left)}`}</small></div><div><b>${np.at}</b></div></div>` : `<h1 class="two">${T`Horaires de prière`}<span>${T`Active-les : le soleil suivra le ciel de ta ville.`}</span></h1><button class="btn-grad big" data-act="prayer-on">${T`Activer`}</button>`}
    ${prayer ? `<div class="pl" aria-label="${T`Horaires de prière`}">${PRAYERS.map(([k, l]) => `<p class="${k === np.k ? 'on' : toMin(pt(k)) < m ? 'passe' : ''}"><span>${l}</span>${pt(k)}</p>`).join('')}</div>` : ''}
    <div class="lignes">${ram ? ramLines(ram) : ''}${ligne('#/adhkar', T(SLOTS[slot][1]), '', `<em>${dhikrLeft(slot)}</em>`)}
      ${ligne(`#/lire/${vd.s}/${vd.i + 1}`, T`Verset du jour`, `<span id="vday-fr">${NAMES_LATIN[vd.s - 1]}, ${vd.s}:${vd.i + 1}</span>`)}
      ${ligne(hUrl('nawawi', hd, 1), T`Hadith du jour`, `<span id="hday-tr">${hTitle('nawawi', hd)}</span>`)}
      ${prayer ? ligne('#/reglages/horaires', T`Régler les horaires`) : ''}</div></div></div>`;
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
const dsHtml = (slot) => `<section class="ds" data-act="dhikr" aria-label="${slotName(slot)}"></section>`;
const orne = (ar, w) => `<div class="orne">${calli(ar.split(' / '), w)}</div>`; // titre calligraphié en haut d'une page
function adhkarView(slot) {
  if (SLOTS[slot]) return dsHtml(slot);
  const now = isMorning() ? 'matin' : 'soir', other = now === 'matin' ? 'soir' : 'matin', [d, n] = dhikrDone(now);
  return `<div class="duo-o"><div class="top">${backBtn()}<span></span></div>${orne(now === 'matin' ? 'أذكار / الصباح' : 'أذكار / المساء', 1.91)}
    <div class="tete"><h1 class="two">${T(SLOTS[now][1])}<span>${dhikrLeft(now)}</span></h1><a class="rond" href="#/adhkar/${now}" aria-label="${d >= n ? T`Recommencer` : d ? T`Reprendre` : T`Commencer`}">${I.fwd}</a></div>
    <div class="lignes">${[other, 'priere'].map((k) => ligne('#/adhkar/' + k, T(SLOTS[k][1]), '', `<em>${dhikrLeft(k)}</em>`)).join('')}</div>
    <p class="credits">${T`Arabe, anglais et audio : Hisn al-Muslim (hisnmuslim.com). Phonétique et traduction française proposées par Nūn.`}</p></div>`;
}
// Séance : une invocation par écran. Toucher n'importe où compte ; à la fin du compte, on passe à la suivante.
const ds = { slot: '', list: [], j: 0, lock: false };
function fillAdhkar(slot) {
  if (!$('.ds')) return;
  ds.slot = slot; ds.list = getAdhkar(slot); ds.lock = false;
  if (ds.list.every((x) => dhikrCount(x.id) >= x.n)) resetDhikr(slot); // déjà terminés : on recommence du début
  ds.j = ds.list.findIndex((x) => dhikrCount(x.id) < x.n);
  drawDhikr();
}
function resetDhikr(slot) { if (dhikrDay.d === today()) Object.keys(dhikrDay.c).forEach((k) => { if (k.startsWith(slot + ':')) delete dhikrDay.c[k]; }); ls.set('nun.dhikr', dhikrDay); }
const sBar = (mid, right = '') => `<div class="ds-bar"><button class="icon-btn" data-act="back" aria-label="${T`Fermer`}">${I.back}</button><span>${mid}</span><span class="acts">${right}</span></div>`;
const fini = `<span class="fini">${I.check}</span>`;
function drawDhikr() {
  const box = $('.ds'), x = ds.list[ds.j];
  if (!box) return;
  const line = `<div class="ds-line" aria-hidden="true"><i style="width:${(ds.j / ds.list.length) * 100}%"></i></div>`;
  if (!x) {
    const left = ds.list.filter((y) => dhikrCount(y.id) < y.n).length;
    box.innerHTML = `${sBar('')}${line}<div class="ds-end">${left ? '' : fini}<h1>${left ? T`Il t'en reste ${left}` : slotName(ds.slot)}</h1><p>${left ? T`Tu peux les finir maintenant ou plus tard.` : T`Terminés. Qu'Allah les accepte de toi.`}</p>
      <button class="btn-grad big" data-act="${left ? 'dhikr-first' : 'back'}">${left ? T`Reprendre` : T`Fermer`}</button></div>`;
    return;
  }
  const k = dhikrCount(x.id), z = x.ar.length;
  box.innerHTML = `${sBar(slotName(ds.slot), `${x.audio ? `<button class="icon-btn" data-act="dhikr-play" data-src="${x.audio}" aria-label="${T`Écouter`}">${I.sound}</button>` : ''}<span class="cpt">${ds.j + 1} / ${ds.list.length}</span>`)}${line}
    ${x.q ? `<p class="ds-q">${esc(x.q)}</p>` : ''}
    <div class="ds-txt" data-len="${z < 60 ? 's' : z < 130 ? 'm' : z < 260 ? 'l' : 'xl'}"><div>
      <p class="ds-ar" lang="ar" dir="rtl">${esc(x.ar)}</p><p class="ds-ph">${esc(x.ph)}</p>${prefs.tr ? `<p class="ds-tr">${esc(x.tr)}</p>` : ''}</div></div>
    <div class="ds-foot"><button class="icon-btn" data-act="dhikr-nav" data-v="-1" aria-label="${T`Invocation précédente`}" ${ds.j ? '' : 'disabled'}>${I.back}</button>
      <button class="ds-n" data-act="dhikr" aria-label="${T`Compter`}"><svg viewBox="0 0 150 150" aria-hidden="true"><circle cx="75" cy="75" r="73"/><circle cx="75" cy="75" r="73" class="fait" transform="rotate(-90 75 75)"/></svg>${x.n > 1 ? `<b aria-live="polite">${k}</b>` : I.check}<small>${x.n > 1 ? T`sur ${x.n}` : T`Touche pour continuer`}</small></button>
      <button class="icon-btn" data-act="dhikr-nav" data-v="1" aria-label="${T`Invocation suivante`}">${I.fwd}</button></div>`;
  drawRing(k);
  fitDhikr();
}
// Réduit le texte juste assez pour qu'il tienne ; en dessous d'une taille lisible, seul ce texte défile.
function fitDhikr() {
  const t = $('.ds-txt');
  for (let z = 1; t && z > 0.72; z -= 0.04) { t.style.setProperty('--z', z.toFixed(2)); if (t.scrollHeight <= t.clientHeight + 1) break; }
}
// L'anneau se remplit à chaque fois ; la feuille de style fait glisser le trait.
function drawRing(k) {
  const x = ds.list[ds.j], c = $('.ds-n .fait');
  if (c && x) c.style.strokeDasharray = `${(Math.min(1, k / x.n) * 459).toFixed(1)} 460`;
  $('.ds-n')?.classList.toggle('plein', !!x && k >= x.n);
}
function tapDhikr() {
  const x = ds.list[ds.j];
  if (!x || ds.lock) return;
  if (dhikrCount(x.id) >= x.n) return goDhikr(1);
  const k = addDhikr(x.id, x.n), end = k >= x.n, j = ds.j, b = $('.ds-n b');
  if (b) b.textContent = k;
  drawRing(k);
  if (navigator.vibrate) navigator.vibrate(end ? [20, 40, 20] : 8);
  if (!end) return;
  ds.lock = true;
  if (ds.list.every((y) => dhikrCount(y.id) >= y.n)) { dhikrDay.t = { ...dhikrDay.t, [ds.slot]: new Date().toTimeString().slice(0, 5) }; ls.set('nun.dhikr', dhikrDay); }
  setTimeout(() => { ds.lock = false; if (ds.j === j && $('.ds')) goDhikr(1); }, x.n > 1 ? 650 : 420);
}
function goDhikr(dir) {
  if (ds.lock) return;
  dhikrAudio.pause();
  ds.j = Math.max(0, Math.min(ds.list.length, ds.j + dir));
  drawDhikr();
  $('.ds')?.animate?.([{ opacity: 0.2 }, { opacity: 1 }], { duration: 260 });
}
window.addEventListener('resize', () => { if ($('.ds') && ds.list[ds.j]) fitDhikr(); });
function douaView(k) {
  if (DOUA[k]) return dsHtml(k);
  return `<div class="duo-o"><div class="top">${backBtn()}<span></span></div>${orne('الدعاء', 1.99)}
    <h1 class="two">${T`Doua`}<span>${T`pour chaque moment`}</span></h1>
    <div class="lignes">${Object.entries(DOUA).map(([m, { t, l }]) => ligne('#/doua/' + m, LL(t), '', `<em>${l.length}</em>`)).join('')}</div>
    <p class="credits">${T`Arabe et audio : Hisn al-Muslim (hisnmuslim.com). Français : HadeethEnc.com quand l'invocation y figure, sinon traduction de Nūn comparée à la Citadelle du Musulman. Phonétique : Nūn.`}</p></div>`;
}
// ---------- Les 99 noms : un nom par écran ----------
const nm = { i: ls.get('nun.nom', 0) };
const nomCalli = (ar) => { const n = ar.replace(/[\u064b-\u0670]/g, '').length; return n > 12 ? calli(ar.split(' ').slice(0, 2).join(' ').length < ar.length ? [ar.split(' ').slice(0, 2).join(' '), ar.split(' ').slice(2).join(' ')] : ar.split(' '), 3.3) : calli([ar], Math.max(1.9, n * 0.43)); };
function drawNom(drag) {
  const box = $('.nom'), x = NOMS[nm.i] || NOMS[nm.i = 0], n = nm.i + 1;
  if (!box) return;
  ls.set('nun.nom', nm.i);
  const html = `${sBar('', `<span class="cpt">${n} / 99</span>`)}
    <div class="nomc"><div class="nomar">${nomCalli(x.ar)}</div><span class="sr" lang="ar">${x.ar}</span><h1>${esc(x.tl)}</h1><p class="nomfr">${esc(LL(x.m))}</p><p class="nomx">${esc(LL(x.x))}</p></div>
    <div class="nomv">${x.k ? `<small>${x.k === 1 ? T`Le nom n'est pas tel quel dans le Coran, mais son sens y est` : x.k === 2 ? T`Ce nom n'est pas dans le Coran sous cette forme. Il vient de la liste rapportée par At-Tirmidhî.` : T`Ce nom n'est pas dans le Coran sous cette forme. Il vient de la Sunna.`}</small>` : ''}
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
  let g = '';
  for (let i = 0; i < 120; i++) g += `<path d="M0 ${i % 10 ? -168 : -160}V-176" class="${i % 10 ? 'q-t' : 'q-T'}" transform="rotate(${i * 3})"/>`;
  g += (prefs.ui === 'en' ? 'NESW' : 'NESO').split('').map((l, i) => { const a = i * Math.PI / 2; return `<text x="${(138 * Math.sin(a)).toFixed(1)}" y="${(5 - 138 * Math.cos(a)).toFixed(1)}" text-anchor="middle">${l}</text>`; }).join('');
  return `<svg viewBox="-190 -200 380 390" aria-hidden="true"><defs><linearGradient id="fais" x1="0" y1="1" x2="0" y2="0"><stop offset="0" class="so-1"/><stop offset="1" class="so-0"/></linearGradient><radialGradient id="soleil"><stop offset="0" class="so-0"/><stop offset="1" class="so-1"/></radialGradient></defs>
    <path d="M0 -196V-184" class="q-top"/><g class="rose">${g}<g transform="rotate(${q})"><path d="M-16 0L0 -150L16 0z" fill="url(#fais)" class="q-hal"/><circle cy="-150" r="52" fill="url(#soleil)" class="q-hal"/><circle cy="-150" r="7" class="astre"/></g></g><circle r="3" class="astre"/></svg>`;
}
function drawQibla() {
  const box = $('.qib');
  if (!box) return;
  const q = prayer && qiblaFrom(+prayer.lat, +prayer.lon), live = qb.h != null;
  box.innerHTML = `${sBar(T`Qibla`)}<div class="qwrap">${roseSvg(q || 0)}</div><div class="qtxt">${!prayer ? `<h1>${T`Où es-tu ?`}</h1><p>${T`Nūn a besoin de ta position pour trouver la direction. Elle est arrondie et sert seulement aux horaires et à la direction.`}</p><button class="btn-grad big" data-act="prayer-on">${T`Donner ma position`}</button>`
    : `<b id="qn">${Math.round(q)}°</b><h1 id="qh" aria-live="polite">${T`depuis le nord`}</h1><p id="qp">${live ? T`La Mecque · ${Math.round(q)}° depuis le nord. Tiens le téléphone à plat, loin du métal.` : askCompass() ? T`Ton téléphone demande ton accord pour utiliser la boussole.` : T`Ouvre cette page sur ton téléphone : la boussole te guidera.`}</p>${!live && askCompass() ? `<button class="btn-grad big" data-act="compass">${T`Activer la boussole`}</button>` : ''}`}</div>`;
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
  if (!live) return;
  const t = ok ? T`Tu es face à la Kaaba` : d > 0 ? T`Tourne vers la droite` : T`Tourne vers la gauche`, el = $('#qh');
  if (el.textContent !== t) el.textContent = t;
  $('#qn').textContent = `${Math.round(Math.abs(d))}°`;
}
// ---------- Apprendre ----------
let learnt = ls.get('nun.lecons', []);
const lc = { id: '', i: 0, pick: -1 };
const nextLec = () => LECONS.find((l) => !learnt.includes(l.id));
function learnView(id) {
  if (LECONS.some((l) => l.id === id)) return '<section class="ds lecon"></section>';
  const nx = nextLec();
  return `<div class="duo-o"><div class="top">${backBtn()}<span class="muted">${learnt.length} / ${LECONS.length}</span></div>${orne('العلم', 1.58)}
    ${nx ? `<div class="tete"><h1 class="two">${esc(LL(nx.t))}<span>${learnt.length ? T`À suivre` : T`Pour commencer`} · ${esc(LL(nx.s))}</span></h1><a class="rond" href="#/apprendre/${nx.id}" aria-label="${T`Commencer`}">${I.fwd}</a></div>` : `<h1 class="two">${T`Apprendre`}<span>${T`Les bases sont terminées. Qu'Allah t'accorde une science utile.`}</span></h1>`}
    <div class="hbooks">${LECONS.map((l, i) => `<a class="srow" href="#/apprendre/${l.id}"><span class="n">${i + 1}</span><span class="t"><b>${esc(LL(l.t))}</b></span>${learnt.includes(l.id) ? `<em aria-label="${T`Terminée`}">${I.check}</em>` : I.fwd}</a>`).join('')}</div>
    <p class="credits">${T`Leçons écrites par Nūn, uniquement à partir des versets et des hadiths cités. Pour une question personnelle, demande à une personne de science.`}</p></div>`;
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
    box.innerHTML = `${sBar('')}${ticks}<div class="ds-end">${fini}<h1>${esc(LL(l.t))}</h1><p>${nx ? T`Leçon terminée.` : T`Les bases sont terminées. Qu'Allah t'accorde une science utile.`}</p>
      ${nx ? `<button class="btn-grad big" data-act="lec-next" data-v="${nx.id}">${T`Leçon suivante`}</button>` : ''}<button class="${nx ? 'btn-line' : 'btn-grad big'}" data-act="back">${T`Fermer`}</button></div>`;
    lc.id = '';
    return;
  }
  const won = q && lc.pick === q.ok;
  box.innerHTML = `${sBar(x ? esc(LL(l.t)) : T`Question`)}${ticks}<div class="lec"><div>${x ? `<p class="mk">${esc(LL(x.k))}</p><p class="lar" lang="ar" dir="rtl">${x.ar}</p><h1>${esc(LL(x.t))}</h1><p>${esc(LL(x.x))}</p>${src(x.src)}`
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
const HART = { nawawi: ['الأربعون / النووية', 2.87], bukhari: ['صحيح / البخاري', 2.38], muslim: ['صحيح / مسلم', 1.59] };
function hadithsView(c, sec) {
  const top = (right = '') => `<div class="top">${backBtn()}<span class="muted">${right}</span></div>`;
  if (c === 'favoris') return `${top()}<h1 class="two">${T`Tes favoris`}<span>${(hfav.length ? T`${hfav.length} hadith(s)` : T`Aucun pour l'instant`)}</span></h1>
    <div class="hbooks">${hfav.length ? [...hfav].reverse().map((h) => hRow(h)).join('') : `<p class="empty">${T`Touche le cœur d'un hadith pour le garder ici.`}</p>`}</div>`;
  if (HCOLS[c]) {
    if (sec) return `<article class="hread" id="hread" data-c="${c}" data-ref="${esc(sec)}"><p class="spin">${T`Chargement…`}</p></article>`;
    const head = `${top(c === 'nawawi' ? T`${42} hadiths` : c === 'bukhari' ? T`${97} livres` : T`${56} livres`)}${orne(...HART[c])}<h1 class="two">${hName[c]}<span>${esc(T(HCOLS[c][0]))}</span></h1>`;
    if (c === 'nawawi') return `<div class="duo-o">${head}<div class="hbooks">${NAWAWI.map((_, k) => `<a class="srow" href="${hUrl('nawawi', k + 1, 1)}"><span class="n">${k + 1}</span><span class="t"><b>${hTitle('nawawi', k + 1)}</b></span>${I.fwd}</a>`).join('')}</div></div>`;
    return `<div class="duo-o">${head}<form class="hsearch" id="hform" role="search"><label class="field">${I.search}<input id="hq" type="search" placeholder="${T`Chercher un mot dans ce recueil`}" aria-label="${T`Chercher un mot dans ce recueil`}" enterkeyhint="search"></label></form>
      <div id="hlist" data-c="${c}"><p class="spin">${T`Chargement…`}</p></div></div>`;
  }
  const hd = hadithOfDay(), hl = ls.get('nun.hlast', null);
  return `<div class="duo-o">${top()}${orne('الحديث', 1.92)}
    <a class="hday" href="${hUrl('nawawi', hd, 1)}"><small>${T`Hadith du jour`}</small><span class="two" id="hday-tr">${hTitle('nawawi', hd)}</span></a><h1 class="sr">${T`Hadiths`}</h1>
    <div class="lignes">${[['nawawi', T`${42} hadiths`], ['bukhari', T`${97} livres`], ['muslim', T`${56} livres`]].map(([k, t]) => ligne('#/hadiths/' + k, hName[k], '', `<em>${t}</em>`)).join('')}
      ${hl ? ligne(hUrl(hl.c, hl.n, hl.sec), T`Reprendre`, '', `<em>${hName[hl.c]}, ${T`hadith ${hl.n}`}</em>`) : ''}${ligne('#/hadiths/favoris', T`Tes favoris`, '', `<em>${hfav.length || ''}</em>`)}</div>
    <p class="credits">Hadith API (fawazahmed0), ${T`domaine public`}. ${T`Titres proposés par Nūn.`}</p></div>`;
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
      <div class="hbody"><h1 class="two">${hTitle(c, h.n)}${c === 'nawawi' ? '' : `<span>${esc(hBook(b, c, sec))}</span>`}</h1>
        ${h.ar ? `<p class="h-ar ${asaid.length > 230 ? 'long' : ''}" lang="ar" dir="rtl">${esc(asaid)}</p>` : ''}
        ${nar ? `<p class="h-nar">${esc(nar)}</p>` : ''}
        ${lead ? `<p class="h-lead">${esc(said.slice(0, lead))}</p>` : ''}${said.length > lead ? `<p class="h-txt">${esc(said.slice(lead).trim())}</p>` : ''}
        ${src ? `<p class="h-nar">${esc(src)}</p>` : ''}
        ${anar ? `<details class="credits"><summary>${T`Texte arabe complet`}</summary><p class="h-ar long" lang="ar" dir="rtl">${esc(h.ar)}</p></details>` : ''}</div>
      <nav class="hnav">${pv ? `<a class="icon-btn" data-act="hgo" href="${hUrl(c, pv.n, sec)}" aria-label="${T`Hadith précédent`}">${I.back}</a>` : ''}
        <span class="t">${nx ? `<small>${T`Suivant`}</small><b>${hTitle(c, nx.n)}</b>` : `<b>${T`Dernier hadith`}</b>`}</span>
        ${h.ar ? `<button class="icon-btn" data-act="hcard" data-c="${c}" data-n="${h.n}" aria-label="${T`Image`}">${I.image}</button>` : ''}
        ${nx ? `<a class="rond" data-act="hgo" href="${hUrl(c, nx.n, sec)}" aria-label="${T`Hadith suivant`}">${I.fwd}</a>` : ''}</nav>`;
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
// Chaque entrée a son image : son nom en calligraphie, sous la même lumière.
function plusView() {
  const it = [
    ['apprendre', T`Apprendre`, nextLec() ? T`Les bases, pas à pas` : T`Les bases, terminées`, 'العلم', 1.58],
    ['adhkar', T`Adhkars`, T`Matin, soir et après la prière`, 'الذكر', 1.77],
    ['doua', T`Doua`, T`Pour chaque moment de la vie`, 'الدعاء', 1.99],
    ['noms', T`Les 99 noms`, T`Un nom, son sens, ses versets`, 'الرحمن', 1.88],
    ['hadiths', T`Hadiths`, T`An-Nawawi, Al-Bukhari et Muslim`, 'الحديث', 1.92],
    ['qibla', T`Qibla`, T`La direction de la prière`, 'القبلة', 1.67]].map(([id, t, sub, ar, w]) => ({ id, t, sub, img: () => calli([ar], w) }));
  const at = rl.at.plus || 'adhkar';
  return roueView('plus', { items: it, at, img: it.find((x) => x.id === at).img(), top: `<h1 class="sr">${T`Plus`}</h1>` + haut(`<span class="num">${T`Plus`}</span>`) });
}
function searchView() {
  return `<div class="cherche"><div class="top">${backBtn()}<span class="mid">${T`Rechercher`}</span><span class="icon-btn"></span></div><h1 class="sr">${T`Rechercher`}</h1>
    <label class="field grand"><span class="sr">${T`Recherche`}</span><input id="q" type="search" placeholder="Al-Kahf, 36, Alafasy…" autocomplete="off" enterkeyhint="search" data-r="${voice()}"></label>
    <div id="qres">${searchRes('')}</div><div id="qtext"></div></div>`;
}
// Le premier résultat en très grand ; sans recherche : ce qu'on écoute d'habitude.
function searchRes(q) {
  const r = voice(), needle = fold(q.trim()), bloc = (t, l) => (l ? `<h2 class="lbl">${t}</h2><ul class="list">${l}</ul>` : '');
  const son = ({ r: v, s }) => `<li><button class="srow" data-act="play" data-r="${v}" data-s="${s}" aria-label="${T`Écouter ${NAMES_LATIN[s - 1]} par ${esc(RBY[v].name)}`}"><span class="t"><b>${NAMES_LATIN[s - 1]}</b></span><em>${esc(RBY[v].short)}</em></button></li>`;
  const voix = (x) => `<li><a class="srow" href="#/recitateur/${x.id}"><span class="t"><b>${esc(x.name)}</b></span>${I.fwd}</a></li>`;
  const ok = (l) => l.filter((x) => RBY[x.r] && hasSurah(x.r, x.s)).map(son).join('');
  if (!needle) return bloc(T`Écoutées récemment`, ok(recent.slice(0, 5))) + bloc(T`Tes favoris`, ok([...favs].reverse().map((k) => { const [v, s] = k.split(':'); return { r: v, s: +s }; }))) + bloc(T`Tes voix`, prefs.followed.map((id) => RBY[id]).filter(Boolean).map(voix).join('')) + bloc(T`Toutes les sourates`, surahRows(r, ''));
  const m = VERSES.map((_, k) => k + 1).filter((s) => hasSurah(r, s) && surahMatch(s, needle)), v = VOIX.filter((x) => plat(needle) && (plat(x.name).includes(plat(needle)) || plat(x.ar).includes(plat(needle)))), s = m[0];
  return (s ? `<h2 class="lbl">${T`Sourate`}</h2><div class="tete"><button class="two" data-act="play" data-s="${s}" style="--n:${NAMES_LATIN[s - 1].length}">${NAMES_LATIN[s - 1]}<span>${T`${VERSES[s - 1]} versets`} · ${esc(RBY[r].short)}</span></button><button class="rond" data-act="play" data-s="${s}" aria-label="${T`Écouter ${NAMES_LATIN[s - 1]}, sourate ${s}`}">${I.play}</button></div>${m.length > 1 ? `<ul class="list">${surahRows(r, '', m.slice(1))}</ul>` : ''}` : '')
    + bloc(T`Récitateurs`, v.map(voix).join('')) || (needle.length < 3 ? `<p class="empty">${T`Aucune sourate ne correspond.`}</p>` : '');
}
const lireSeg = () => `<div class="lm" role="radiogroup" aria-label="${T`Affichage du texte`}">${[['', 'Versets'], ['livre', 'Mushaf']].map(([v, l]) => `<button role="radio" aria-checked="${(prefs.flow === 'livre') === !!v}" data-act="lire-m" data-v="${v}">${T(l)}</button>`).join('')}</div>`;
function readView(arg, verse) {
  const n = clampSurah(+arg || (st.r ? st.s : last ? last.s : 1));
  if (prefs.flow === 'livre') return musView(n, verse ? +verse - 1 : st.r && st.s === n ? st.i : !arg && last ? last.i : 0);
  return `<div class="read-wrap">
    <div class="read-top">
      ${backBtn()}
      ${lireSeg()}
      <button class="icon-btn aa" data-act="sheet" aria-label="${T`Réglages de lecture`}">Aa</button>
    </div>
    <div id="rbody" data-s="${n}" data-goto="${verse ? +verse - 1 : ''}"><p class="spin">${T`Chargement du texte…`}</p></div>
    <button class="btn-line done-btn" data-act="khatm" data-s="${n}" aria-pressed="${khatm.has(n)}">${khatm.has(n) ? `${I.check}${T`Sourate terminée`}` : T`Marquer comme terminée`}</button>
    <nav class="pager" aria-label="${T`Sourates voisines`}">
      ${n > 1 ? `<a class="btn-line" href="#/lire/${n - 1}">${I.back}${NAMES_LATIN[n - 2]}</a>` : '<span></span>'}
      ${n < 114 ? `<a class="btn-line" href="#/lire/${n + 1}">${NAMES_LATIN[n]}${I.fwd}</a>` : ''}
    </nav></div>`;
}

function fillRead() {
  if ($('.mus')) return musFill();
  const box = $('#rbody');
  if (!box) return;
  const n = +box.dataset.s;
  getSurah(n).then((v) => {
    if (!box.isConnected) return;
    const style = `font-family:${FONTS[prefs.font][0]};font-size:${prefs.size}px;line-height:${SPACING[prefs.spacing][1]}`;
    const cur = st.r && st.s === n && prefs.follow && !st.pre ? st.i : -1;
    liveVerse.on = null;
    const head = `<div class="tete"><h1 class="two" style="--n:${NAMES_LATIN[n - 1].length}">${NAMES_LATIN[n - 1]}<span>${T`Page ${v[0].page} · juz' ${v[0].juz} · ${VERSES[n - 1]} versets`}</span></h1><button class="rond" data-act="play" data-s="${n}" aria-label="${T`Écouter ${NAMES_LATIN[n - 1]}, sourate ${n}`}">${I.play}</button></div>
      ${hasBism(n) ? `<p class="bism-line ar" lang="ar" dir="rtl">${BISM}</p>` : ''}
      ${prefs.tajwid ? `<p class="tj-legend">${TJ_LEGEND.map(([c, l]) => `<span><i class="tj-${c}">●</i>${T(l)}</span>`).join('')}</p>` : ''}`;
    if (prefs.flow) {
      box.innerHTML = `${head}<p class="flow" lang="ar" dir="rtl" style="${style}">${v.map((a, i) => `<button class="fv ${i === cur ? 'on' : ''}" data-i="${i}" data-act="verse" data-s="${n}" aria-label="${T`Verset ${i + 1}`}"><span class="arv">${arHtml(a)}</span><span class="fn" aria-hidden="true">${i + 1}</span></button>`).join(' ')}</p>
        ${prefs.ph ? `<p class="flow-fr flow-ph">${v.map((a, i) => `<span><b>${i + 1}</b> ${esc(phon(a))}</span>`).join(' ')}</p>` : ''}
        ${prefs.tr ? `<p class="flow-fr">${v.map((a, i) => `<span><b>${i + 1}</b> ${esc(a.fr)}</span>`).join(' ')}</p>` : ''}`;
    } else {
      box.innerHTML = `${head}<ol class="vlist ${cur >= 0 ? 'follow' : ''}">${v.map((a, i) => `<li class="${i === cur ? 'on' : ''}" data-i="${i}">
          <div class="vhead"><button data-act="playv" data-s="${n}" data-i="${i}" aria-label="${T`Écouter à partir du verset ${i + 1}`}">${String(i + 1).padStart(2, '0')}</button>${marks.has(n + ':' + i) ? `<span class="vmark" aria-label="${T`Verset marqué`}">${I.marked}</span>` : ''}</div>
          <button class="vtext" data-act="verse" data-s="${n}" data-i="${i}" aria-label="${T`Actions pour le verset ${i + 1}`}">
            <span class="arv" lang="ar" dir="rtl" style="${style}">${arHtml(a)}</span>
            ${prefs.ph ? `<span class="ph">${esc(phon(a))}</span>` : ''}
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

// ---------- Mushaf : les pages du livre. Le livre enluminé ou la veillée, au choix (tout est dans le style). ----------
const mus = { b: 1, duo: false, d: {}, lu: '', tr: '', tire: null, main: 0 }; // b : page de droite affichée · d : pages chargées · lu : dernier verset suivi
const MT = [1, 1.25, 1.5, 1.85, 2.3]; // tailles du texte : la page entière, puis de plus en plus grand
const musView = (s, i) => `<div class="mus" data-s="${s}" data-i="${i}">
    <div class="read-top">${backBtn()}${lireSeg()}<button class="icon-btn aa" data-act="sheet" aria-label="${T`Réglages de lecture`}">Aa</button></div>
    <div class="mus-b"><button class="mta" data-act="mus-t" data-v="-1" aria-label="${T`Réduire le texte`}" ${prefs.mt ? '' : 'disabled'}>A−</button><button class="mid" data-act="mus-voix" disabled></button><button class="mta" data-act="mus-t" data-v="1" aria-label="${T`Agrandir le texte`}" ${prefs.mt < MT.length - 1 ? '' : 'disabled'}>A+</button></div>
    <div class="mus-z"></div>
    <button class="icon-btn mfl g" data-act="mus-page" data-v="1" aria-label="${T`Page suivante`}">${I.back}</button><button class="icon-btn mfl d" data-act="mus-page" data-v="-1" aria-label="${T`Page précédente`}">${I.fwd}</button>
    <p class="mus-tr" tabindex="0" aria-label="${T`Traduction`}"></p></div>`;
const musPages = (b = mus.b) => (mus.duo ? [b, b + 1] : [b]).filter((p) => p >= 1 && p <= PAGES);
const musBase = (p) => (mus.duo && p % 2 === 0 ? p - 1 : p);
const musOu = (k) => Object.values(mus.d).find((d) => d.v[k])?.p; // page d'un verset déjà chargé
async function musFill() {
  const el = $('.mus'), k = `${el.dataset.s}:${el.dataset.i}`;
  mus.lu = '';
  if (!musOu(k)) {
    $('.mus-z').innerHTML = `<p class="spin">${T`Chargement du texte…`}</p>`;
    try { const [s, i] = k.split(':'), p = (await getSurah(+s))[i].page; mus.d[p] = await page(p); } catch { if (el.isConnected) musRate(); return; }
    if (!el.isConnected) return;
    $('.mus-z').innerHTML = '';
  }
  if (!el._ro) { el._ro = new ResizeObserver(() => musTaille()); el._ro.observe($('.mus-z')); }
  musTaille(musOu(k));
}
const musRate = () => { $('.mus-z').innerHTML = `<p class="empty">${T`Cette page demande une connexion. Une page ouverte reste lisible sans internet pendant une semaine.`}</p><button class="btn-line mre" data-act="mus-re">${T`Réessayer`}</button>`; };
// Deux pages côte à côte quand il y a la place ; sur un téléphone couché, une page large qu'on fait défiler.
function musTaille(p) {
  const z = $('.mus-z'); if (!z || !z.clientHeight) return;
  const duo = z.clientWidth > z.clientHeight * 1.2 && z.clientHeight >= 480;
  if (duo !== mus.duo) { p = p || mus.b; mus.duo = duo; z.innerHTML = ''; }
  z.style.setProperty('--zh', z.clientHeight + 'px'); z.classList.toggle('duo', duo); z.classList.toggle('large', !duo && z.clientHeight < 480);
  if (p) musVa(musBase(p)); else $$('.mpg', z).forEach((e) => ajuste(e, MT[prefs.mt])); musVoir();
}
function musVa(b, main) {
  const z = $('.mus-z'), pas = mus.duo ? 2 : 1;
  if (!z || b < 1 || b > PAGES) return;
  mus.b = b;
  const vises = [b, b + pas, b - pas].filter((x) => x >= 1 && x <= PAGES);
  $$('.msp', z).forEach((e) => { if (!vises.includes(+e.dataset.b)) { if (Math.abs(+e.dataset.b - b) <= pas * 2) setTimeout(() => { if (Math.abs(+e.dataset.b - mus.b) > pas) e.remove(); }, 420); else e.remove(); } });
  for (const x of vises) if (!$(`.msp[data-b="${x}"]`, z)) {
    z.insertAdjacentHTML('beforeend', `<div class="msp" data-b="${x}" lang="ar" dir="rtl">${musPages(x).map((p) => `<section class="mpg${z.classList.contains('large') ? ' libre' : ''}" data-p="${p}"><p class="spin">${T`Chargement du texte…`}</p></section>`).join('')}</div>`);
    musPages(x).forEach(musPage);
  }
  $$('.msp', z).forEach((e) => { const k = (b - e.dataset.b) / pas; e.style.setProperty('--k', k); e.classList.toggle('cote', k !== 0); });
  if (main && navigator.vibrate) navigator.vibrate(6);
  musTitre(main); musSync();
}
async function musPage(p) {
  const el = () => $(`.mpg[data-p="${p}"]`);
  try {
    const { d, html } = await dessine(p, (s, i, t) => esc(`${NAMES_LATIN[s - 1]} ${i + 1}. ${t}`), prefs.mt > 0);
    mus.d[p] = d;
    const e = el(); if (!e) return;
    e.innerHTML = html; ajuste(e, MT[prefs.mt]);
    if (musPages().includes(p)) { musTitre(); musSync(); musVoir(); }
  } catch { const e = el(); if (e) e.innerHTML = `<p class="empty">${T`Cette page demande une connexion. Une page ouverte reste lisible sans internet pendant une semaine.`}</p><button class="btn-line mre" data-act="mus-re">${T`Réessayer`}</button>`; }
}
// Page plus haute que l'écran : le mot récité (ou le verset demandé) reste visible, sauf si le doigt vient de la faire défiler.
function musVoir() {
  const o = $('.mus')?.dataset; if (!o || Date.now() - mus.main < 4000) return;
  const el = $('.msp:not(.cote) .mw.ici') || $('.msp:not(.cote) .mr.on') || $(`.msp:not(.cote) .mr[data-v="${o.s}:${o.i}"]`), x = el?.closest('.mx');
  if (!x || x.scrollHeight < x.clientHeight + 4) return;
  const a = x.getBoundingClientRect(), r = el.getBoundingClientRect(), z = prefs.tv ? 1.25 : 1;
  if (r.top < a.top + 10 || r.top + Math.min(r.height, 60) > a.bottom - 10) x.scrollTo({ top: +o.i === 0 && +o.s && !el.matches('.mw') && !st.r ? Math.max(0, x.scrollTop + (r.top - a.top) / z - 190) : x.scrollTop + (r.top - a.top) / z - x.clientHeight * .25, behavior: 'smooth' });
}
document.addEventListener('wheel', (e) => { if (e.target.closest?.('.mx')) mus.main = Date.now(); }, { passive: true });
function musGrand(v) {
  prefs.mt = Math.max(0, Math.min(MT.length - 1, v)); savePrefs(); mus.main = 0;
  $$('.mta').forEach((b) => { b.disabled = +b.dataset.v < 0 ? !prefs.mt : prefs.mt >= MT.length - 1; });
  $('.mus-z').innerHTML = ''; musVa(mus.b);
}
// En haut : la sourate et la page. Sans récitation, un toucher la lance d'ici ; si la voix est sur une autre page, il y ramène. L'adresse suit la page, pour la retrouver.
function musTitre(main) {
  const t = $('.mus .mid'), l = musPages(), d = mus.d[l[0]]; if (!t) return;
  const loin = st.r && prefs.follow && !st.pre && mus.lu && !l.some((p) => mus.d[p]?.v[`${st.s}:${st.i}`]);
  const [s, i] = d ? Object.keys(d.v)[0].split(':').map(Number) : [0, 0], o = $('.mus').dataset, vu = !main && d && l.some((p) => mus.d[p]?.v[`${o.s}:${o.i}`]) ? +o.s : s;
  t.disabled = !!st.r && !loin; t.classList.toggle('va', !st.r);
  const nom = loin ? T`Revenir à la voix` : (vu ? NAMES_LATIN[vu - 1] + ' · ' : '') + (l.length > 1 ? T`pages ${l[0]} et ${l[1]}` : T`page ${l[0]}`);
  t.innerHTML = (st.r ? '' : I.play) + esc(nom); t.setAttribute('aria-label', st.r ? nom : T`Écouter d'ici` + ' · ' + nom);
  if (main || mus.adr) { mus.adr = !d; if (d) { Object.assign($('.mus').dataset, { s, i }); history.replaceState(history.state, '', `#/lire/${s}/${i + 1}`); } }
}
// Le verset récité s'éclaire ; la page tourne avec la voix, sauf si le lecteur est parti lire ailleurs.
function musSync() {
  const el = $('.mus'); if (!el) return;
  const k = st.r && prefs.follow && !st.pre && !(st.cont && !st.tm) ? `${st.s}:${st.i}` : '', ici = (x) => musPages().some((p) => mus.d[p]?.v[x]);
  if (k && k !== mus.lu) {
    const suit = !mus.lu || ici(mus.lu); mus.lu = k;
    if (suit) Object.assign(el.dataset, { s: st.s, i: st.i });
    if (suit && !ici(k)) {
      const va = (p) => { if (mus.lu === k && $('.mus') === el) musVa(musBase(p)); }, p = musOu(k);
      if (p) return va(p);
      getSurah(st.s).then((v) => page(v[+k.split(':')[1]].page)).then((d) => { mus.d[d.p] = d; va(d.p); }).catch(() => {});
    }
  }
  $$('.mr', el).forEach((b) => b.classList.toggle('on', b.dataset.v === k));
  $$('.me', el).forEach((e) => e.classList.toggle('mq', marks.has(e.parentNode.dataset.v)));
  const vu = !!k && ici(k), tr = $('.mus-tr'), c = vu && (prefs.tr || prefs.ph) ? k + lang()[0] + prefs.tr + prefs.ph + prefs.phs : '';
  el.classList.toggle('suit', vu); el.classList.toggle('sens', !!c);
  if (mus.tr !== c || !tr.textContent) { mus.tr = c; if (c) getSurah(st.s).then((v) => { if (mus.tr === c && tr.isConnected) { tr.innerHTML = (prefs.ph ? `<span class="ph">${esc(phon(v[st.i]))}</span>` : '') + (prefs.tr ? esc(v[st.i].fr) : ''); tr.lang = lang()[0].slice(0, 2); tr.scrollTop = 0; } }).catch(() => {}); }
  musTitre();
  const on = vu && $('.msp:not(.cote) .mr.on', el);
  if (on) { const a = el.getBoundingClientRect(), r = on.getBoundingClientRect(), z = prefs.tv ? 1.25 : 1; el.style.setProperty('--lx', (r.left + r.width / 2 - a.left) / z + 'px'); el.style.setProperty('--ly', (r.bottom - a.top) / z + 'px'); } // la lumière se pose sur le verset
  if (vu && prefs.aid) startKaraoke(); else $$('.mw.ici', el).forEach((e) => e.classList.remove('ici'));
}
const musTourne = (dir) => musVa(mus.b + dir * (mus.duo ? 2 : 1), true); // 1 : page suivante, à gauche
// Glisser suit le doigt : vers la droite pour avancer, comme on tourne un livre arabe.
document.addEventListener('touchstart', (e) => {
  const t = e.touches[0], z = e.target.closest?.('.mus-z');
  mus.tire = z && e.touches.length === 1 && t.clientX >= 24 ? { z, x: t.clientX, y: t.clientY, dx: 0, at: Date.now() } : null;
}, { passive: true });
document.addEventListener('touchmove', (e) => {
  const m = mus.tire; if (!m) return;
  const t = e.touches[0], dx = t.clientX - m.x, dy = t.clientY - m.y;
  if (!m.on) { if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { mus.tire = null; mus.main = Date.now(); return; } if (Math.abs(dx) < 10) return; m.on = true; m.z.classList.add('tire'); }
  const pas = mus.duo ? 2 : 1, b = mus.b + (dx > 0 ? pas : -pas);
  m.dx = b < 1 || b > PAGES ? dx / 4 : dx; // première et dernière page : ça résiste
  m.z.style.setProperty('--dx', m.dx + 'px');
}, { passive: true });
const musLache = () => {
  const m = mus.tire; mus.tire = null;
  if (!m?.on) return;
  m.z.classList.remove('tire'); m.z.style.setProperty('--dx', '0px');
  if (Math.abs(m.dx) > m.z.clientWidth * .28 || (Math.abs(m.dx) > 40 && Date.now() - m.at < 350)) musTourne(m.dx > 0 ? 1 : -1);
};
document.addEventListener('touchend', musLache, { passive: true });
document.addEventListener('touchcancel', musLache, { passive: true });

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
const ligneBtn = (act, t, s = '') => `<button class="ligne" data-act="${act}"><span><b>${t}</b>${s ? `<small>${s}</small>` : ''}</span>${I.fwd}</button>`;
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
  Object.assign(stats, { days: {}, verses: 0, r: {}, s: {} }, backup.data['nun.stats']); // réenregistré à la fermeture de la page
  location.reload();
}
// ---------- Confidentialité et signalement ----------
function privacyView() {
  const bl = (t, p) => `<h2 class="sec">${t}</h2><p class="lead">${p}</p>`;
  return `<div class="conf"><div class="top">${backBtn()}<span></span></div>
    <h1 class="two">${T`Confidentialité`}<br><span>${COMPTEUR ? T`Nūn n'a ni compte, ni publicité. Personne ne sait ce que tu écoutes.` : T`Nūn n'a ni compte, ni publicité, ni mesure d'audience.`}</span></h1>
    ${bl(T`Ce qui reste sur ton appareil`, T`Tes favoris, ta khatma, tes marque-pages, tes leçons, ton temps d'écoute, tes réglages et tes sourates téléchargées. Nūn ne les reçoit jamais.`)}
    ${bl(T`Ta position`, T`Seulement si tu actives les horaires. Elle est arrondie à environ 1 km, puis envoyée à aladhan.com pour calculer les prières. La direction de la Qibla est calculée sur ton appareil.`)}
    ${COMPTEUR ? bl(T`Le nombre d'utilisateurs`, T`Au plus une fois par jour, Nūn signale à goatcounter.com qu'elle a été ouverte. Le compteur garde le jour, le pays et le type d'appareil. Jamais ton nom, ton adresse IP, ni ce que tu écoutes ou lis. Tu peux l'arrêter ici.`) + swrow('compte', T`Compter mes ouvertures`) : ''}
    ${bl(T`Les sites qui fournissent le contenu`, T`Comme tout site que tu ouvres, ils voient ton adresse IP et ce que tu demandes : une sourate, un mot recherché.`)}
    <div class="lignes info">${[[T`Récitations`, 'everyayah.com, mp3quran.net, archive.org, naatify.com'], [T`Textes et recherche`, 'alquran.cloud, quran.com, quran.foundation, jsdelivr.net'], [T`Invocations`, 'hisnmuslim.com'], [T`Horaires de prière`, 'aladhan.com'], [T`Polices et hébergement`, 'Google Fonts, GitHub Pages']].map(([t, s]) => `<div class="ligne"><span><b>${t}</b><small>${s}</small></span></div>`).join('')}</div>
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
    <button class="btn-grad big" data-act="rp-send">${T`Ouvrir mon e-mail`}</button><p class="lead sm">${T`Ton message s'ouvre déjà écrit, avec la version de Nūn. Rien ne part avant que tu l'envoies.`}</p>${mailRow()}</div>`;
const mailRow = () => `<div class="ligne"><span><small>${MAIL}</small></span><button class="rm" data-act="mail-copie">${T`Copier`}</button></div>`; // pour qui n'a pas d'app d'e-mail
const contactView = () => `<div class="conf"><div class="top">${backBtn()}<span></span></div>
    <h1 class="two">${T`Contacter`}<br><span>${T`la personne qui a créé Nūn`}</span></h1>
    <label class="lbl" for="rpm">${T`Ton message`}</label><textarea id="rpm" maxlength="1500"></textarea>
    <button class="btn-grad big" data-act="rp-send">${T`Ouvrir mon e-mail`}</button><p class="lead sm">${T`Ton message s'ouvre déjà écrit, avec la version de Nūn. Rien ne part avant que tu l'envoies.`}</p>${mailRow()}</div>`;
function sendReport() {
  const contact = route === 'contacter';
  const body = [$('#rpm').value.trim(), '', !contact && rp.t && `${rp.t} : ${appUrl(rp.h)}`, `Nūn ${VERSION}`].filter((x, k) => x || k === 1).join('\n');
  location.href = `mailto:${MAIL}?subject=${encodeURIComponent('Nūn : ' + (contact ? T('Ton message') : T(REPORT[rp.k])))}&body=${encodeURIComponent(body)}`;
}
function profileView() {
  const week = somme(barres(stats.days, 'sem')), streak = serie(stats.days).cours;
  const nx = VERSES.findIndex((_, k) => !khatm.has(k + 1)) + 1;
  return `<div class="duo-k"><div class="top"><span class="muted">${T`Profil`}</span><button class="icon-btn" data-act="share-app" aria-label="${T`Partager l'app`}">${I.share}</button></div><h1 class="sr">${T`Profil`}</h1>
    <div class="stats"><div><b class="tres">${Math.round(week / 60)}</b><small>${T`minutes d'écoute cette semaine`}</small></div>
      <div><b>${stats.verses}</b><small>${T`versets écoutés`}</small></div><div><b>${streak}</b><small>${streak > 1 ? T`jours d'affilée` : T`jour d'affilée`}</small></div></div>
    <div class="khatm"><p><b>${T`Ma khatma`}</b><b>${khatmPct()} %</b></p>
      <div class="kbars" role="img" aria-label="${T`${khatm.size} sur 114 sourates`}">${VERSES.map((v, k) => `<i class="${khatm.has(k + 1) ? 'on' : ''}" style="height:${(12 + Math.sqrt(v) * 5.2).toFixed(0)}%"></i>`).join('')}</div>
      <small>${T`Un trait par sourate, plus haut quand elle est longue`}</small></div>
    <div class="lignes">${ligne('#/statistiques', T`Statistiques`)}${nx ? ligne('#/lire/' + nx, T`À lire ensuite`, '', `<em>${NAMES_LATIN[nx - 1]}</em>`) : ''}
      ${khatm.size ? ligneBtn('khatm-reset', T`Recommencer une khatma`) : ''}${ligne('#/marque-pages', T`Marque-pages`, '', `<em>${marks.size}</em>`)}${ligne('#/reglages', T`Réglages`)}${MAIL && !prefs.tv ? ligne('#/contacter', T`Contacter`) : ''}${moyen() ? ligneBtn('inst', T`Installer Nūn`) : ''}</div></div>`;
}
// Statistiques : un grand chiffre, ses barres ; toucher une barre montre ce jour (ou ce mois).
const sv = { p: 'sem', k: -1, neuf: true }; // neuf : les barres montent, sauf quand on en touche une
const PERIODES = [['sem', '7 jours'], ['mois', '30 jours'], ['an', '12 mois']];
function statsView() {
  const l = barres(stats.days, sv.p), an = sv.p === 'an', max = Math.max(...l.map((x) => x.v), 1), x = l[sv.k], tout = somme(l), { cours, record } = serie(stats.days);
  const depuis = Math.round((Date.now() - new Date((Object.keys(stats.days).sort()[0] || today()) + 'T12:00')) / 864e5) + 1; // la moyenne ne compte pas les jours d'avant Nūn
  const date = (d, o) => d.toLocaleDateString(prefs.ui, o), nom = (d) => date(d, an ? { month: 'long', year: 'numeric' } : { weekday: 'long', day: 'numeric', month: 'long' });
  const avant = an ? 0 : somme(barres(stats.days, sv.p, new Date(Date.now() - l.length * 864e5))), ecart = tout - avant;
  const nb = (v, t) => `<div><b>${v}</b><small>${t}</small></div>`;
  const tri = (o, ok) => Object.entries(o).filter(([k, v]) => v >= 30 && ok(k)).sort((a, b) => b[1] - a[1]).slice(0, 3), max3 = (e) => e[0][1] || 1;
  // Tant qu'il y a moins de trois voix ou sourates comptées, les dernières écoutées complètent la liste, sans durée.
  const avec = (t, cles, ok) => [...t, ...[...new Set(cles.map(String))].filter((k) => ok(k) && !t.some(([x]) => x === k)).map((k) => [k, 0])].slice(0, 3), ecoutes = [last, ...recent].filter(Boolean);
  const rang = (href, t, v, m) => `<a class="ligne" href="${href}"><span><b>${t}</b></span><em>${v ? duree(v) : ''}</em><i style="width:${(v / m * 100).toFixed(1)}%"></i></a>`;
  const vOk = (k) => RBY[k], sOk = (k) => NAMES_LATIN[k - 1], voix = avec(tri(stats.r, vOk), ecoutes.map((e) => e.r), vOk), sours = avec(tri(stats.s, sOk), ecoutes.map((e) => e.s), sOk);
  return `<div class="duo-s"><div class="top">${backBtn()}<span>${T`Statistiques`}</span><span></span></div><h1 class="sr">${T`Statistiques`}</h1>
    <section><div class="seg" role="radiogroup" aria-label="${T`Période`}">${PERIODES.map(([p, t]) => `<button role="radio" data-act="sv-p" data-v="${p}" aria-checked="${sv.p === p}">${T(t)}</button>`).join('')}</div>
      <p class="sgrand" aria-live="polite"><b>${duree(x ? x.v : tout)}</b><small>${x ? nom(x.d) : tout ? T`soit ${duree(tout / Math.min(an ? 365 : l.length, Math.max(1, depuis)))} par jour en moyenne` : T`Écoute une sourate, ton temps s'affichera ici.`}</small>
        <small class="ecart">${!x && avant >= 60 && Math.abs(ecart) >= 60 ? (ecart > 0 ? T`${duree(ecart)} de plus que la période d'avant` : T`${duree(-ecart)} de moins que la période d'avant`) : ''}</small></p>
      <div class="sbars ${sv.p}${x ? ' pris' : ''}${sv.neuf ? ' neuf' : ''}">${l.map((b, k) => `<button data-act="sv-k" data-v="${k}" aria-pressed="${k === sv.k}" aria-label="${nom(b.d)}, ${duree(b.v)}"><i style="--k:${k / l.length};height:calc((100% - 30px) * ${b.v ? Math.max(.03, b.v / max).toFixed(3) : 0})"></i><span>${an ? date(b.d, { month: 'narrow' }) : sv.p === 'sem' ? date(b.d, { weekday: 'narrow' }) : (l.length - 1 - k) % 7 ? '' : b.d.getDate()}</span></button>`).join('')}</div>
      <div class="quatre">${nb(cours, cours > 1 ? T`jours d'affilée` : T`jour d'affilée`)}${nb(record, T`meilleure série, en jours`)}${nb(stats.verses.toLocaleString(prefs.ui), T`versets écoutés`)}${nb(duree(Object.values(stats.days).reduce((a, v) => a + v, 0)), T`depuis le début`)}</div></section>
    <section>${voix.length ? `<a class="svoix" href="#/recitateur/${voix[0][0]}"><div class="visage" aria-hidden="true">${portrait(RBY[voix[0][0]])}</div><span><small>${voix[0][1] ? T`Ta voix` : T`Ta dernière voix`}</small><b>${esc(RBY[voix[0][0]].short)}</b><em>${voix[0][1] ? duree(voix[0][1]) : ''}</em></span></a>
      <div class="lignes top3">${voix.slice(1).map(([k, v]) => rang('#/recitateur/' + k, esc(RBY[k].name), v, max3(voix))).join('')}</div>` : ''}
      ${sours.length ? `<h2 class="lbl">${sours[0][1] ? T`Tes sourates` : T`Écoutées récemment`}</h2><div class="lignes top3">${sours.map(([k, v]) => rang('#/lire/' + k, NAMES_LATIN[k - 1], v, max3(sours))).join('')}</div>` : ''}
      <p class="lead sm">${T`Ces chiffres restent sur ton appareil.`}</p></section></div>`;
}
function marksView() {
  const mk = [...marks].map((k) => k.split(':').map(Number)).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  return `<div class="top">${backBtn()}<span></span></div><h1 class="two">${T`Marque-pages`}</h1>
    ${mk.length ? `<ul class="list">${mk.map(([s, i]) => `<li><a class="srow" href="#/lire/${s}/${i + 1}"><span class="n">${s}:${i + 1}</span><span class="t"><b>${NAMES_LATIN[s - 1]}</b></span><span class="ar" lang="ar" dir="rtl">${NAMES_AR[s - 1]}</span></a></li>`).join('')}</ul>` : `<p class="lead">${T`Touche un verset dans Lire puis « Marquer » pour le retrouver ici.`}</p>`}`;
}
// Réglages : une ligne par réglage, sa valeur à droite ; toucher la ligne la change.
const CYCLES = { ui: [['fr', 'Français'], ['en', 'English']], theme: [['auto', "Selon l'heure"], ['nuit', 'Nuit'], ['jour', 'Jour']], asr: [[0, 'Standard'], [1, 'Hanafite']], ramadan: [[0, 'Calendrier'], [1, 'Un jour avant'], [-1, 'Un jour après']] };
const swrow = (k, label) => `<button class="ligne sw" role="switch" aria-checked="${!!prefs[k]}" data-act="flip" data-k="${k}"><span><b>${label}</b></span><i class="switch"></i></button>`;
const cyrow = (k, label) => `<button class="ligne" data-act="cycle" data-k="${k}"><span><b>${label}</b></span><em>${T((CYCLES[k].find(([v]) => v === prefs[k]) || CYCLES[k][0])[1])}</em></button>`;
function settingsView(sub) {
  const top = `<div class="top">${backBtn()}<span></span></div>`;
  if (sub === 'horaires') return `${top}<h1 class="two">${T`Horaires de prière`}</h1>${prayer ? `
    <div class="lignes"><button class="ligne sw" role="switch" aria-checked="true" data-act="prayer-off"><span><b>${T`Activés`}</b><small>${T`Ta position, arrondie à 1 km environ, est envoyée à aladhan.com pour les calculer.`}</small></span><i class="switch"></i></button>
      <label class="ligne"><span><b>${T`Méthode de calcul`}</b><small>${T`Choisis celle de ta mosquée`}</small></span><select id="pm">${METHODS.map(([v, l]) => `<option value="${v}" ${prefs.method === v ? 'selected' : ''}>${T(l)}</option>`).join('')}</select></label>
      ${cyrow('asr', T`Heure du Asr`)}${cyrow('ramadan', T`Début de Ramadan chez toi`)}</div>
    <h2 class="lbl">${T`Ajuster sur ta mosquée · en minutes`}</h2>
    <div class="lignes tune">${PRAYERS.map(([k, l]) => { const o = prefs.tune[k] || 0; return `<div class="ligne"><span><b>${l}</b></span><em>${pt(k)}</em><button data-act="tune" data-k="${k}" data-v="-1" aria-label="${T`${l} une minute plus tôt`}">−</button><i>${o > 0 ? '+' : ''}${o}</i><button data-act="tune" data-k="${k}" data-v="1" aria-label="${T`${l} une minute plus tard`}">+</button></div>`; }).join('')}</div>`
    : `<p class="lead">${T`Nūn demande ta position une seule fois, l'arrondit, puis calcule les horaires.`}</p><button class="btn-grad big" data-act="prayer-on">${T`Activer`}</button>`}`;
  return `${top}<h1 class="two">${T`Réglages`}</h1>
    <div class="lignes">${cyrow('ui', 'Langue · Language')}${cyrow('theme', T`Apparence`)}${swrow('whole', T`Audio en continu`)}${swrow('chain', T`Enchaîner les sourates`)}${swrow('tr', T`Traduction`)}
      <button class="ligne" data-act="sheet"><span><b>${T`Texte et lecture`}</b></span>${I.fwd}</button>
      ${ligne('#/reglages/horaires', T`Horaires de prière`, '', `<em>${prayer ? T`Activés` : T`Désactivés`}</em>`)}${swrow('lustre', T`Mode Ramadan`)}${swrow('tv', T`Écran TV`)}</div>
    <div class="lignes"><button class="ligne" data-act="clear-dl"><span><b>${T`Sourates hors-ligne`}</b><small id="storage">${T`${downloaded.size} sourate(s) téléchargée(s)`}</small></span><em>${T`Vider`}</em></button>
      ${ligneBtn('backup', T`Sauvegarder`, T`Favoris, khatma et réglages, dans un petit fichier`)}${ligneBtn('backup-pick', T`Restaurer`, T`Depuis un fichier de sauvegarde`)}</div>
    <div class="lignes">${ligneBtn('share-app', T`Envoyer l'app à un proche`)}${MAIL && !prefs.tv ? ligne('#/contacter', T`Contacter`, T`Une question, une idée, un merci`) + ligne('#/signaler', T`Signaler une erreur`, T`Un texte, un son ou un problème`) : ''}${ligne('#/confidentialite', T`Confidentialité`, T`Ce que Nūn garde et ce qui sort`)}</div>
    <p class="credits">${T`Nūn est gratuit, sans publicité et sans compte.`}<br>${T`Texte : Tanzil (écriture uthmani et tajwid), traductions et phonétique simple via alquran.cloud, phonétique précise par Nūn. Audio : everyayah.com, mp3quran.net, Internet Archive et naatify.com (Be Heaven).`}<br>${T`Mushaf : pages et mots de Quran Foundation (quran.com), écriture du Complexe du Roi Fahd pour l'impression du Coran, à Médine.`}</p>
    <details class="credits"><summary>${T`Crédits des photos`}</summary>${T`(Wikimedia Commons, fond retiré, lumière unifiée) :`}<br>${CREDITS.filter(([who]) => RECITERS.some((r) => r.photo && r.short === who)).map(([who, src]) => `${esc(who)} : ${esc(credit(src))}`).join('<br>')}</details>`;
}

// ---------- Cadres communs ----------
const NAV = [['', 'Accueil', I.home], ['recitateurs', 'Voix', I.mic], ['recherche', 'Rechercher', I.search], ['lire', 'Lire', I.book], ['plus', 'Plus', I.grid], ['profil', 'Profil', I.user]];
const TABS = NAV.filter(([p]) => p !== 'recherche');
function renderSide(route) {
  if (!wide()) return void ($('#side').innerHTML = '');
  const sky = nextSky();
  keepFocus($('#side'), `<span class="logo">NŪN</span><nav aria-label="${T`Navigation principale`}">${NAV.map(([p, l]) => `<a href="#/${p}" ${route === p ? 'aria-current="page"' : ''}>${T(l)}</a>`).join('')}</nav><a class="jour" href="#/jour">${today2()}</a>`);
}

// À la télécommande, redessiner une zone ne doit pas faire perdre le bouton choisi.
function keepFocus(box, html) {
  const f = box.contains(document.activeElement) && document.activeElement, k = f && $$('button, a[href], [tabindex="0"]', box).indexOf(f);
  box.innerHTML = html;
  if (f) $$('button, a[href], [tabindex="0"]', box)[k]?.focus({ preventScroll: true });
}
function renderDock(nav) {
  const cur = st.r ? st : last;
  const playing = st.r && !A().paused;
  // L'accueil montre déjà la lecture ; ailleurs, une ligne fine au-dessus du menu.
  const cache = !cur || ($('.lus') ? !st.r || juzOn(vise || (moment() || {}).d) : (route === '' || route === 'sourates') && !prefs.tv) || ($('.mus') && !st.r) || (!wide() && $('#roue') && !st.r);
  document.documentElement.classList.toggle('avec-lecture', !cache);
  const k = cur && cur.r + ':' + cur.s, noSync = st.r && st.cont && !st.tm, pp = `<button class="pp" data-act="toggle" aria-label="${playing ? T`Pause` : T`Lancer la lecture`}">${playing ? I.pause : I.play}</button>`;
  if (wide()) {
    keepFocus($('#dock'), cache ? '' : `<div class="mini tvb"><span class="bar"><i class="js-fill"></i></span>
      <button class="now" data-act="open" aria-label="${T`Ouvrir le lecteur`}"><b>${NAMES_LATIN[cur.s - 1]}</b><small>${esc(RBY[cur.r].name)}</small></button>
      <span class="ctrls"><button data-act="prev" aria-label="${T`Sourate précédente`}">${I.prev}</button>${pp}<button data-act="next" aria-label="${T`Sourate suivante`}">${I.next}</button></span>
      <span class="ext"><small><span class="js-time">${noSync ? '0:00' : cur.i + 1}</span> / <span class="js-dur">${noSync ? '' : VERSES[cur.s - 1]}</span></small><button data-act="fav" aria-pressed="${favs.has(k)}" aria-label="${favs.has(k) ? T`Retirer des favoris` : T`Ajouter aux favoris`}">${favs.has(k) ? I.heartOn : I.heart}</button><a href="#/lire/${cur.s}/${cur.i + 1}" aria-label="${T`Lire le texte`}">${I.book}</a><button data-act="open" aria-label="${T`Plein écran`}">${I.full}</button></span></div>`);
    return progress();
  }
  $('#dock').innerHTML = `${cache ? '' : `<div class="mini"><span class="bar"><i class="js-fill"></i></span><button class="open" data-act="open" aria-label="${T`Ouvrir le lecteur`}"></button>
      <span class="t"><b>${NAMES_LATIN[cur.s - 1]}</b><small>${noSync ? esc(RBY[cur.r].short) : T`${esc(RBY[cur.r].short)} · verset ${cur.i + 1}`}</small></span>${pp}</div>`}
    <nav class="tabs" aria-label="${T`Navigation principale`}">${TABS.map(([p, l, ic]) => `<a href="#/${p}" aria-label="${T(l)}" ${nav === p ? 'aria-current="page"' : ''}>${ic}</a>`).join('')}</nav>`;
  progress();
}

function renderPlayer() {
  const el = $('#player');
  el.hidden = !st.open;
  if (!st.open) return invite();
  const cur = st.r ? st : last;
  if (!cur) { st.open = false; el.hidden = true; return; }
  const r = RBY[cur.r], n = VERSES[cur.s - 1];
  const v = st.verses && st.vs === cur.s ? st.verses[cur.i] : null;
  if (!v) getSurah(cur.s).then((vs) => { st.verses = vs; st.vs = cur.s; if (st.open) renderPlayer(); }).catch(() => {});
  const pre = st.r && st.pre;
  const noSync = st.r && st.cont && !st.tm; // enregistrement continu sans horaires de versets
  const ar = pre ? esc(BISM) : v ? (prefs.aid && st.r ? wordsHtml(v, cur.s, cur.i) : arHtml(v)) : '…';
  const fr = pre ? lang()[2] : v ? v.fr : '';
  const ph = !prefs.ph ? '' : pre ? BISM_PH() : v ? phon(v) : '';
  const paused = !st.r || A().paused;
  el.classList.toggle('paused', paused);
  el.classList.toggle('zen', !!st.zen || !!prefs.tv);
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
      <p class="lbl">${T`Affichage du texte`}</p><div class="seg" role="radiogroup" aria-label="${T`Affichage du texte`}">${[[false, 'Verset par verset'], [true, 'Texte continu'], ['livre', 'Mushaf']].map(([v, l]) => `<button role="radio" aria-checked="${prefs.flow === v}" data-act="set" data-k="flow" data-v="${v}">${T(l)}</button>`).join('')}</div>
      ${prefs.flow === 'livre' ? `<p class="lbl">${T`Style de la page`}</p><div class="seg" role="radiogroup" aria-label="${T`Style de la page`}">${[['livre', 'Le livre'], ['veillee', 'La veillée']].map(([v, l]) => `<button role="radio" aria-checked="${prefs.mus === v}" data-act="set" data-k="mus" data-v="${v}">${T(l)}</button>`).join('')}</div>
      <p class="lbl">${T`Taille du texte`}</p><div class="opts" role="radiogroup" aria-label="${T`Taille du texte`}">${MT.map((_, k) => opt('mt', k, `<span class="ar" style="font-size:${16 + k * 6}px">ع</span>`, T`Taille ${k + 1}`)).join('')}</div>
      <p class="hint">${T`Les vraies pages du Mushaf de Médine. Glisse pour tourner la page. Touche un verset pour l'écouter, le copier, le partager ou le marquer.`}</p>` : `
      <p class="lbl">${T`Taille du texte`}</p><div class="opts" role="radiogroup" aria-label="${T`Taille du texte`}">${SIZES.map((v, k) => opt('size', v, `<span class="ar" style="font-size:${14 + k * 5}px">ع</span>`, T`Taille ${k + 1}`)).join('')}</div>
      <p class="lbl">${T`Écriture arabe`}</p><div class="opts" role="radiogroup" aria-label="${T`Écriture arabe`}">${FONTS.map(([f, l], k) => opt('font', k, `<span class="ar" style="font-family:${f}">بِسْمِ</span>${l}`, l)).join('')}</div>
      <p class="lbl">${T`Interligne`}</p><div class="seg" style="margin:0" role="radiogroup" aria-label="${T`Interligne`}">${SPACING.map(([l], k) => `<button role="radio" aria-checked="${prefs.spacing === k}" data-act="set" data-k="spacing" data-v="${k}">${T(l)}</button>`).join('')}</div>`}
      ${aidSeg()}
      <div style="margin-top:10px">
        ${sw('tajwid', T`Tajwid en couleur`, prefs.flow === 'livre' ? T`Les couleurs apparaissent quand tu touches un verset` : T`Les règles de récitation colorées, avec la légende`)}${sw('ph', T`Phonétique`, prefs.flow === 'livre' ? T`La prononciation du verset récité, sous la page` : T`La prononciation en lettres latines sous l’arabe`)}${prefs.ph ? `<div class="seg" role="radiogroup" aria-label="${T`Phonétique`}">${[['precise', T`Précise`, 'raḥīm'], ['simple', T`Simple`, 'raheem']].map(([v, l, x]) => `<button role="radio" aria-checked="${prefs.phs === v}" data-act="set" data-k="phs" data-v="${v}">${l} · ${x}</button>`).join('')}</div>${prefs.phs === 'simple' ? '' : `<p class="hint">${T`ā, ī, ū : voyelle longue. Un point dessous (ḥ, ṣ, ḍ, ṭ, ẓ) : une autre lettre arabe que h, s, d, t, z. La marque ʿ est la lettre ʿayn.`}</p>`}` : ''}
        ${sw('tr', T`Traduction`, prefs.flow === 'livre' ? T`Le sens du verset récité, sous la page` : T`Le sens du verset sous le texte`)}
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
      <section class="sheet vsheet hide-sb" role="dialog" aria-modal="true" aria-label="${T`Verset ${i + 1}`}">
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
// ---------- Installer Nūn sur l'écran d'accueil ----------
// Le panneau vient tout seul sur l'accueil, son arrêté, après une première écoute ou dès le deuxième jour, puis au plus toutes les trois semaines.
const inst = { jour: '', jours: 0, apres: 0, fini: false, ...ls.get('nun.inst', {}) };
if (inst.jour !== today()) { inst.jour = today(); inst.jours++; ls.set('nun.inst', inst); }
let bip = null, instT = 0; // bip : la demande d'installation que Chrome nous confie
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); bip = e; if (inst.fini) { inst.fini = false; ls.set('nun.inst', inst); } invite(); if (route === 'profil' && !$('#layer .sheet')) render(); }); // Chrome ne le propose que si Nūn n'est pas (ou plus) installée
window.addEventListener('appinstalled', () => { bip = null; inst.fini = true; ls.set('nun.inst', inst); closeSheet(); if (route === 'profil') render(); toast(T('Nūn est installée.')); });
function moyen() {
  const ua = navigator.userAgent;
  if (window.NunAndroid || prefs.tv || navigator.standalone || matchMedia('(display-mode: standalone)').matches) return '';
  if (/Instagram|FBAN|FBAV|FB_IAB|musical_ly|TikTok|Bytedance|Snapchat|LinkedInApp/i.test(ua)) return 'nav';
  if (bip) return 'direct';
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ios';
  return /Android/.test(ua) ? 'menu' : '';
}
function invite() {
  clearTimeout(instT);
  instT = setTimeout(() => {
    const ecoute = khatm.size || Object.values(stats.days).reduce((a, v) => a + v, 0) >= 60;
    if (route || st.open || !A().paused || document.hidden || $('#layer .sheet') || inst.fini || Date.now() < inst.apres || !(ecoute || inst.jours > 1)) return;
    if (['direct', 'ios', 'nav'].includes(moyen())) installSheet(); // « menu » : Nūn est peut-être déjà installée, on ne dérange pas
  }, 2500);
}
function installSheet() {
  const m = moyen(), li = (i, t, s = '') => `<li>${i}<span>${t}${s && `<small>${s}</small>`}</span></li>`;
  if (!m) return;
  inst.apres = Date.now() + 21 * 864e5; ls.set('nun.inst', inst);
  const pts = svg('<path d="M5.5 12h.01M12 12h.01M18.5 12h.01" stroke-width="3"/>'), plus = svg('<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.5v7M8.5 12h7"/>');
  const titre = m === 'nav' ? T`Ouvre Nūn dans ton navigateur.` : T`Garde Nūn près de toi.`;
  pushOv('sheet');
  $('#layer').innerHTML = `<div class="scrim" data-act="close-sheet"></div><section class="sheet inst hide-sb" tabindex="-1" role="dialog" aria-modal="true" aria-label="${titre}">
    <span class="grab" aria-hidden="true"></span><div class="rang" aria-hidden="true"><i></i><i></i><img src="icons/nun-192.png" alt=""><i></i><i></i></div><h2>${titre}</h2>
    ${m === 'direct' ? `<p class="lead">${T`Sur ton écran d'accueil, à un geste. Gratuit, sans compte.`}</p>` : m === 'nav' ? `<p class="lead">${T`Ici, elle ne peut pas s'installer.`}</p>` : ''}
    ${m === 'direct' ? '' : `<ol>${m === 'ios' ? li(I.share, T`Touche Partager`, T`Parfois derrière •••`) + li(plus, T`Choisis « Sur l'écran d'accueil »`) + li(I.check, T`Touche Ajouter`)
    : m === 'nav' ? li(pts, T`Touche ••• en haut`) + li(I.full, T`Choisis « Ouvrir dans le navigateur »`) : li(pts, T`Ouvre le menu de ton navigateur`) + li(plus, T`Choisis « Ajouter à l'écran d'accueil »`)}</ol>`}
    <button class="btn-grad big" data-act="${m === 'direct' ? 'inst-go' : m === 'nav' ? 'inst-lien' : 'inst-vu'}">${m === 'direct' ? T`Installer` : m === 'nav' ? T`Copier le lien` : T`J'ai compris`}</button>
    <button class="btn-line" data-act="close-sheet">${m === 'nav' ? T`Continuer ici` : T`Plus tard`}</button></section>`;
  $('#layer .sheet').focus({ preventScroll: true });
}
window.addEventListener('popstate', (e) => {
  const ov = e.state?.ov;
  if (ov !== 'sheet') $('#layer').innerHTML = '';
  if (!ov && st.open) { st.open = false; if (document.fullscreenElement) document.exitFullscreen(); renderPlayer(); }
});

// ---------- Mises à jour ----------
let route = '';
const IN_PLUS = ['adhkar', 'hadiths', 'doua', 'noms', 'qibla', 'apprendre'], IN_PROFILE = ['profil', 'confidentialite', 'signaler', 'contacter', 'reglages', 'marque-pages', 'statistiques'];
const navOf = (r) => (r === 'jour' || r === 'sourates' ? '' : r === 'recitateur' ? 'recitateurs' : IN_PLUS.includes(r) ? 'plus' : IN_PROFILE.includes(r) ? 'profil' : r);
function render() {
  document.documentElement.lang = prefs.ui;
  document.title = T`Nūn — Récitations du Coran`;
  $('#player').setAttribute('aria-label', T`Lecteur`);
  const [p, a, b] = location.hash.replace(/^#\/?/, '').split('/');
  route = ['sourates', 'recitateur', 'recitateurs', 'lire', 'recherche', 'profil', 'adhkar', 'plus', 'hadiths', 'doua', 'noms', 'qibla', 'apprendre', 'confidentialite', 'jour', 'reglages', 'marque-pages', 'statistiques', ...(MAIL ? ['signaler', 'contacter'] : [])].includes(p) ? p : '';
  applyTheme();
  $('#view').innerHTML = route === 'jour' ? jourView() : route === 'reglages' ? settingsView(a) : route === 'marque-pages' ? marksView() : route === 'statistiques' ? statsView() : route === 'confidentialite' ? privacyView() : route === 'signaler' ? reportView() : route === 'contacter' ? contactView() : route === 'doua' ? douaView(a) : route === 'noms' ? '<section class="ds nom"></section>' : route === 'qibla' ? '<section class="ds qib"></section>' : route === 'apprendre' ? learnView(a) : route === 'hadiths' ? hadithsView(a, b) : route === 'adhkar' ? adhkarView(a) : route === 'plus' ? plusView() : route === 'recitateurs' ? recitersView() : route === 'recitateur' ? reciterView(a) : route === 'lire' ? readView(a, b) : route === 'recherche' ? searchView() : route === 'profil' ? profileView() : homeView();
  const navRoute = navOf(route);
  if (!IN_PROFILE.includes(route)) { rp.h = location.hash; rp.t = route === 'lire' && +a ? NAMES_LATIN[a - 1] + (b ? ' ' + a + ':' + b : '') : $('#view h1')?.innerText.split('\n')[0] || $('.ds')?.getAttribute('aria-label') || T`Accueil`; }
  document.documentElement.classList.toggle('focus', !!$('.ds, .hread'));
  document.documentElement.classList.toggle('plein', !!$('.ecran'));
  document.documentElement.classList.toggle('mushaf', !!$('.mus'));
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
  setupHome(); setupRoue(); poserLustre();
  if ($('.lus') && prefs.tv && !st.open && document.activeElement === document.body) $('.lus .pied button, .lus .pied a').focus({ preventScroll: true });
  if ($('#roue') && prefs.tv && !st.open && document.activeElement === document.body) $('#roue').children[rl.k].focus({ preventScroll: true });
  if (route === 'jour') { fillVerseOfDay(); fillHadithOfDay(); }
  if (route === 'reglages' && navigator.storage?.estimate) navigator.storage.estimate().then(({ usage }) => { const el = $('#storage'); if (el) el.textContent = T`${downloaded.size} sourate(s) · ${(usage / 1048576).toFixed(0)} Mo utilisés`; });
}

function fillVerseOfDay() {
  const { s, i } = verseOfDay();
  getSurah(s).then((v) => { const el = $('#vday-fr'); if (el) el.textContent = v[i].fr; }).catch(() => {});
}

function sync() {
  syncHome();
  renderDock(navOf(route));
  poserLustre();
  renderPlayer();
  $$('.srow.on').forEach((b) => b.classList.remove('on'));
  if (st.r) $(`.srow[data-r="${st.r}"][data-s="${st.s}"]`)?.classList.add('on');
  musSync();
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
    case 'home-go': homeGo(); break;
    case 'home-pas': homePas(+d.v); break;
    case 'pel': if (s === hm.s) homeGo(); else pelGo(s); break;
    case 'roue': if (+d.k === rl.k) roueOpen(); else roueSet(+d.k); break;
    case 'voix-go': { const id = rl.items[rl.k].id; if (st.r === id) toggle(); else play(id, hasSurah(id, hm.s || 1) ? hm.s || 1 : nextAvail(id, 0, 1)); break; }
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
    case 'mus-t': musGrand(prefs.mt + +d.v); break;
    case 'lire-m': if (d.v) mus.avant = prefs.flow; setPref('flow', d.v || (mus.avant === true)); $(`.lm [data-v="${d.v}"]`)?.focus({ preventScroll: true }); break;
    case 'mus-page': musTourne(+d.v); break;
    case 'mus-voix': { if (!st.r) { const o = $('.mus').dataset; play(voice(), +o.s, +o.i); break; } const p = musOu(mus.lu); if (p) musVa(musBase(p), true); break; }
    case 'mus-re': render(); break;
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
    case 'set': setPref(d.k, d.v === 'true' ? true : d.v === 'false' ? false : /^-?\d+$/.test(d.v) ? +d.v : d.v); $(`#layer [data-k="${d.k}"][data-v="${d.v}"]`)?.focus(); break;
    case 'sv-p': sv.p = d.v; sv.k = -1; render(); $(`[data-act="sv-p"][data-v="${d.v}"]`)?.focus({ preventScroll: true }); break;
    case 'sv-k': sv.k = sv.k === +d.v ? -1 : +d.v; sv.neuf = false; render(); sv.neuf = true; $(`[data-act="sv-k"][data-v="${d.v}"]`)?.focus({ preventScroll: true }); break;
    case 'cycle': { const l = CYCLES[d.k].map(([v]) => v); setPref(d.k, l[(l.indexOf(prefs[d.k]) + 1) % l.length]); $(`[data-act="cycle"][data-k="${d.k}"]`)?.focus(); break; }
    case 'flip':
      prefs[d.k] = !prefs[d.k];
      savePrefs();
      if (d.k === 'whole' && st.r) play(st.r, st.s, st.i); // on reprend au même verset dans le nouveau format
      if ($('#layer .sheet')) { if (route === 'reglages') render(); renderSheet(); fillRead(); $(`#layer [data-k="${d.k}"]`)?.focus(); }
      else if (st.open) renderPlayer();
      else { render(); $(`#view [data-act="flip"][data-k="${d.k}"]`)?.focus(); }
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
    case 'juz-go': juzGo(+d.v); break;
    case 'auj': auj(); break;
    case 'trente': prefs.trente = +d.v; savePrefs(); render(); break;
    case 'juz': {
      const y = moment()?.y || ramadan()?.[1], l = juzRead(y), k = +d.v;
      if (!y) break;
      l.has(k) ? l.delete(k) : l.add(k);
      if (k === 29 && $('#pied') && moment()?.n === 29) l.has(29) ? l.add(30) : l.delete(30); // « Juz 29 et 30 »
      ls.set('nun.juz', juz = { y, l: [...l] });
      if (navigator.vibrate) navigator.vibrate(8);
      if ($('#lus-go')) { keepFocus($('#lus-go'), lusGo(moment(), vise || moment().d)); poserLustre(); break; }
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
      drawTextCard({ ar: h.ar, fr: h.tr }, HCOLS[d.c][1], `${HCOLS[d.c][0].toUpperCase()} · ${d.n}`)
        .then((cv) => saveCard(cv, `nun-hadith-${d.c}-${d.n}.png`, T('Image du hadith enregistrée.'))).catch(() => toast(T('Impossible de créer l’image.')));
      break;
    }
    case 'word': renderWordSheet(s, i, +d.k).catch(() => toast(T('Texte indisponible hors-ligne.'))); break;
    case 'word-play': if (d.src) playWord(d.src, +d.n); break;
    case 'sheet': renderSheet(); break;
    case 'close-sheet': closeSheet(); break;
    case 'inst': installSheet(); break;
    case 'inst-go': { const p = bip; bip = null; closeSheet(); p?.prompt(); break; } // une demande ne sert qu'une fois
    case 'inst-lien': closeSheet(); toast(T(await copyText(appUrl()) ? 'Lien copié : tu peux le coller où tu veux.' : 'Impossible de copier ici.')); break;
    case 'inst-vu': inst.fini = true; ls.set('nun.inst', inst); closeSheet(); break;
    case 'backup': saveBackup(); break;
    case 'backup-pick': pickBackup(); break;
    case 'restore': restoreBackup(); break;
    case 'rp': rp.k = +d.v; $$('[data-act="rp"]').forEach((b, k) => b.setAttribute('aria-checked', k === rp.k)); break;
    case 'rp-page': rp.t = ''; $('#rpw').remove(); break;
    case 'rp-send': sendReport(); break;
    case 'mail-copie': toast(await copyText(MAIL) ? T('Adresse copiée.') : MAIL); break;
  }
});

function setPref(k, v) {
  // En changeant la langue de l'interface, la traduction par défaut suit (français ↔ anglais).
  if (k === 'ui' && prefs.tl === (v === 'en' ? 'fr.hamidullah' : 'en.sahih')) { prefs.tl = v === 'en' ? 'en.sahih' : 'fr.hamidullah'; st.verses = null; st.vs = 0; }
  prefs[k] = v;
  savePrefs();
  if (prayerStale()) refreshPrayer();
  if (k === 'mus') applyTheme();
  if (k === 'mt' && $('.mus')) { musGrand(v); return renderSheet(); }
  if ($('#layer .sheet')) { if (k === 'flow') render(); renderSheet(); if (k !== 'flow') fillRead(); } else render();
}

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
  if (e.target.id !== 'q') return;
  const q = e.target.value;
  const res = $('#qres');
  if (res) { res.innerHTML = searchRes(q); searchText(q); } else $('#slist').innerHTML = surahRows(e.target.dataset.r, q);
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
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('.mr')) { e.preventDefault(); return e.target.click(); }
  if ($('.mus') && !prefs.tv && !st.open && !$('#layer .sheet') && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); return musTourne(e.key === 'ArrowLeft' ? 1 : -1); }
  if (!prefs.tv && !st.open && e.key.startsWith('Arrow') && !e.target.matches?.('input, select, textarea')) { // l'ordinateur se conduit aussi aux flèches
    if ($('#pel') && !$('#layer .sheet') && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); return homePas(e.key === 'ArrowRight' ? 1 : -1); }
    if (roueJours(e.key) || roueKey(e.key)) return e.preventDefault();
  }
  if (e.key === ' ' && !e.target.matches('input, button, a, [role="slider"]') && st.r) { e.preventDefault(); toggle(); }
});

window.addEventListener('hashchange', () => { vise = 0; closeSheet(true); render(); if (!/^#\/lire\/\d+\/\d+/.test(location.hash)) toTop(); });
window.addEventListener('pagehide', () => ls.set('nun.stats', stats));
let vuM = JSON.stringify(moment());
function minute() {
  const m = JSON.stringify(moment());
  if (prefs.theme === 'auto' || m !== vuM) applyTheme();
  if (m !== vuM) { vuM = m; vise = 0; if (route === '' || route === 'jour') render(); } // Maghrib, Fajr, Aïd : l'accueil change de lumière
  if (!tour) poserLustre(); // la lampe du jour monte
  if (prayerStale()) return refreshPrayer(); // minuit passé : horaires du nouveau jour
  const np = nextSky(), el = $('#pleft');
  if (np && el) { if (el.dataset.k !== np.k) render(); else el.textContent = T`dans ${leftLabel(np.left)}`; }
}
setInterval(minute, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) minute(); });
document.addEventListener('input', (e) => { if (e.target.id === 'nomr') goNom(+e.target.value - 1, true); });
document.addEventListener('change', (e) => {
  if (e.target.id === 'tl') {
    prefs.tl = e.target.value;
    savePrefs();
    st.verses = null; st.vs = 0; // le lecteur recharge le texte dans la nouvelle langue
    fillRead();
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
  if (best.type === 'search') best.readOnly = true; // passer dessus n'ouvre pas le clavier de la TV, OK l'ouvre
  best.focus({ preventScroll: true });
  best.scrollIntoView({ block: 'center', inline: 'nearest' });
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
    if ($('#layer .sheet')) closeSheet(); else if (st.open) closePlayer(); else if (location.hash && location.hash !== '#/') history.back(); else $('#side [aria-current]')?.focus();
    return;
  }
  if (k === 'Enter' && e.target.type === 'search' && e.target.readOnly) { e.preventDefault(); const q = e.target; q.readOnly = false; q.blur(); q.focus(); return; }
  // Haut et bas sortent toujours d'un champ ; gauche et droite y restent tant qu'il y a du texte à parcourir.
  const leave = e.target.matches?.('input') && (k === 'ArrowUp' || k === 'ArrowDown' || (e.target.type === 'search' && (e.target.readOnly || !e.target.value)));
  if (k.startsWith('Arrow') && (!typing || leave)) {
    e.preventDefault();
    if (st.open && $('#player').classList.contains('calm')) return; // la touche réaffiche seulement les commandes
    if (!roueJours(k) && !roueKey(k)) moveFocus(k);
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
  const t = e.touches[0], zone = e.target.id !== 'anneau' && e.target.closest('#player, .mini, .sheet, .ds, .hread, .lus');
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
  if (zone.matches('.lus')) { if (horiz && dx < 0) location.hash = '#/sourates'; return; }
  if (zone.matches('.hread')) { if (horiz) $$('.hnav [data-act="hgo"]').find((x) => x.classList.contains('rond') === dx < 0)?.click(); return; }
  if (horiz) {
    if (!st.r) return;
    skipSurah(dx < 0 ? 1 : -1);
    if (navigator.vibrate) navigator.vibrate(8);
    return;
  }
  if (up && zone.matches('.mini')) openPlayer();
}, { passive: true });

render();

// Combien de personnes utilisent Nūn : une ouverture par jour et par appareil, sans rien d'autre que le type d'app.
function compter() {
  if (!COMPTEUR || !prefs.compte || navigator.globalPrivacyControl || navigator.webdriver || location.hostname !== 'katanakiworks.github.io') return;
  const vu = ls.get('nun.vu', '');
  if (vu === today()) return;
  const sorte = window.NunAndroid ? 'apk' : prefs.tv ? 'tele' : navigator.standalone || matchMedia('(display-mode: standalone)').matches ? 'installee' : 'navigateur';
  const envoie = (p, t) => fetch(`https://${COMPTEUR}.goatcounter.com/count?${new URLSearchParams({ p, t, rnd: Date.now() })}`, { mode: 'no-cors', credentials: 'omit', referrerPolicy: 'no-referrer' });
  envoie(`jour-${sorte}`, `Ouvertures du jour · ${sorte}`).then(() => { ls.set('nun.vu', today()); if (!vu) return envoie(`nouveau-${sorte}`, `Nouveaux appareils · ${sorte}`); }).catch(() => {}); // sans internet : au prochain démarrage
}
compter();
document.addEventListener('visibilitychange', () => { if (!document.hidden) compter(); }); // sur téléphone, l'app reste ouverte plusieurs jours

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
