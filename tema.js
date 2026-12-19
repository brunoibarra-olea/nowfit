'use strict';
/* Tema claro u oscuro. Se carga en el <head> para que la pantalla no parpadee al abrir. */
const sistemaClaro = matchMedia('(prefers-color-scheme: light)');
const temaElegido = () => { try { return localStorage.getItem('gym2.tema') || 'auto'; } catch { return 'auto'; } };
function aplicarTema() {
  const t = temaElegido(), claro = t === 'claro' || (t === 'auto' && sistemaClaro.matches);
  document.documentElement.dataset.tema = claro ? 'claro' : 'oscuro';
  document.querySelector('meta[name="theme-color"]').content = claro ? '#eef2fa' : '#081a3e';
}
aplicarTema();
// tipografía: Space Grotesk en títulos y DM Sans en el texto (ver styles.css)
document.documentElement.dataset.fuente = 'base';
sistemaClaro.addEventListener?.('change', aplicarTema);
// animaciones: «completas», o «suaves» (solo fundidos); en automático decide el equipo
const pocoMovimiento = matchMedia('(prefers-reduced-motion: reduce)');
const movElegido = () => { try { return localStorage.getItem('gym2.mov') || 'auto'; } catch { return 'auto'; } };
function aplicarMovimiento() {
  const m = movElegido();
  document.documentElement.dataset.mov = m === 'completas' || (m === 'auto' && !pocoMovimiento.matches) ? 'completa' : 'suave';
}
aplicarMovimiento();
pocoMovimiento.addEventListener?.('change', aplicarMovimiento);
