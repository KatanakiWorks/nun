// TV et navigateurs d'avant 2023 (Chrome 85 à 110) : traduit styles.css avec ce qu'ils comprennent.
// app.js ne charge ce fichier que si color-mix() manque ; les appareils récents ne s'en servent jamais.
const rgb = (h) => (h.length === 4 ? [...h.slice(1)].map((x) => x + x) : h.slice(1).match(/../g)).map((x) => parseInt(x, 16)).join(',');
const sides = (v) => { const p = v.trim().match(/(?:[^\s(]|\((?:[^()]|\([^()]*\))*\))+/g), [t, r = t, b = t, l = r] = p; return `top: ${t}; right: ${r}; bottom: ${b}; left: ${l}`; };

// Même mélange que color-mix(in oklab, …) : p de la couleur a, le reste de la couleur b.
const lin = (h) => rgb(h).split(',').map((v) => { const c = v / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; });
const dot = (m, v) => m.map((r) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]);
const lab = (h) => dot([[.2104542553, .793617785, -.0040720468], [1.9779984951, -2.428592205, .4505937099], [.0259040371, .7827717662, -.808675766]], dot([[.4122214708, .5363325363, .0514459929], [.2119034982, .6806995451, .1073969566], [.0883024619, .2817188376, .6299787005]], lin(h)).map(Math.cbrt));
export function mix(a, b, p) {
  const A = lab(a), B = lab(b), l = dot([[1, .3963377774, .2158037573], [1, -.1055613458, -.0638541728], [1, -.0894841775, -1.291485548]], A.map((x, i) => x * p + B[i] * (1 - p))).map((x) => x ** 3);
  return 'rgb(' + dot([[4.0767416621, -3.3077115913, .2309699292], [-1.2684380046, 2.6093574011, -.3413193965], [-.0041960863, -.7034186147, 1.707614701]], l).map((c) => Math.round(255 * Math.min(1, Math.max(0, c <= .0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - .055)))).join(',') + ')';
}
// Les nuances de la couleur du récitateur dont styles.css a besoin.
const SHADES = { '42%, #fff': '42', '55%, #000': '55', '88%, #000': '88', '50%, transparent': '50', '24%, transparent': '24' };
const shades = (h) => ({ 42: mix(h, '#ffffff', .42), 55: mix(h, '#000000', .55), 88: mix(h, '#000000', .88), 50: `rgba(${rgb(h)},.5)`, 24: `rgba(${rgb(h)},.24)` });

// Rend { css, has } ; has : les :has() remplacés par une classe, à tenir à jour (voir watch).
export function translate(src) {
  const has = [];
  const css = src.replace(/\/\*[\s\S]*?\*\//g, '')
    .replace('--t: var(--rt);', '--t: var(--rt); ' + Object.values(SHADES).map((n) => `--t${n}: var(--rt${n});`).join(' '))
    .replace(/color-mix\(in oklab, var\(--t\) ([^()]+)\)/g, (_, k) => `var(--t${SHADES[k]})`)
    .replace(/color-mix\(in oklab, var\(--ink\) (\d+)%, var\(--bg\)\)/g, (_, p) => `rgba(var(--ink-rgb),${p / 100})`)
    // La teinte mêlée au fond : la teinte pleine, sous un voile de la couleur du fond.
    .replace(/background: radial-gradient\(([^,]+), color-mix\(in oklab, var\(--tone\) (\d+)%, (?:var\(--bg\)|#fffaf4)\)/g, (_, g, p) => { const v = `rgba(var(--bg-rgb),${(1 - p / 100).toFixed(2)})`; return `background: linear-gradient(${v}, ${v}), radial-gradient(${g}, var(--tone)`; })
    // Mêlée au fond ou au vide, une couleur fixe donne le même rendu en transparence.
    .replace(/color-mix\(in oklab, (#\w+) (\d+)%, (?:transparent|var\(--bg\))\)/g, (_, h, p) => `rgba(${rgb(h)},${p / 100})`)
    .replace(/color-mix\(in oklab, (#\w+) calc\((var\(--\w+\)) \* (\d+)%\), transparent\)/g, (_, h, v, p) => `rgba(${rgb(h)},calc(${v} * ${p / 100}))`)
    .replace(/color-mix\(in oklab, (var\(--[\w-]+\)|#\w+) (?:\d+%|calc\((?:[^()]|\([^()]*\))*\)), (?:var\(--[\w-]+\)|#\w+|transparent)(?: \d+%)?\)/g, '$1')
    .replace(/(\d)dvh/g, '$1vh')
    .replace(/:focus-visible/g, ':focus')
    .replace(/overflow(-x)?: clip;?/g, '')
    .replace(/([;{\s])inset: ([^;}]+)/g, (_, a, v) => a + sides(v))
    .replace(/([^{}]+)\{([^{}]*)aspect-ratio: 1;?([^{}]*)\}/g, (_, s, a, b) => `${s}{${a}${b}}\n${s.trim()}::before { content: ''; display: block; padding-bottom: 100%; }`)
    .replace(/([\w.#-]*(?:\[[^\]]*\])*):has\(((?:[^()]|\([^()]*\))*)\)/g, (_, on, inner) => {
      let k = has.findIndex((x) => x.on === on && x.inner === inner);
      if (k < 0) k = has.push({ on, inner }) - 1;
      const weight = (inner.match(/[.[]/g) || []).length + 3 * (inner.match(/#/g) || []).length; // garde la priorité de la règle d'origine
      return on + `.has-${k}`.repeat(Math.max(1, weight));
    });
  return { css: `:root { --bg-rgb: 11,10,11; --ink-rgb: 247,240,232; } [data-theme="jour"] { --bg-rgb: 243,238,231; --ink-rgb: 30,27,24; }\n${css}`, has };
}

function watch(has) {
  const test = (el, q) => (q[0] === '+' ? !!el.nextElementSibling?.matches(q.slice(1).trim()) : !!el.querySelector(':scope ' + q));
  const run = () => has.forEach(({ on, inner }, k) => document.querySelectorAll(on).forEach((el) => { const v = test(el, inner); if (el.classList.contains('has-' + k) !== v) el.classList.toggle('has-' + k, v); }));
  new MutationObserver(run).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
  run();
  for (const [el, name] of [[document.documentElement, '--rt'], [document.querySelector('#view'), '--t']]) {
    let was = '';
    const tint = () => {
      const h = el.style.getPropertyValue(name).trim();
      if (h === was || !/^#\w{6}$/.test(h)) return;
      was = h;
      for (const [n, v] of Object.entries(shades(h))) el.style.setProperty(name + n, v);
    };
    new MutationObserver(tint).observe(el, { attributes: true, attributeFilter: ['style'] });
    tint();
  }
}

export async function start() {
  const link = document.querySelector('link[href="styles.css"]'), { css, has } = translate(await (await fetch(link.href)).text());
  const s = document.createElement('style');
  s.textContent = css;
  link.after(s);
  link.disabled = true;
  watch(has);
}
