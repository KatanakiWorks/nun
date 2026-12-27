// Calculs de la page Statistiques. days : { 'AAAA-MM-JJ': secondes écoutées }, à l'heure locale.
const cle = (d) => d.toLocaleDateString('sv-SE');
const jour = (now, k) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - k, 12); // midi : un changement d'heure ne fait pas sauter de jour
// Les barres d'une période, de la plus ancienne à aujourd'hui : 7 jours, 30 jours ou 12 mois.
export function barres(days, p, now = new Date()) {
  if (p !== 'an') return Array.from({ length: p === 'mois' ? 30 : 7 }, (_, k, n = p === 'mois' ? 29 : 6) => { const d = jour(now, n - k); return { d, v: days[cle(d)] || 0 }; });
  return Array.from({ length: 12 }, (_, k) => {
    const d = new Date(now.getFullYear(), now.getMonth() - 11 + k, 1, 12), m = cle(d).slice(0, 7);
    return { d, v: Object.entries(days).reduce((a, [j, v]) => a + (j.startsWith(m) ? v : 0), 0) };
  });
}
// Jours d'affilée (plus de 30 secondes d'écoute). Aujourd'hui sans écoute ne casse pas encore la série.
export function serie(days, now = new Date()) {
  const ok = (d) => days[cle(d)] > 30;
  let cours = 0, record = 0, n = 0, avant = null;
  for (let k = ok(now) ? 0 : 1; ok(jour(now, k)); k++) cours++;
  for (const j of Object.keys(days).filter((j) => days[j] > 30).sort()) {
    const d = new Date(j + 'T12:00');
    n = avant && cle(jour(d, 1)) === avant ? n + 1 : 1;
    avant = j; record = Math.max(record, n);
  }
  return { cours, record };
}
export const somme = (l) => l.reduce((a, x) => a + x.v, 0);
export const duree = (s) => { const m = Math.round(s / 60); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`; };
