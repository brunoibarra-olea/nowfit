'use strict';
/* Animaciones que CSS no puede hacer solo: salidas, rebotes y seguir el dedo. */
const quieto = () => document.documentElement.dataset.mov === 'suave';
// anima la salida de un elemento y recién entonces ejecuta "luego"
function despedir(el, hasta, luego, ms = 200) {
  if (quieto() || !el?.animate) return luego();
  const a = el.animate([hasta], { duration: ms, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' });
  a.onfinish = () => { luego(); a.cancel(); };
}
const despedida = (el, hasta, ms) => new Promise(r => despedir(el, hasta, r, ms));
function rebote(el, desde, ms = 220) {
  if (!quieto()) el.animate([desde, { transform: 'none', opacity: 1 }], { duration: ms, easing: 'cubic-bezier(.2,.8,.2,1)' });
}
// hace entrar varios elementos, uno tras otro (en modo suave, solo un fundido)
function entrarEnOrden(els, x = 0, y = 16) {
  const suave = quieto();
  [...els].forEach((el, k) => el.animate?.([{ opacity: 0, transform: suave ? 'none' : `translate(${x}px, ${y}px) scale(.98)` }, { opacity: 1, transform: 'none' }],
    { duration: suave ? 180 : 420, delay: suave ? 0 : Math.min(k, 6) * 60, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'backwards' }));
}
