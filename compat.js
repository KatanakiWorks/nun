// TV et navigateurs d'avant 2023 (Chrome 85 à 110) : traduit styles.css avec ce qu'ils comprennent.
// app.js ne charge ce fichier que si color-mix() manque ; les appareils récents ne s'en servent jamais.
const sides = (v) => { const p = v.trim().match(/(?:[^\s(]|\((?:[^()]|\([^()]*\))*\))+/g), [t, r = t, b = t, l = r] = p; return `top: ${t}; right: ${r}; bottom: ${b}; left: ${l}`; };

// Rend { css, has } ; has : les :has() remplacés par une classe, à tenir à jour (voir watch).
export function translate(src) {
  const has = [];
  const css = src.replace(/\/\*[\s\S]*?\*\//g, '')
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
  return { css, has };
}

function watch(has) {
  const test = (el, q) => (q[0] === '+' ? !!el.nextElementSibling?.matches(q.slice(1).trim()) : !!el.querySelector(':scope ' + q));
  const run = () => has.forEach(({ on, inner }, k) => document.querySelectorAll(on).forEach((el) => { const v = test(el, inner); if (el.classList.contains('has-' + k) !== v) el.classList.toggle('has-' + k, v); }));
  new MutationObserver(run).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
  run();
}

export async function start() {
  const link = document.querySelector('link[href="styles.css"]'), { css, has } = translate(await (await fetch(link.href)).text());
  const s = document.createElement('style');
  s.textContent = css;
  link.after(s);
  link.disabled = true;
  watch(has);
}
