// Phonétique précise : lettres latines avec signes (ā ḥ ṣ ʿ), liée comme à la récitation, tirée du texte arabe voyellé (Tanzil uthmani).
// « rabbi ٱlʿālamīna » s'écrit rabbil-ʿālamīn : liaisons, assimilations (mir rabbihim) et arrêt en fin de verset.
const L = { ء: "'", أ: "'", إ: "'", ؤ: "'", ئ: "'", ب: 'b', ة: 't', ت: 't', ث: 'th', ج: 'j', ح: 'ḥ', خ: 'kh', د: 'd', ذ: 'dh', ر: 'r', ز: 'z', س: 's', ش: 'sh', ص: 'ṣ', ض: 'ḍ', ط: 'ṭ', ظ: 'ẓ', ع: 'ʿ', غ: 'gh', ف: 'f', ق: 'q', ك: 'k', ل: 'l', م: 'm', ن: 'n', ه: 'h', و: 'w', ي: 'y', ى: 'y' };
const V = { '\u064e': 'a', '\u064f': 'u', '\u0650': 'i', '\u064b': 'a', '\u064c': 'u', '\u064d': 'i', '\u06ea': 'ē' };
const LONG = { a: 'ā', i: 'ī', u: 'ū' }, COURT = { ā: 'a', ī: 'i', ū: 'u' };
const SUKUN = '\u0652', CHADDA = '\u0651', DAGUE = '\u0670', MUET = '\u06df', HAMZA = '\u0654';
// Lettres isolées au début de certaines sourates : on dit leur nom.
const NOMS = { ا: 'alif', ل: 'lām', م: 'mīm', ص: 'ṣād', ر: 'rā', ك: 'kāf', ه: 'hā', ي: 'yā', ى: 'yā', ع: 'ʿain', ط: 'ṭā', س: 'sīn', ح: 'ḥā', ق: 'qāf', ن: 'nūn' };
const ISOLEES = /^(الم|المص|الر|المر|كه[يى]عص|طه|طسم|طس|[يى]س|ص|حم|عسق|ق|ن)$/;
// Mots dont le « wa » initial fait partie du mot ; partout ailleurs il veut dire « et » et s'écrit à part.
const WA = /^wa(qūd|qaʿa(?!d)|qaba?$|qār(?!ū)|qr|rā'|raq|rith|rad(?!d)|rath|rda|liyy|lad(?!ai|ār|h|-)|lla|lāyat|līd|līja|jh|ja[dt]|jīh|jjah|jil|jab|dd|dūd|ṣiyy|ṣṣ|ṣīl|ṣf|siʿ|saṭ|saqa?$|haba|habn|han|hn|hhāj|ʿd|ʿad(?![dhlsw]|uww)|ʿatt|ʿīd|kīl|kkal|bāl|bīl|ḥd|ḥy|ḥīd|zīr|zn|zan|zara?$|fd|ffā|ṭar|ṭ'|ḍaʿ|il|thāq)|^wā/;
const LETTRES = /([ء-غـ-يٱ\u06e5\u06e6\u06e8])([^ء-غـ-يٱ\u06e5\u06e6\u06e8]*)/g;

// Un mot arabe → ses lettres. c : consonne, v : voyelle, n : tanwin, d : doublée, w : alif de liaison, nue : sans aucun signe.
function lettres(mot) {
  const out = [];
  for (const [, b, m] of mot.matchAll(LETTRES)) {
    const a = (x) => m.includes(x), p = out[out.length - 1], carre = a('\u06e0');
    let v = ''; for (const x of m) v = V[x] || v;
    if (b === 'ٱ') out.push({ w: 1 });
    else if (a(MUET)) continue;
    else if (b === 'ا' && carre) p.arret = 'ā'; // ana, mais anā à l'arrêt
    else if (b === '\u06e5' || b === '\u06e6') { const q = b === '\u06e5' ? 'u' : 'i'; if (v) out.push({ c: q === 'u' ? 'w' : 'y', v }); else { p.v = LONG[q]; if (p.c === 'h') p.arret = ''; } } // lahū, mais lah à l'arrêt
    else if (b === '\u06e8') out.push({ c: 'n', v });
    else if (b === 'ا' && a('\u06ec')) out.push({ c: "'", v: 'a' });
    else if ('ـاوى'.includes(b) && a(DAGUE) && !a(HAMZA) && !v) p.v = p.v === 'ē' ? 'ē' : 'ā'; // ٱلصَّلَوٰةَ, عَلَىٰ
    else if (b === 'ر' && a(HAMZA)) out.push({ c: 'r', v: 'a' }, { c: "'", v: '' }); // فَٱدَّٰرَٰٔتُمْ, écriture unique
    else if (b === 'ـ' && !a(HAMZA)) continue;
    else if (b === 'ا') { if (p && !p.n && p.v === 'a') p.v = 'ā'; }
    else {
      const nue = !v && !a(SUKUN) && !a(CHADDA) && !a(DAGUE) && !a(HAMZA);
      if (nue && p?.n && b === 'ى') continue; // هُدًى
      if (nue && p && ((b === 'ى' && p.v === 'a') || ('ىي'.includes(b) && p.v === 'i') || (b === 'و' && p.v === 'u'))) { p.v = LONG[p.v]; continue; }
      const o = a(HAMZA) ? "'" : b === 'ص' && a('\u06dc') ? 's' : L[b]; // ص surmonté d'un petit س se lit « s » (Hafs)
      out.push({ c: o, o, v: a(DAGUE) ? 'ā' : v, n: /[\u064b-\u064d]/.test(m), d: a(CHADDA), t: b === 'ة', nue });
    }
  }
  return out;
}

export function phonetique(texte) {
  const mots = [];
  for (const brut of texte.split(/\s+/)) {
    const nu = brut.replace(/[^ء-غف-يٱ]/g, '');
    if (!nu) continue; // signes d'arrêt
    if (ISOLEES.test(nu) && !/[\u064b-\u0650\u0652\u0670]/.test(brut)) mots.push({ l: [], nom: [...nu].map((x) => NOMS[x]).join(' ') });
    else mots.push({ l: lettres(brut), voc: /^(و\u064e)?ي\u064e\u0670(?!\u0653?بِس)/.test(brut) });
  }
  const tout = mots.flatMap((m) => m.l.map((x) => Object.assign(x, { m })));
  tout.forEach((x, i) => {
    const p = tout[i - 1], s = tout[i + 1];
    // « Allah » s'écrit en arabe sans noter son ā.
    if (x.c === 'l' && x.d && x.v === 'a' && p?.m === x.m && p.o === 'l' && s?.m === x.m && s.c === 'h' && s.v) x.v = 'ā';
    if (!s || s.w || x.w) return;
    // Une consonne sans signe se fond dans la suivante ; n et tanwin aussi devant y et w ; devant b, ils deviennent m.
    const n = x.n || (x.nue && x.c === 'n'), loin = s.m !== x.m;
    const f = n && s.c === 'b' ? 'm' : s.d && (x.nue || (x.n && loin)) || (n && loin && 'yw'.includes(s.c)) ? s.c : '';
    if (f) { if (x.n) x.nz = f; else { x.c = f; x.fond = s.d; } }
  });
  let r = '';
  mots.forEach(({ l, nom, voc }, i) => {
    let t = nom || '', lie = false;
    l.forEach((x, k) => {
      const p = l[k - 1], s = l[k + 1], s2 = l[k + 2];
      if (x.w) {
        const allah = s.o === 'l' && s2?.c === 'l' && s2.v === 'ā' && l[k + 3]?.c === 'h';
        x.nuit = s.o === 'l' && s.d && s2?.c === 'y' && !s2.v; // ٱلَّيْل : l'article et le mot partagent une seule lettre
        x.art = !allah && s.o === 'l' && !s.v && !s.d && !(!s.nue && s2.c === 't') && !(s2.c === 'gh' && l[k + 3]?.c === 'w' && !l[k + 3].v); // pas ٱلْتَقَى ni ٱلْغَوْا۟
        if (k) t = t.replace(/[āīū]$/, (c) => COURT[c]);
        else if (r && !mots[i - 1].nom) {
          r = r.replace(/[āīū]$/, (c) => COURT[c]); if (!/[aiuē]$/.test(r)) r += 'i';
          lie = true; if (s.o !== 'l' || !(x.art || x.nuit || allah || s.d)) r += '-';
        } else t += x.art || x.nuit || allah || (s.o === 'l' && s.d) ? 'a' : !s.d && s2?.v?.match(/[uū]/) ? 'u' : 'i';
        if (x.nuit) t += 'l-';
        return;
      }
      const fin = i === mots.length - 1 && !s, apresArticle = l[k - 2]?.art && p.o === 'l';
      let c = x.c, v = x.v;
      if (c === "'" && (!k || apresArticle)) c = ''; // hamza du début : elle s'entend sans s'écrire
      else if (!v && !x.d && p?.v === 'a' && !p.n && x.o === c) c = c === 'w' ? 'u' : c === 'y' ? 'i' : c; // yaum, ʿalaihim
      else if (x.d && k && !p.fond && !p.nuit) c += c;
      if (fin) {
        if (x.t) { c = 'h'; v = ''; }
        else if (x.n) v = x.v === 'a' ? 'ā' : '';
        else if (x.arret !== undefined) v = x.arret;
        else if (/^[aiu]$/.test(v)) { v = ''; const q = { y: 'i', w: 'u' }[c]; if (q && p?.v === q) { t = t.slice(0, -1); c = LONG[q]; } } // hiya → hī
      } else if (x.n) v += x.nz || 'n';
      t += c + v;
      // Trait après l'article : al-, et après li- + article : lil-, lin-
      const li = x.o === 'l' && !v && !x.d && p?.o === 'l' && p.v && (k === 1 || (k === 2 && /[wf]/.test(l[0].c))) && s?.o !== 'l';
      if (p?.art || li) t += '-';
      if (li) x.li = 1;
      if (p?.li && x.c === "'") t = t.replace(/-'/, '-');
    });
    if (l[0]?.c === 'w' && l[0].v === 'a' && l[1] && !l[1].w && (l[1].v || l[1].d || l[1].nue) && !WA.test(t)) t = 'wa ' + t.slice(2).replace(/^'/, '');
    if (voc) t = t.replace(/yā'?/, 'yā ');
    r += (lie || !r ? '' : ' ') + t;
  });
  return r;
}
