import { RECITERS, VERSES, NAMES_AR, NAMES_LATIN, surahTone, isMedinan, CREDITS } from './data.js';
import { EN } from './i18n.js';
import { ADHKAR_CATS, ADHKAR_FR } from './adhkar.js';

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
const DEFAULTS = { ui: UI0, theme: 'auto', size: 28, font: 0, spacing: 1, tr: true, follow: true, chain: true, flow: false, tv: /SmartTV|Tizen|Web0S|webOS|BRAVIA|Android TV|GoogleTV|AFT[A-Z]|CrKey|HbbTV|Roku|Viera|NetCast/i.test(navigator.userAgent), method: 'auto', asr: 0, tune: {}, tl: UI0 === 'en' ? 'en.sahih' : 'fr.hamidullah', ph: false, tajwid: false, wbw: false, rate: 1, whole: true, followed: ['alafasy', 'husary', 'muaiqly', 'minshawi'] };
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
const leftLabel = (min) => (min >= 60 ? T`${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}` : `${min} min`);
if (prayerStale()) refreshPrayer();

const FONTS = [["'Amiri Quran', Amiri, serif", 'Amiri'], ["'Scheherazade New', serif", 'Scheherazade'], ["'Noto Naskh Arabic', serif", 'Naskh']];
const SIZES = [24, 28, 32, 36, 42, 48];
const SPACING = [['Serré', 1.9], ['Normal', 2.25], ['Aéré', 2.6]];

function applyTheme() {
  const m = nowMin();
  // Auto : jour entre Fajr et Maghrib si les horaires sont connus, sinon de 6 h à 18 h.
  const day = prayer && prayer.date === today() ? m >= toMin(pt('Fajr')) && m < toMin(pt('Maghrib')) : m >= 360 && m < 1080;
  const t = prefs.theme === 'auto' ? (day ? 'jour' : 'nuit') : prefs.theme;
  document.documentElement.dataset.theme = t;
  document.documentElement.classList.toggle('tv', !!prefs.tv);
  document.documentElement.style.setProperty('--ts', prefs.size / 28); // la traduction et la phonétique suivent la taille choisie
  $('meta[name="theme-color"]').content = t === 'nuit' ? '#0b0b0d' : '#f3eee7';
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
// shortcut: le mot récité est estimé au prorata des lettres dans le verset ; passer aux horaires mot à mot de quran.com pour les voix qui les ont.
const kara = { key: '', cum: [], last: -1, raf: 0 };
function wordsHtml(a, s, i) {
  const ws = verseWords(a), lens = ws.filter((w) => w.k >= 0).map((w) => w.plain.replace(/[^ء-يٱ-ۓ]/g, '').length || 1);
  let c = 0; kara.cum = lens.map((l) => (c += l)); kara.key = s + ':' + i; kara.last = -1;
  return ws.map((w) => (w.k >= 0 ? `<span class="w" data-act="word" data-s="${s}" data-i="${i}" data-k="${w.k}">${w.html}</span>` : `<span class="wm">${w.html}</span>`)).join(' ');
}
function karaoke() {
  kara.raf = 0;
  const p = A();
  if (!st.open || !prefs.wbw || !st.r || st.pre || p.paused || kara.key !== st.s + ':' + st.i) return;
  let a = 0, b = p.duration;
  if (st.cont) { if (!st.tm) return; a = st.tm[st.i].a; b = st.tm[st.i].b; }
  if (b > a && kara.cum.length) {
    const f = Math.min(0.999, Math.max(0, (p.currentTime - a) / (b - a))) * kara.cum[kara.cum.length - 1];
    const k = kara.cum.findIndex((x) => x > f);
    if (k !== kara.last) {
      kara.last = k;
      $$('#player .arv .w').forEach((el, j) => { el.classList.toggle('on', j === k); el.classList.toggle('past', j < k); });
    }
  }
  kara.raf = requestAnimationFrame(karaoke);
}
const startKaraoke = () => { if (!kara.raf) kara.raf = requestAnimationFrame(karaoke); };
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
  getJSON(`https://api.quran.com/api/v4/verses/by_key/${s}:${i + 1}?words=true&word_fields=text_uthmani&word_translation_language=en`).then((j) => {
    const qw = j.verse.words.filter((x) => x.char_type_name === 'word')[k];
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
let curP = 0;
const A = () => players[curP];
const blobUrls = [null, null];
let preKey = null;
const st = { r: null, s: 1, i: 0, pre: false, rep: 1, repLeft: 1, verses: null, vs: 0, open: false, cont: false, tm: null };
const audioUrl = (r, s, a) => `https://everyayah.com/data/${RBY[r].folder}/${pad3(s)}${pad3(a)}.mp3`;
const keyOf = (pre, s, i) => `${st.r}:${pre ? 'b' : s + ':' + i}`;

async function loadInto(k, u) {
  if (blobUrls[k]) { URL.revokeObjectURL(blobUrls[k]); blobUrls[k] = null; }
  try {
    const hit = 'caches' in window && await caches.match(u);
    if (hit) { blobUrls[k] = URL.createObjectURL(await hit.blob()); players[k].src = blobUrls[k]; return; }
  } catch { /* cache illisible : on lit en ligne */ }
  players[k].src = u;
}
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
  if (st.rep > 1) return null;
  if (st.i + 1 < VERSES[st.s - 1]) return { pre: false, s: st.s, i: st.i + 1 };
  return null;
}
function preloadNext() {
  const n = nextItem();
  if (!n) { preKey = null; return; }
  const key = keyOf(n.pre, n.s, n.i);
  if (preKey === key) return;
  preKey = key;
  const k = 1 - curP;
  loadInto(k, n.pre ? audioUrl(st.r, 1, 1) : audioUrl(st.r, n.s, n.i + 1)).then(() => players[k].load());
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
  preKey = null;
  const s0 = st.s;
  getSurah(s0).then((v) => { st.verses = v; st.vs = s0; sync(); }).catch(() => {});
  st.cont = contOn(st.r);
  st.tm = null;
  if (st.cont) startSurah(); else startAyah();
}

async function startSurah() {
  const token = (startAyah.n = (startAyah.n || 0) + 1);
  const { r, s, i } = st;
  players.forEach((p) => p.pause());
  const [, tm] = await Promise.all([loadInto(curP, fullUrl(r, s)), getTimings(r, s)]);
  if (token !== startAyah.n) return; // une autre sourate a été demandée entre-temps
  st.tm = tm;
  st.pre = !(i > 0 && tm) && hasBism(s);
  try { A().currentTime = i > 0 && tm ? tm[i].a : 0; } catch { /* pas encore chargé */ }
  A().play().catch(() => sync());
  last = { r, s, i: st.i };
  ls.set('nun.last', last);
  sync();
  updateMedia();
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
  preKey = null;
  if (st.rep === 1) preloadNext();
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
function homeView() {
  const cards = RECITERS.map((r, k) => `
    <a class="rcard ${k === 0 ? 'on' : ''}" href="#/recitateur/${r.id}" style="--tone:${r.tone}" aria-label="${T`Voir les sourates de ${esc(r.name)}`}">
      ${portrait(r)}<span class="fade"></span>
      <span class="meta"><span class="ar" lang="ar" dir="rtl">${r.ar}</span><b>${esc(r.name)}</b><small>${rinfo(r, T`Coran complet`)}</small></span>
    </a>`).join('');
  const vd = verseOfDay();
  const np = nextPrayer();
  const prayerCard = prayer ? `
    <section class="pcard" aria-label="${T`Horaires de prière`}">
      <div class="pnext"><small class="muted">${T`Prochaine prière`}${np.tomorrow ? T` · demain` : ''}</small><b>${np.l} · ${np.at}</b><span class="pleft" id="pleft" data-k="${np.k}">${T`dans ${leftLabel(np.left)}`}</span></div>
      <div class="prow">${PRAYERS.map(([k, l]) => `<span class="${k === np.k ? 'on' : ''}"><small>${l}</small>${pt(k)}</span>`).join('')}</div>
      <a class="pmeth" href="#/profil">${esc(T((METHODS.find(([v]) => v === prayer.pm && v !== 'auto') || [0, prayer.m || 'Méthode de calcul'])[1]))}${prayer.asr ? T` · Asr hanafite` : ''}${prayer.tz ? ` · ${esc(prayer.tz)}` : ''} · <u>${T`régler`}</u></a>
    </section>` : `
    <button class="pcard pask" data-act="prayer-on">
      <span><b>${T`Horaires de prière`}</b><small class="muted">${T`Active-les pour voir la prochaine prière. Le thème Auto suivra aussi Fajr et Maghrib.`}</small></span>
      <span class="btn-line" aria-hidden="true">${T`Activer`}</span>
    </button>`;
  return `
    <header class="top only-phone"><span class="logo">${I.logo}NŪN</span>
      <span style="display:flex;gap:8px"><button class="icon-btn" data-act="share-app" aria-label="${T`Partager l'app`}">${I.share}</button><button class="icon-btn" data-act="theme-cycle" aria-label="${T`Changer de thème`}">${I.moon}</button></span></header>
    <div class="top"><h1 class="two" style="margin-top:22px">${greeting()}<br><span>${T`quelle voix ce soir ?`}</span></h1>
      <span class="only-desk" style="gap:8px"><button class="icon-btn" data-act="share-app" aria-label="${T`Partager l'app`}">${I.share}</button><button class="icon-btn" data-act="theme-cycle" aria-label="${T`Changer de thème`}">${I.moon}</button></span></div>
    <div class="row-head" style="margin-top:22px"><h2 class="sec" style="margin:0">${T`Récitateurs`}</h2><a class="seeall" href="#/recitateurs">${T`Tout voir`}</a></div>
    <section aria-label="${T`Récitateurs`}"><div class="carousel hide-sb" id="car">${cards}</div>
      <div class="dots" aria-hidden="true">${RECITERS.map((_, k) => `<i class="${k === 0 ? 'on' : ''}"></i>`).join('')}</div></section>
    <div class="shortcuts">
      <a class="plus-card sc" href="#/adhkar/matin-soir" style="--tone:#6b4a2d">${I.sun}<b>${isMorning() ? T`Adhkars du matin` : T`Adhkars du soir`}</b><small>${T`Hisn al-Muslim, avec compteur`}</small></a>
      <a class="plus-card sc" href="#/hadiths" style="--tone:#4b3a2a">${I.book}<b>${T`Hadiths`}</b><small>${T`Nawawi, Bukhari, Muslim`}</small></a>
    </div>
    ${shelf(T`Écoutés récemment`, recent)}
    ${shelf(T`Tes favoris`, [...favs].reverse().map((k) => { const [r, s] = k.split(':'); return { r, s: +s }; }))}
    ${prayerCard}
    <section class="vday" style="--tone:${surahTone(vd.s)}" aria-label="${T`Verset du jour`}">
      <p class="vday-k">${T`Verset du jour`} · ${NAMES_LATIN[vd.s - 1]} ${vd.s}:${vd.i + 1}</p>
      <p class="vday-ar" lang="ar" dir="rtl" id="vday-ar">…</p>
      <p class="vday-fr" id="vday-fr"></p>
      <div class="vday-act">
        <button class="btn-grad" data-act="playv" data-s="${vd.s}" data-i="${vd.i}">${I.play}${T`Écouter`}</button>
        <button class="btn-glass" data-act="card" data-s="${vd.s}" data-i="${vd.i}">${I.image}${T`Image`}</button>
        <button class="btn-glass" data-act="verse" data-s="${vd.s}" data-i="${vd.i}" aria-label="${T`Plus d'actions`}">${I.share}</button>
      </div>
    </section>
    <section class="vday hday" style="--tone:#4b3a2a" aria-label="${T`Hadith du jour`}">
      <p class="vday-k">${T`Hadith du jour`} · ${T`An-Nawawi`} ${hadithOfDay()}</p>
      <p class="vday-ar hd-ar" lang="ar" dir="rtl" id="hday-ar">…</p>
      <p class="vday-fr" id="hday-tr"></p>
      <div class="vday-act">
        <a class="btn-grad" href="#/hadiths/nawawi">${I.book}${T`Les 40`}</a>
        <button class="btn-glass" data-act="hcard" data-c="nawawi" data-n="${hadithOfDay()}">${I.image}${T`Image`}</button>
        <button class="btn-glass" data-act="hfav" data-c="nawawi" data-n="${hadithOfDay()}" aria-pressed="${isHfav('nawawi', hadithOfDay())}" aria-label="${T`Ajouter aux favoris`}">${I.heart}</button>
      </div>
    </section>`;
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
    ${portrait(r)}<span class="fade"></span>
    <span class="meta"><span class="ar" lang="ar" dir="rtl">${r.ar}</span><b>${esc(r.name)}</b><small>${rinfo(r, T`Coran complet`)}</small></span></a>`;
function recitersView() {
  const mine = prefs.followed.map((id) => RBY[id]).filter(Boolean);
  return `
    <div class="top">${backBtn()}<span></span></div>
    <h1 class="two" style="margin-top:16px">${T`Récitateurs`}<br><span>${T`${RECITERS.length} voix`}</span></h1>
    <label class="field" style="margin-top:20px">${I.search}<span class="sr">${T`Chercher une voix`}</span><input id="rq" type="search" placeholder="${T`Nom du récitateur`}" autocomplete="off"></label>
    ${mine.length ? `<h2 class="sec rsec">${T`Tes voix`}</h2><div class="rgrid">${mine.map(rtile).join('')}</div>` : ''}
    <h2 class="sec rsec">${T`Toutes les voix`}</h2>
    <div class="rgrid" id="rall">${[...RECITERS].sort((a, b) => a.name.localeCompare(b.name, 'fr', { sensitivity: 'base' })).map(rtile).join('')}</div>
    <p class="empty" id="rnone" hidden>${T`Aucune voix ne correspond.`}</p>`;
}
// ---------- Adhkars (Hisn al-Muslim) ----------
const adhkarCache = new Map();
const DHIKR_REPEAT = { 83: 7 }; // le texte indique « sept fois » alors que l'API note 1
function getAdhkar(chap) {
  if (!adhkarCache.has(chap)) {
    const load = (l) => fetch(`https://www.hisnmuslim.com/api/${l}/${chap}.json`).then((r) => (r.ok ? r.text() : Promise.reject(new Error('HTTP ' + r.status)))).then((t) => Object.values(JSON.parse(t.replace(/^\uFEFF/, '')))[0]);
    const p = Promise.all([load('ar'), load('en')]).then(([ar, en]) => ar.map((a, k) => ({
      id: a.ID, ar: a.ARABIC_TEXT.trim(), ph: (en[k]?.LANGUAGE_ARABIC_TRANSLATED_TEXT || '').trim(), en: (en[k]?.TRANSLATED_TEXT || '').replace(/\s+/g, ' ').trim(),
      fr: ADHKAR_FR[a.ID] || '', n: DHIKR_REPEAT[a.ID] || a.REPEAT || 1, audio: String(a.AUDIO || '').replace(/^http:/, 'https:')
    })));
    adhkarCache.set(chap, p);
    p.catch(() => adhkarCache.delete(chap));
  }
  return adhkarCache.get(chap);
}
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
function adhkarView(cat) {
  const c = ADHKAR_CATS.find(([k]) => k === cat) || ADHKAR_CATS[0];
  return `
    <div class="top">${backBtn()}<span></span></div>
    <h1 class="two" style="margin-top:16px">${T`Adhkars`}<br><span>${T(c[2])}</span></h1>
    <div class="seg" role="tablist" style="margin-top:18px">${ADHKAR_CATS.map(([k, , l]) => `<a role="tab" aria-selected="${k === c[0]}" aria-checked="${k === c[0]}" href="#/adhkar/${k}">${T(l)}</a>`).join('')}</div>
    <div class="dk-prog" aria-hidden="true"><i id="dkprog"></i></div>
    <div id="dlist" data-chap="${c[1]}"><p class="spin">${T`Chargement…`}</p></div>
    <button class="btn-line" data-act="dhikr-reset" style="margin-top:18px">${T`Remettre les compteurs à zéro`}</button>
    <p class="credits">${T`Arabe, phonétique, anglais et audio : Hisn al-Muslim (hisnmuslim.com). Traduction française proposée par Nūn.`}</p>`;
}
const dhikrCard = (x) => {
  const k = dhikrCount(x.id), done = k >= x.n;
  return `<article class="dhikr ${done ? 'done' : ''}" data-id="${x.id}">
    <p class="dk-ar" lang="ar" dir="rtl">${esc(x.ar)}</p>
    ${prefs.ph && x.ph ? `<p class="dk-ph">${esc(x.ph)}</p>` : ''}
    ${prefs.tr ? `<p class="dk-tr">${esc(prefs.ui === 'en' ? x.en : x.fr || x.en)}</p>` : ''}
    <div class="dk-bar">
      ${x.audio ? `<button class="chip" data-act="dhikr-play" data-src="${x.audio}" aria-label="${T`Écouter`}">${I.play}${T`Écouter`}</button>` : '<span></span>'}
      <button class="dk-count" data-act="dhikr" data-id="${x.id}" data-n="${x.n}" aria-label="${T`Compter`} ${k} / ${x.n}">${done ? I.check : ''}<b>${k}</b><small>/ ${x.n}</small></button>
    </div></article>`;
};
function fillAdhkar() {
  const box = $('#dlist');
  if (!box) return;
  getAdhkar(+box.dataset.chap).then((list) => {
    if (!box.isConnected) return;
    box.innerHTML = list.map(dhikrCard).join('');
    dhikrProgress();
  }).catch(() => { if (box.isConnected) box.innerHTML = `<p class="empty">${T`Les adhkars demandent une connexion la première fois.`}</p>`; });
}
function dhikrProgress() {
  const cards = $$('#dlist .dhikr'), done = cards.filter((c) => c.classList.contains('done')).length;
  const bar = $('#dkprog'); if (bar) bar.style.width = (cards.length ? (done / cards.length) * 100 : 0) + '%';
}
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
const hadithCard = (h) => {
  hmem.set(h.c + ':' + h.n, h);
  const on = isHfav(h.c, h.n);
  return `<article class="dhikr hadith">
    <p class="hd-ref">${esc(T(HCOLS[h.c][0]))} · ${h.n}</p>
    ${h.ar ? `<p class="dk-ar hd-ar" lang="ar" dir="rtl">${esc(h.ar)}</p>` : ''}
    ${h.tr ? `<p class="dk-tr">${esc(h.tr)}</p>` : ''}
    <div class="dk-bar"><span></span><div class="hd-act">
      <button class="chip" data-act="hfav" data-c="${h.c}" data-n="${h.n}" aria-pressed="${on}" aria-label="${on ? T`Retirer des favoris` : T`Ajouter aux favoris`}">${I.heart}</button>
      ${h.ar ? `<button class="chip" data-act="hcard" data-c="${h.c}" data-n="${h.n}">${I.image}${T`Image`}</button>` : ''}
    </div></div></article>`;
};
function hadithsView(c, sec) {
  const back = `<div class="top">${backBtn()}<span></span></div>`;
  if (c === 'favoris') return `${back}<h1 class="two" style="margin-top:16px">${T`Hadiths`}<br><span>${T`Tes favoris`}</span></h1>
    <div id="hlist">${hfav.length ? [...hfav].reverse().map(hadithCard).join('') : `<p class="empty">${T`Touche le cœur sous un hadith pour le garder ici.`}</p>`}</div>`;
  if (HCOLS[c]) {
    const head = `${back}<h1 class="two" style="margin-top:16px">${esc(T(HCOLS[c][0]))}<br><span lang="ar" dir="rtl">${HCOLS[c][1]}</span></h1>`;
    if (c === 'nawawi' || sec) return `${head}<div id="hlist" data-c="${c}" data-sec="${sec || 1}"><p class="spin">${T`Chargement…`}</p></div>${hcredit}`;
    return `${head}
      <form class="hsearch" id="hform" role="search"><input id="hq" type="search" placeholder="${T`Chercher un mot dans ce recueil`}" aria-label="${T`Chercher un mot dans ce recueil`}" enterkeyhint="search"></form>
      <div id="hlist" data-c="${c}"><p class="spin">${T`Chargement…`}</p></div>${hcredit}`;
  }
  return `${back}<h1 class="two" style="margin-top:16px">${T`Hadiths`}<br><span>${T`paroles du Prophète ﷺ`}</span></h1>
    <div class="plus-grid">${Object.entries(HCOLS).map(([k, [n, ar]]) => `<a class="plus-card" href="#/hadiths/${k}" style="--tone:#4b3a2a"><span class="hd-ar-t" lang="ar" dir="rtl">${ar}</span><b>${esc(T(n))}</b></a>`).join('')}
      <a class="plus-card" href="#/hadiths/favoris" style="--tone:#5a2f2f">${I.heart}<b>${T`Tes favoris`}</b><small>${T`${hfav.length} hadith(s)`}</small></a></div>${hcredit}`;
}
const hcredit = `<p class="credits">${'Hadith API (fawazahmed0), domaine public.'}</p>`;
function fillHadiths() {
  const box = $('#hlist');
  if (!box || !box.dataset.c) return;
  const { c } = box.dataset, fail = () => { if (box.isConnected) box.innerHTML = `<p class="empty">${T`Les hadiths demandent une connexion la première fois.`}</p>`; };
  if (box.dataset.sec) return hSection(c, box.dataset.sec).then((l) => { if (box.isConnected) box.innerHTML = l.map(hadithCard).join(''); }).catch(fail);
  hBooks().then((b) => {
    if (!box.isConnected) return;
    box.innerHTML = `<div class="hbooks">${b[c].map(([k, t, f, l]) => `<a class="srow" href="#/hadiths/${c}/${k}"><span class="n">${k}</span><span class="t"><b>${esc(t)}</b><small>${T`Hadiths ${f} à ${l}`}</small></span><span></span></a>`).join('')}</div>`;
  }).catch(fail);
  $('#hform').addEventListener('submit', (e) => { e.preventDefault(); hSearch(c, $('#hq').value); });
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
    box.innerHTML = hits.length ? `<p class="hd-count">${T`${hits.length === 50 ? '50+' : hits.length} résultat(s)`}</p>` + hits.map((h) => hadithCard({ c, n: h.hadithnumber, ar: ar ? hclean(h.text) : '', tr: ar ? '' : hclean(h.text) })).join('') : `<p class="empty">${T`Aucun hadith trouvé.`}</p>`;
  } catch { if (box.isConnected) box.innerHTML = `<p class="empty">${T`Les hadiths demandent une connexion la première fois.`}</p>`; }
}
// Hadith du jour : un des 42 hadiths d'an-Nawawi, le même pour tout le monde ce jour-là.
const hadithOfDay = () => (Math.floor(Date.parse(today()) / 86400000) % 42) + 1;
function fillHadithOfDay() {
  const n = hadithOfDay();
  hSection('nawawi', 1).then((l) => {
    const h = l.find((x) => x.n === n), ar = $('#hday-ar'), tr = $('#hday-tr');
    if (!h || !ar) return;
    hmem.set('nawawi:' + n, h);
    ar.textContent = h.ar; tr.textContent = h.tr;
  }).catch(() => { const ar = $('#hday-ar'); if (ar) ar.textContent = T('Disponible avec une connexion.'); });
}
function plusView() {
  return `
    <h1 class="two" style="margin-top:24px">${T`Plus`}<br><span>${T`pour le cœur et l'esprit`}</span></h1>
    <div class="plus-grid">
      <a class="plus-card" href="#/adhkar/matin-soir" style="--tone:#6b4a2d">${I.sun}<b>${T`Adhkars`}</b><small>${T`Matin, soir et après la prière, avec compteur et audio`}</small></a>
      <a class="plus-card" href="#/hadiths" style="--tone:#4b3a2a">${I.book}<b>${T`Hadiths`}</b><small>${T`Les 40 d'an-Nawawi, Bukhari et Muslim, avec recherche`}</small></a>
    </div>`;
}
function searchView() {
  return `
    <div class="top">${backBtn()}<span></span></div>
    <h1 class="two" style="margin-top:16px">${T`Rechercher`}<br><span>${T`une sourate ou une voix`}</span></h1>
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
    $('#rmeta').textContent = T`Sourate ${n} · page ${v[0].page} · juz' ${v[0].juz}`;
    const head = `<h1 class="two" style="margin-top:26px;font-size:30px">${NAMES_LATIN[n - 1]}<br><span lang="ar" dir="rtl" class="ar">سورة ${NAMES_AR[n - 1]}</span></h1>
      ${hasBism(n) ? `<p class="bism-line ar" lang="ar" dir="rtl">${BISM}</p>` : ''}
      ${prefs.tajwid ? `<p class="tj-legend">${TJ_LEGEND.map(([c, l]) => `<span><i class="tj-${c}">●</i>${T(l)}</span>`).join('')}</p>` : ''}`;
    if (prefs.flow) {
      box.innerHTML = `${head}<p class="flow" lang="ar" dir="rtl" style="${style}">${v.map((a, i) => `<button class="fv ${i === cur ? 'on' : ''}" data-i="${i}" data-act="verse" data-s="${n}" aria-label="${T`Verset ${i + 1}`}">${arHtml(a)}<span class="fn" aria-hidden="true">${i + 1}</span></button>`).join(' ')}</p>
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

// Crédits photo : en anglais, on traduit les quelques mots français.
const credit = (src) => (prefs.ui === 'en' ? src.replace(/« /g, '“').replace(/ »/g, '”').replace('domaine public', 'public domain').replace('auteur inconnu', 'unknown author').replace('usage libre', 'free use').replace('(Inde)', '(India)') : src);
function profileView() {
  const sw = (k, label, hint) => `<div class="swrow"><span><b>${label}</b><small>${hint}</small></span><button class="switch" role="switch" aria-checked="${!!prefs[k]}" aria-label="${label}" data-act="flip" data-k="${k}"></button></div>`;
  const week = Object.entries(stats.days).filter(([d]) => (Date.now() - new Date(d)) / 86400000 < 7).reduce((a, [, s]) => a + s, 0);
  let streak = 0;
  for (let d = new Date(); stats.days[d.toISOString().slice(0, 10)] > 30; d.setDate(d.getDate() - 1)) streak++;
  const mk = [...marks].map((k) => k.split(':').map(Number)).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  return `
    <div class="top">${backBtn()}<button class="icon-btn" data-act="share-app" aria-label="${T`Partager l'app`}">${I.share}</button></div>
    <h1 class="two" style="margin-top:16px">${T`Profil`}<br><span>${T`et préférences`}</span></h1>
    <div class="idcard"><span class="av" aria-hidden="true">${I.logo.replace('currentColor', '#fff4e8')}</span>
      <span><b style="font-size:18px">${T`Sans compte`}</b><br><small class="muted">${T`Tes préférences restent sur ton appareil. Aucune donnée n'est collectée.`}</small></span></div>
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
    <p class="lbl">${T`Taille du texte`}</p>
    <div class="seg sizes" role="radiogroup" aria-label="${T`Taille du texte`}">${SIZES.map((v, k) => `<button role="radio" aria-checked="${prefs.size === v}" data-act="set" data-k="size" data-v="${v}" aria-label="${T`Taille ${k + 1}`}" style="font-size:${12 + k * 2.5}px">A</button>`).join('')}</div>
    ${sw('wbw', T`Aide à la lecture`, T`Le mot récité est surligné ; touche un mot pour son sens, sa racine et son tajwid`)}
    ${sw('tajwid', T`Tajwid en couleur`, T`Les règles de récitation colorées, avec la légende`)}
    ${sw('ph', T`Phonétique`, T`La prononciation en lettres latines sous l’arabe`)}
    ${sw('tr', T`Traduction`, T`Le sens du verset sous le texte`)}
    ${sw('follow', T`Suivre la récitation`, T`Le verset récité est mis en avant dans Lire`)}
    <p class="lbl">${T`Langue de la traduction`}</p>
    <select class="field pselect" id="tl" aria-label="${T`Langue de la traduction`}">${LANGS.map(([id, l]) => `<option value="${id}" ${lang()[0] === id ? 'selected' : ''}>${l}</option>`).join('')}</select>
    <h2 class="sec">${T`Horaires de prière`}</h2>
    ${prayer ? `<div class="swrow"><span><b>${T`Activés`}</b><small>${T`Ta position arrondie reste sur l'appareil.`}</small></span><button class="btn-line" data-act="prayer-off">${T`Désactiver`}</button></div>
    <p class="lbl">${T`Méthode de calcul · choisis celle de ta mosquée`}</p>
    <select class="field pselect" id="pm" aria-label="${T`Méthode de calcul`}">${METHODS.map(([v, l]) => `<option value="${v}" ${prefs.method === v ? 'selected' : ''}>${T(l)}</option>`).join('')}</select>
    <p class="lbl">${T`Heure du Asr`}</p>
    <div class="seg" role="radiogroup" aria-label="${T`Heure du Asr`}">${[[0, 'Standard'], [1, 'Hanafite']].map(([v, l]) => `<button role="radio" aria-checked="${prefs.asr === v}" data-act="set" data-k="asr" data-v="${v}">${T(l)}</button>`).join('')}</div>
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
    <h2 class="sec">${T`Partager Nūn`}</h2>
    <button class="btn-grad" data-act="share-app">${I.share}${T`Envoyer l'app à un proche`}</button>
    <h2 class="sec">${T`À propos`}</h2>
    <p class="credits">${T`Nūn est gratuit, sans publicité et sans compte.`}<br>${T`Texte : Tanzil (écriture uthmani et tajwid), traductions et phonétique via alquran.cloud. Audio : everyayah.com, mp3quran.net, Internet Archive et naatify.com (Be Heaven).`}</p>
    <details class="credits"><summary>${T`Crédits des photos`}</summary>${T`(Wikimedia Commons, fond retiré) :`}<br>${CREDITS.filter(([who]) => RECITERS.some((r) => r.photo && r.short === who)).map(([who, src]) => `${esc(who)} : ${esc(credit(src))}`).join('<br>')}</details>`;
}

// ---------- Cadres communs ----------
const NAV = [['', 'Accueil', I.home], ['recitateurs', 'Récitateurs', I.mic], ['recherche', 'Rechercher', I.search], ['lire', 'Lire', I.book], ['plus', 'Plus', I.grid], ['profil', 'Profil', I.user]];
function renderSide(route) {
  $('#side').innerHTML = `<span class="logo">${I.logo}NŪN</span>
    <nav>${NAV.map(([p, l, ic]) => `<a href="#/${p}" ${route === p ? 'aria-current="page"' : ''}>${ic}${T(l)}</a>`).join('')}</nav>
    <h3>${T`Tes voix`}</h3>
    ${prefs.followed.filter((id) => RBY[id]).map((id) => { const r = RBY[id]; return `<a class="fv" href="#/recitateur/${r.id}"><i style="--tone:${r.tone}">${r.photo ? `<img src="${r.photo}" alt="">` : ''}</i><span>${esc(r.short)}<small>${r.country ? T(r.country) : ''}</small></span></a>`; }).join('')}`;
}

function renderDock(route) {
  const cur = st.r ? st : last;
  // Les commandes de lecture prennent la couleur du récitateur écouté.
  if (cur) document.documentElement.style.setProperty('--rt', RBY[cur.r].tone);
  document.documentElement.toggleAttribute('data-rt', !!cur);
  const playing = st.r && !A().paused;
  $('#dock').innerHTML = `
    <div class="mini" ${cur ? '' : 'hidden'}>
      ${cur ? `<button class="open" data-act="open" aria-label="${T`Ouvrir le lecteur`}"></button>
      ${surahArt(cur.s)}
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
  const ar = pre ? esc(BISM) : v ? (prefs.wbw ? wordsHtml(v, cur.s, cur.i) : arHtml(v)) : '…';
  const fr = pre ? lang()[2] : v ? v.fr : '';
  const ph = pre ? BISM_PH : v ? v.ph : '';
  const paused = !st.r || A().paused;
  el.classList.toggle('paused', paused);
  el.classList.toggle('zen', !!st.zen || !!prefs.tv);
  el.style.setProperty('--tone', surahTone(cur.s));
  // Longueur du verset affiché : en plein écran, la taille du texte s'y adapte pour qu'il tienne toujours à l'écran.
  const len = (pre ? BISM : v ? v.ar : '').length;
  el.dataset.len = len < 70 ? 's' : len < 170 ? 'm' : len < 330 ? 'l' : 'xl';
  el.innerHTML = `
    <div class="p-art ${rev(cur.s)}" style="--tone:${surahTone(cur.s)}"><span class="glow"></span>
      <div class="names"><small lang="ar" dir="rtl">${isMedinan(cur.s) ? 'سورة مدنية' : 'سورة مكية'}</small><span lang="ar" dir="rtl">${NAMES_AR[cur.s - 1]}</span><em>${isMedinan(cur.s) ? T`Médinoise` : T`Mecquoise`}</em></div><span class="fade"></span></div>
    <div class="p-bar"><button class="glass-btn" data-act="close" aria-label="${T`Fermer le lecteur`}">${I.down}</button>
      <span style="display:flex;gap:8px"><button class="glass-btn" data-act="fav" aria-pressed="${favs.has(cur.r + ':' + cur.s)}" aria-label="${favs.has(cur.r + ':' + cur.s) ? T`Retirer des favoris` : T`Ajouter aux favoris`}">${favs.has(cur.r + ':' + cur.s) ? I.heartOn : I.heart}</button><button class="glass-btn" data-act="flip" data-k="tr" aria-pressed="${prefs.tr}" aria-label="${T`Traduction`}">${I.bubble}</button><a class="glass-btn" href="#/lire/${cur.s}/${cur.i + 1}" data-act="close-go" aria-label="${T`Lire le texte`}">${I.book}</a><button class="glass-btn" data-act="share-surah" aria-label="${T`Partager la sourate`}">${I.share}</button><button class="glass-btn" data-act="fullscreen" aria-label="${T`Plein écran`}">${I.full}</button><button class="glass-btn" data-act="theme-cycle" aria-label="${T`Changer de thème`}">${I.moon}</button></span></div>
    <div class="p-body">
      <div class="p-title"><h1>${NAMES_LATIN[cur.s - 1]}<br><a href="#/recitateur/${r.id}" data-act="close-go" class="p-reciter">${esc(r.name)}</a></h1></div>
      <button class="p-verse" data-act="verse" data-s="${cur.s}" data-i="${cur.i}" aria-label="${T`Actions pour ce verset`}" ${pre ? 'disabled' : ''}>${noSync ? `<span class="fr">${T`Lecture en continu · le verset en cours n’est pas suivi pour ce récitateur.`}</span>` : `<span class="arv" lang="ar" dir="rtl">${ar}</span>${prefs.ph && ph ? `<span class="ph">${esc(ph)}</span>` : ''}${prefs.tr && fr ? `<span class="fr">${esc(fr)}</span>` : ''}`}</button>
      <div>
        <div class="scrub"><span class="js-time">${noSync ? '0:00' : pre ? 'Basmala' : T`Verset ${cur.i + 1}`}</span>
          <span class="track" data-act="seek" role="slider" tabindex="0" aria-label="${T`Position dans la sourate`}" aria-valuemin="1" aria-valuemax="${n}" aria-valuenow="${cur.i + 1}"><span class="fill js-fill"></span><span class="knob js-knob"></span></span>
          <span class="js-dur">${noSync ? '' : n}</span></div>
      </div>
      <div class="transport">
        <button class="tside" data-act="rate" aria-label="${T`Vitesse de lecture ${prefs.rate} fois`}">${prefs.ui === 'en' ? prefs.rate : String(prefs.rate).replace('.', ',')}×</button>
        <button data-act="prev" aria-label="${T`Sourate précédente`}">${I.prev}</button>
        <button class="main" data-act="toggle" aria-label="${paused ? T`Lancer la lecture` : T`Pause`}">${paused ? I.play : I.pause}</button>
        <button data-act="next" aria-label="${T`Sourate suivante`}">${I.next}</button>
        ${noSync ? '<span></span>' : `<button class="tside" data-act="rep" aria-pressed="${st.rep > 1}" aria-label="${T`Répéter chaque verset (${st.rep} fois)`}">${I.repeat}${st.rep > 1 ? `<span class="badge">${st.rep}</span>` : ''}</button>`}
      </div>
    </div>`;
  progress();
  startKaraoke();
}

function renderSheet() {
  const opt = (k, v, inner, label) => `<button class="opt" role="radio" aria-checked="${prefs[k] === v}" data-act="set" data-k="${k}" data-v="${v}" aria-label="${label}">${inner}</button>`;
  const sw = (k, label, hint, disabled) => `<div class="swrow"><span><b>${label}</b><small>${hint}</small></span><button class="switch" role="switch" aria-checked="${!disabled && !!prefs[k]}" aria-disabled="${!!disabled}" aria-label="${label}" ${disabled ? '' : `data-act="flip" data-k="${k}"`}></button></div>`;
  pushOv('sheet');
  $('#layer').innerHTML = `<div class="scrim" data-act="close-sheet"></div>
    <section class="sheet hide-sb" role="dialog" aria-modal="true" aria-label="${T`Réglages de lecture`}">
      <span class="grab" aria-hidden="true"></span>
      <div class="top"><h2>${T`Lecture`}</h2><button class="btn-grad" data-act="close-sheet">${T`Terminé`}</button></div>
      <p class="lbl">${T`Taille du texte`}</p><div class="opts" role="radiogroup" aria-label="${T`Taille du texte`}">${SIZES.map((v, k) => opt('size', v, `<span class="ar" style="font-size:${14 + k * 5}px">ع</span>`, T`Taille ${k + 1}`)).join('')}</div>
      <p class="lbl">${T`Écriture arabe`}</p><div class="opts" role="radiogroup" aria-label="${T`Écriture arabe`}">${FONTS.map(([f, l], k) => opt('font', k, `<span class="ar" style="font-family:${f}">بِسْمِ</span>${l}`, l)).join('')}</div>
      <p class="lbl">${T`Interligne`}</p><div class="seg" style="margin:0" role="radiogroup" aria-label="${T`Interligne`}">${SPACING.map(([l], k) => `<button role="radio" aria-checked="${prefs.spacing === k}" data-act="set" data-k="spacing" data-v="${k}">${T(l)}</button>`).join('')}</div>
      <div style="margin-top:10px">
        ${sw('wbw', T`Aide à la lecture`, T`Le mot récité est surligné ; touche un mot pour son sens, sa racine et son tajwid`)}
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
function render() {
  applyTheme();
  document.documentElement.lang = prefs.ui;
  document.title = T`Nūn — Récitations du Coran`;
  $('#player').setAttribute('aria-label', T`Lecteur`);
  const [p, a, b] = location.hash.replace(/^#\/?/, '').split('/');
  route = ['recitateur', 'recitateurs', 'lire', 'recherche', 'profil', 'adhkar', 'plus', 'hadiths'].includes(p) ? p : '';
  $('#view').innerHTML = route === 'hadiths' ? hadithsView(a, b) : route === 'adhkar' ? adhkarView(a) : route === 'plus' ? plusView() : route === 'recitateurs' ? recitersView() : route === 'recitateur' ? reciterView(a) : route === 'lire' ? readView(a, b) : route === 'recherche' ? searchView() : route === 'profil' ? profileView() : homeView();
  const navRoute = route === 'recitateur' ? '' : route === 'adhkar' || route === 'hadiths' ? 'plus' : route;
  $('#view').classList.toggle('tinted', route === 'recitateur');
  $('#view').classList.toggle('pview', route === 'profil'); // Profil : réglages en listes groupées
  $('#view').style.setProperty('--t', (RBY[a] || RECITERS[0]).tone);
  renderSide(navRoute);
  renderDock(navRoute);
  renderPlayer();
  if (route === 'lire') fillRead();
  if (route === 'adhkar') fillAdhkar();
  if (route === 'hadiths') fillHadiths();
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
  renderDock(route === 'recitateur' ? '' : route);
  renderPlayer();
  $$('.srow.on').forEach((b) => b.classList.remove('on'));
  if (st.r) $(`.srow[data-r="${st.r}"][data-s="${st.s}"]`)?.classList.add('on');
  const box = $('#rbody');
  if (box && st.r && +box.dataset.s === st.s && prefs.follow) {
    let target = null;
    $$('.vlist li, .fv', box).forEach((el) => { const on = +el.dataset.i === st.i && !st.pre; el.classList.toggle('on', on); if (on) target = el; });
    $('.vlist', box)?.classList.add('follow');
    if (target && !A().paused && sync.lastScrolled !== `${st.s}:${st.i}`) { sync.lastScrolled = `${st.s}:${st.i}`; target.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
  }
}

function progress() {
  const cur = st.r ? st : last;
  if (!cur) return;
  const n = VERSES[cur.s - 1];
  const p = A();
  const part = st.r && p.duration ? p.currentTime / p.duration : 0;
  // En continu, la barre suit le temps réel de l'enregistrement.
  const pct = st.r && st.cont ? part * 100 : Math.min(100, ((cur.i + (st.pre ? 0 : part)) / n) * 100);
  if (st.r && st.cont && !st.tm) {
    const mmss = (x) => `${Math.floor(x / 60)}:${String(Math.floor(x % 60)).padStart(2, '0')}`;
    $$('.js-time').forEach((el) => { el.textContent = mmss(p.currentTime || 0); });
    $$('.js-dur').forEach((el) => { el.textContent = p.duration ? mmss(p.duration) : ''; });
  }
  $$('.js-fill').forEach((el) => { el.style.width = pct + '%'; });
  $$('.js-knob').forEach((el) => { el.style.left = pct + '%'; });
}

function setupCarousel() {
  const car = $('#car');
  if (!car) return;
  car.addEventListener('scroll', () => {
    const k = Math.max(0, Math.min(RECITERS.length - 1, Math.round(car.scrollLeft / 244)));
    $$('.rcard', car).forEach((c, j) => c.classList.toggle('on', j === k));
    $$('.dots i').forEach((d, j) => d.classList.toggle('on', j === k));
  }, { passive: true });
}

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
      if (history.state?.ov) { history.replaceState(null, '', to); render(); window.scrollTo(0, 0); } else location.hash = to;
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
      if (st.cont) { if (A().duration) A().currentTime = ((e.clientX - rect.left) / rect.width) * A().duration; break; }
      goAyah(Math.floor(((e.clientX - rect.left) / rect.width) * VERSES[st.s - 1]));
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
      const v = d.v === 'true' ? true : d.v === 'false' ? false : /^\d+$/.test(d.v) ? +d.v : d.v;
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
    case 'dhikr': {
      const n = +d.n, k = addDhikr(+d.id, n), card = el.closest('.dhikr');
      el.querySelector('b').textContent = k;
      if (k >= n && !card.classList.contains('done')) { card.classList.add('done'); el.insertAdjacentHTML('afterbegin', I.check); if (navigator.vibrate) navigator.vibrate([20, 40, 20]); dhikrProgress(); }
      else if (navigator.vibrate) navigator.vibrate(8);
      break;
    }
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
    case 'dhikr-reset': dhikrDay = { d: today(), c: {} }; ls.set('nun.dhikr', dhikrDay); fillAdhkar(); break;
    case 'sheet': renderSheet(); break;
    case 'close-sheet': closeSheet(); break;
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
  if (e.key === ' ' && !e.target.matches('input, button, a, [role="slider"]') && st.r) { e.preventDefault(); toggle(); }
});

window.addEventListener('hashchange', () => { closeSheet(true); render(); if (!/^#\/lire\/\d+\/\d+/.test(location.hash)) window.scrollTo(0, 0); });
window.addEventListener('pagehide', () => ls.set('nun.stats', stats));
setInterval(() => {
  if (prefs.theme === 'auto') applyTheme();
  if (prayerStale()) return refreshPrayer(); // minuit passé : horaires du nouveau jour
  const np = nextPrayer(), el = $('#pleft');
  if (np && el) { if (el.dataset.k !== np.k) render(); else el.textContent = T`dans ${leftLabel(np.left)}`; }
}, 60000);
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
  clearTimeout(calmTimer);
  const was = p.classList.contains('calm');
  p.classList.remove('calm');
  if (st.open && st.r && !A().paused && p.classList.contains('zen')) calmTimer = setTimeout(() => { if (st.open && !A().paused && !$('#layer .sheet')) p.classList.add('calm'); }, 4000);
  return was;
}
['pointermove', 'pointerdown', 'keydown', 'wheel'].forEach((ev) => document.addEventListener(ev, () => { if (st.open) wake(); }, { passive: true, capture: true }));
$('#player').addEventListener('click', (e) => { if (e.target.closest('#player') && $('#player').dataset.waking) { e.preventDefault(); e.stopPropagation(); } }, true);
// Sur window : passe avant le réveil (document) pour savoir si les commandes étaient cachées au moment du toucher.
window.addEventListener('pointerdown', () => { $('#player').dataset.waking = st.open && $('#player').classList.contains('calm') ? '1' : ''; }, true);
players.forEach((p) => { p.addEventListener('play', () => { if (st.open) wake(); }); p.addEventListener('pause', () => { clearTimeout(calmTimer); $('#player').classList.remove('calm'); }); });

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
  if (best) { best.focus(); best.scrollIntoView({ block: 'center', inline: 'nearest' }); }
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
  if (k.startsWith('Arrow') && !typing) {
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
  const t = e.touches[0], zone = e.target.closest('#player, .mini, .sheet');
  swipe = zone && e.touches.length === 1 && !e.target.closest('.track, input, select') ? { zone, x: t.clientX, y: t.clientY, at: Date.now(), top: e.target.closest('.p-art, .p-bar, .grab') ? 0 : zone.scrollTop } : null;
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
