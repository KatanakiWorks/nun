// Sauvegarde des données de l'appareil. Un fichier choisi par l'utilisateur n'est jamais cru sur parole :
// chaque donnée est relue, et tout ce qui n'a pas la bonne forme est laissé de côté.
// Absents exprès : la position (nun.prayer), les téléchargements (nun.dl) et le chapelet du jour (nun.dhikr).
const int = (x, a, b) => Number.isInteger(x) && x >= a && x <= b;
const word = (x) => typeof x === 'string' && /^[\w.-]{0,40}$/.test(x);
const list = (x, ok) => (Array.isArray(x) ? x.filter(ok) : []);
const obj = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
const temps = (x, ok) => Object.fromEntries(Object.entries(obj(x)).filter(([k, v]) => ok(k) && Number.isFinite(v) && v >= 0));

// k : { verses, reciters (Set), books (Set), lessons (Set), defaults }
const RULES = {
  'nun.prefs': (x, k) => Object.fromEntries(Object.entries(obj(x)).filter(([n, v]) => {
    if (!Object.prototype.hasOwnProperty.call(k.defaults, n)) return false;
    if (n === 'followed') return Array.isArray(v) && v.every((r) => k.reciters.has(r));
    if (n === 'tune') return Object.entries(obj(v)).every(([p, m]) => word(p) && int(m, -120, 120)) && obj(v) === v;
    if (n === 'flow') return typeof v === 'boolean' || v === 'livre';
    if (n === 'method') return word(v) || int(v, 0, 99);
    return typeof v === typeof k.defaults[n] && (typeof v !== 'string' || word(v)) && (typeof v !== 'number' || Number.isFinite(v));
  })),
  'nun.favs': (x, k) => list(x, (f) => { const [r, s, z] = String(f).split(':'); return typeof f === 'string' && z === undefined && k.reciters.has(r) && int(+s, 1, 114); }),
  'nun.marks': (x, k) => list(x, (m) => typeof m === 'string' && /^\d+:\d+$/.test(m) && (([s, i]) => int(s, 1, 114) && int(i, 0, k.verses[s - 1] - 1))(m.split(':').map(Number))),
  'nun.khatm': (x) => list(x, (s) => int(s, 1, 114)),
  'nun.juz': (x) => ({ y: int(obj(x).y, 1, 3000) ? x.y : 0, l: list(obj(x).l, (j) => int(j, 1, 30)) }),
  'nun.lecons': (x, k) => list(x, (l) => k.lessons.has(l)),
  'nun.hfav': (x, k) => list(x, (h) => h && k.books.has(h.c) && int(h.n, 1, 9999) && typeof h.ar === 'string' && typeof h.tr === 'string').map(({ c, n, ar, tr }) => ({ c, n, ar, tr })),
  'nun.nom': (x) => (int(x, 0, 98) ? x : 0),
  'nun.hlast': (x, k) => (k.books.has(obj(x).c) && int(x.n, 1, 9999) && /^\d{0,3}$/.test(String(x.sec)) ? { c: x.c, sec: x.sec, n: x.n } : null),
  'nun.last': (x, k) => (k.reciters.has(obj(x).r) && int(x.s, 1, 114) && int(x.i, 0, k.verses[x.s - 1] - 1) ? { r: x.r, s: x.s, i: x.i } : null),
  'nun.recent': (x, k) => list(x, (e) => e && k.reciters.has(e.r) && int(e.s, 1, 114)).slice(0, 12).map(({ r, s }) => ({ r, s })),
  'nun.stats': (x, k) => ({ days: Object.fromEntries(Object.entries(obj(obj(x).days)).filter(([d, v]) => /^\d{4}-\d\d-\d\d$/.test(d) && Number.isFinite(v) && v >= 0)), verses: int(obj(x).verses, 0, 1e9) ? x.verses : 0,
    r: temps(obj(x).r, (r) => k.reciters.has(r)), s: temps(obj(x).s, (s) => int(+s, 1, 114)) }),
};
export const KEEP = Object.keys(RULES);

// Rend { date, data } prêt à enregistrer, ou null si ce n'est pas une sauvegarde de Nūn.
export function readBackup(text, known) {
  let j;
  try { j = JSON.parse(text); } catch { return null; }
  if (obj(j).app !== 'nun' || !j.data || obj(j.data) !== j.data) return null;
  const date = new Date(j.date);
  return { date: isNaN(date) ? null : date, data: Object.fromEntries(KEEP.filter((k) => j.data[k] != null).map((k) => [k, RULES[k](j.data[k], known)])) };
}
