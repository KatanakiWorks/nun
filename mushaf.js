// Le Mushaf de Médine, page par page : 604 pages de 15 lignes, une police par page, un signe par mot.
// Texte et polices viennent de Quran Foundation au moment de lire : leurs conditions interdisent de les mettre dans ce dépôt, et sw.js ne les garde qu'une semaine.
import { NAMES_AR } from './data.js';

export const PAGES = 604;
const chiffres = (n) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]);
const pages = new Map(), polices = new Map();

// Range les mots par ligne. Une ligne vide est un titre de sourate ou une basmala ; en bas de page, c'est le titre de la sourate suivante.
export function lignes(verses) {
  const L = [], v = {};
  for (const a of verses) {
    const [s, n] = a.verse_key.split(':').map(Number), k = `${s}:${n - 1}`;
    v[k] = 1;
    if (n === 1) {
      let l = a.words[0].line_number - 1;
      if (s !== 1 && s !== 9 && l > 0) L[l--] = 'bism';
      if (l > 0) L[l] = s;
    }
    for (const w of a.words) (L[w.line_number] = L[w.line_number] || []).push({ g: w.code_v1, k, fin: w.char_type_name === 'end', n: (w.text_uthmani || '').replace(/[^ء-يٱ-ۓ]/g, '').length || 1, t: w.text_uthmani || '' });
  }
  const der = +verses[verses.length - 1].verse_key.split(':')[0];
  if (L.length === 15 && der < 114) L[15] = der + 1;
  return { L, v };
}
export function page(p) {
  if (!pages.has(p)) {
    const q = fetch(`https://api.quran.com/api/v4/verses/by_page/${p}?words=true&word_fields=code_v1,text_uthmani&per_page=50`)
      .then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then((j) => ({ p, juz: j.verses[0].juz_number, ...lignes(j.verses) }));
    pages.set(p, q); q.catch(() => pages.delete(p));
  }
  return pages.get(p);
}
export function police(p) {
  if (!polices.has(p)) {
    const f = new FontFace('mus' + p, `url(https://verses.quran.foundation/fonts/quran/hafs/v1/woff2/p${p}.woff2)`), q = f.load().then(() => { document.fonts.add(f); });
    q.f = f; polices.set(p, q); q.catch(() => polices.delete(p));
    // Une police par page : on ne garde que les dernières, sinon la mémoire du téléphone se remplit. La 1 sert à la basmala.
    for (const [k, x] of polices) { if (polices.size <= 14) break; if (k !== 1 && Math.abs(k - p) > 5) { document.fonts.delete(x.f); polices.delete(k); } }
  }
  return polices.get(p);
}

const cartouche = (w, h) => `<svg class="mcar" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><path d="M2 ${h / 2}Q12 ${h / 2} 18 ${h * .27}Q22 2 36 2H${w - 36}Q${w - 22} 2 ${w - 18} ${h * .27}Q${w - 12} ${h / 2} ${w - 2} ${h / 2}Q${w - 12} ${h / 2} ${w - 18} ${h * .73}Q${w - 22} ${h - 2} ${w - 36} ${h - 2}H36Q22 ${h - 2} 18 ${h * .73}Q12 ${h / 2} 2 ${h / 2}Z"/></svg>`;
const sourate = (s) => 'سورة ' + NAMES_AR[s - 1];
// nom(s, i, texte) : ce que dit le lecteur d'écran pour un verset (dans la langue de l'app).
// grand : le texte ne suit plus les lignes du livre, il passe à la ligne et la page défile.
export async function dessine(p, nom, grand) {
  const [d, une] = await Promise.all([page(p), page(1), police(p), police(1)]), vus = new Set(), dit = {};
  d.L.forEach((l) => Array.isArray(l) && l.forEach((w) => { if (!w.fin) dit[w.k] = (dit[w.k] ? dit[w.k] + ' ' : '') + w.t; }));
  const bism = une.L[2].filter((w) => !w.fin).map((w) => w.g).join(''), s0 = +Object.keys(d.v)[0].split(':')[0];
  const n = Math.max(d.L.length - 1, p < 3 ? 8 : 15);
  let h = '', gr = null;
  const mots = (l) => l.map((w, i) => (grand && i ? (w.fin ? '\u00a0' : ' ') : '') + (w.fin ? `<i class="me">${w.g}</i>` : `<i class="mw" data-n="${w.n}">${w.g}</i>`)).join('');
  const verset = (k, l, neuf) => { const [s, v] = k.split(':'); return `<span class="mr" role="button" data-act="verse" data-v="${k}" data-s="${s}" data-i="${v}" ${neuf ? `tabindex="0" lang="ar" aria-label="${nom(+s, +v, dit[k])}"` : 'aria-hidden="true"'}>${mots(l)}</span>`; };
  const pose = () => { if (gr) h += `<p class="mg" style="font-family:mus${p}">${[...gr].map(([k, l]) => verset(k, l, true)).join(' ')}</p>`; gr = null; };
  for (let i = 1; i <= n; i++) {
    const l = d.L[i];
    if (grand && Array.isArray(l)) { gr = gr || new Map(); for (const w of l) gr.set(w.k, [...(gr.get(w.k) || []), w]); continue; }
    pose();
    if (l === 'bism') h += `<div class="ml"><span class="mbi" style="font-family:mus1" aria-hidden="true">${bism}</span></div>`;
    else if (typeof l === 'number') h += `<div class="ml"><h2 class="msu" lang="ar">${cartouche(214, 40)}<span>${sourate(l)}</span></h2></div>`;
    else if (l) {
      const runs = [];
      for (const w of l) { if (!runs.length || runs[runs.length - 1][0].k !== w.k) runs.push([]); runs[runs.length - 1].push(w); }
      h += `<div class="ml"><span class="mt" style="font-family:mus${p}">${runs.map((r) => {
        const k = r[0].k, neuf = !vus.has(k); vus.add(k);
        return verset(k, r, neuf);
      }).join('')}</span></div>`;
    } else h += '<div class="ml"></div>';
  }
  pose();
  return { d, html: `<div class="mb"><span class="mca">${cartouche(214, 40)}<b lang="ar">${p % 2 ? 'الجزء ' + chiffres(d.juz) : sourate(s0)}</b></span></div><div class="mx" style="--n:${n}">${h}</div><div class="mb bas"><span class="mca">${cartouche(96, 32)}<b>${chiffres(p)}</b></span></div>` };
}
// Donne au texte la plus grande taille qui tient, et finit chaque ligne pleine au bord, comme dans le livre.
// t : agrandissement (1 : la page entière). Le texte ne rétrécit jamais sous une taille lisible : la page défile plutôt.
export function ajuste(pg, t0 = 1) {
  const x = pg.querySelector('.mx'); if (!x || !x.clientHeight) return;
  const cs = getComputedStyle(x), W = x.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), n = +x.style.getPropertyValue('--n'), t = [...x.querySelectorAll('.mt')];
  if (x.querySelector('.mg')) { const f = Math.min(W / 14.2, 30) * t0; x.style.fontSize = f + 'px'; x.style.setProperty('--lh', f * 1.9 + 'px'); return; }
  const libre = pg.classList.contains('libre'), H = (x.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom)) / n;
  if (!t[0]._em) { x.style.fontSize = '100px'; t.forEach((e) => { e.style.letterSpacing = ''; e._em = e.offsetWidth / 100; e._c = e.textContent.length; }); }
  const em = Math.max(...t.map((e) => e._em)), f = Math.min(W / em, Math.max(libre ? 1e3 : H / (n < 15 ? 1.7 : 1.62), 26)), h = libre ? f * 1.95 : Math.max(H, f * 1.6);
  x.style.fontSize = f + 'px'; x.style.setProperty('--lh', h + 'px');
  t.forEach((e) => { e.style.letterSpacing = n === 15 && e._em > em * .86 ? ((em - e._em) * f) / e._c + 'px' : ''; });
}
