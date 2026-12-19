'use strict';
/* Entrenamiento una serie a la vez: un ejercicio (o biserie) por pantalla, con botones grandes. */
const anterior = e => {
  const s = historial.find(h => h.ejercicios.some(x => clave(x) === clave(e) && x.series.some(y => y.ok)));
  return { s, prev: s?.ejercicios.find(x => clave(x) === clave(e) && x.series.some(y => y.ok)) };
};

function panel(e, i) {
  if (esCardio(e)) return panelCardio(e, i);
  const hechas = anterior(e).prev?.series.filter(x => x.ok) ?? [];
  const j = e.series.findIndex(x => !x.ok);
  const fichas = `<div class="fichas">${e.series.map((x, k) => x.ok
    ? `<button class="ok" data-a="ok" data-e="${i}" data-s="${k}" aria-label="Deshacer serie ${k + 1}">✓ ${esc(kilos(x.kg || '–'))} × ${esc(x.reps || '–')}</button>`
    : `<span class="${k === j ? 'ahora' : ''}">Serie ${k + 1}</span>`).join('')}</div>`;
  if (j < 0) return fichas + `<p class="listo"><svg viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="24" pathLength="1"/><path d="M15 27l8 8 15-17" pathLength="1"/></svg>Ejercicio completado</p>`;
  const x = e.series[j];
  const sugerido = f => e.series[j - 1]?.[f] || hechas[j]?.[f] || (f === 'reps' ? e.repsMin : '');
  const control = (f, paso, unidad, modo) => {
    const texto = String(paso).replace('.', ',');
    return `<div class="paso">
      <button data-a="ajustar" data-e="${i}" data-s="${j}" data-f="${f}" data-d="${-paso}" aria-label="Restar ${texto} ${unidad}">−${texto}</button>
      <label><input inputmode="${modo}" data-e="${i}" data-s="${j}" data-f="${f}" value="${esc(kilos(x[f]))}" placeholder="${esc(kilos(sugerido(f) || '–'))}" aria-label="${unidad}, serie ${j + 1}"><span>${unidad}</span></label>
      <button data-a="ajustar" data-e="${i}" data-s="${j}" data-f="${f}" data-d="${paso}" aria-label="Sumar ${texto} ${unidad}">+${texto}</button></div>`;
  };
  return fichas + control('kg', 2.5, 'kg', 'decimal') + control('reps', 1, 'reps', 'numeric') +
    `<button class="wide pri completar" data-a="ok" data-e="${i}" data-s="${j}">Completar serie ${j + 1}</button>`;
}

function tarjeta(e, i, etiqueta) {
  if (esCardio(e)) return tarjetaCardio(e, i, etiqueta);
  const { s, prev } = anterior(e);
  const hechas = prev?.series.filter(x => x.ok) ?? [];
  const subir = prev && hechas.length === prev.series.length && hechas.every(x => Number(x.reps) >= e.repsMax);
  const propio = idYouTube(e.video || ''), video = propio || videoSugerido(e.nombre);
  const tope = Math.max(0, ...hechas.map(x => Number(String(x.kg).replace(',', '.')) || 0));
  return `<section class="card ${e.series.every(x => x.ok) ? 'lista' : ''}">
    <h2>${etiqueta ? `<span class="tag">${etiqueta}</span>` : ''}${esc(e.nombre)}</h2>
    <p class="meta"><span><b>${e.series.length}</b> series</span><span><b>${rango(e)}</b> reps</span></p>
    ${e.nota ? `<p class="mut">${esc(e.nota)}</p>` : ''}
    ${s ? `<div class="ultima"><p><b>Última vez</b><span>${fecha(s.inicio)}</span></p>
      <ol class="pildoras">${hechas.map(x => `<li><b>${esc(kilos(x.kg || '–'))}<small> kg</small></b><span>× ${esc(x.reps || '–')}</span></li>`).join('')}</ol></div>`
      : ''}
    ${subir ? `<div class="subir"><i aria-hidden="true">↑</i><div><b>Sube el peso</b><span>${tope ? `Prueba con ${kilos(tope + 2.5)} kg` : 'Completaste el tope'}</span></div></div>` : ''}
    ${video ? vistaPrevia(video, e.nombre) : ''}
    <div id="panel-${i}">${panel(e, i)}</div>
    ${prev?.comentario ? `<p class="globo">${esc(prev.comentario)}</p>` : ''}
    <textarea data-c="${i}" rows="2" maxlength="300" placeholder="Comentario" aria-label="Comentario de ${esc(e.nombre)}">${esc(e.comentario)}</textarea>
  </section>`;
}

const pasoActual = () => Math.min(actual.paso || 0, grupos(actual.ejercicios).length - 1);
function pantallaSesion() {
  const gs = grupos(actual.ejercicios), p = pasoActual(), g = gs[p];
  const tarjetas = g.length === 1 ? tarjeta(actual.ejercicios[g[0]], g[0])
    : `<div class="biserie"><p class="rotulo">${g.length === 2 ? 'Biserie' : 'Circuito'}</p>
       ${g.map((i, k) => tarjeta(actual.ejercicios[i], i, 'A' + (k + 1))).join('')}</div>`;
  const hecho = x => x.every(i => actual.ejercicios[i].series.every(y => y.ok));
  return `${volver(`${p + 1} de ${gs.length}`, 'entrenos')}
    <h1 class="menor">${esc(actual.dia)}</h1>
    ${progreso()}
    <div class="puntos">${gs.map((x, k) => `<button data-a="paso" data-i="${k}" class="${k === p ? 'on' : ''} ${hecho(x) ? 'hecho' : ''}" aria-label="Ejercicio ${k + 1}"><i></i></button>`).join('')}</div>
    <div class="pagina">${tarjetas}</div>
    <div class="nav-pasos">
      <button data-a="paso" data-i="${p - 1}" ${p ? '' : 'disabled'}>‹ Anterior</button>
      ${p < gs.length - 1 ? `<button data-a="paso" data-i="${p + 1}">Siguiente ›</button>` : '<button class="pri" data-a="terminar">Terminar</button>'}
    </div>
    <div class="menor-acciones">${p < gs.length - 1 ? '<button data-a="terminar">Terminar entrenamiento</button>' : ''}<button data-a="descartar">Descartar</button></div>`;
}

function irPaso(k) {
  const total = grupos(actual.ejercicios).length;
  if (k < 0 || k >= total || k === pasoActual()) return;
  const dir = k > pasoActual() ? 'derecha' : 'izquierda';
  actual.paso = k; save('actual', actual); render(); scrollTo(0, 0);
  $('.pagina').classList.add(dir);
}

// deslizar el dedo para cambiar de ejercicio: la página sigue el dedo
let toque = null;
const soltar = () => {
  const t = toque; toque = null;
  if (!t?.horizontal) return;
  const pagina = t.pagina, desde = pagina.style.transform;
  if (Math.abs(t.dx) > 70 && !t.borde) {
    despedir(pagina, { transform: `translateX(${t.dx < 0 ? -100 : 100}%)`, opacity: 0 }, () => {
      pagina.style.transform = '';
      irPaso(pasoActual() + (t.dx < 0 ? 1 : -1));
    }, 160);
  } else { pagina.style.transform = ''; rebote(pagina, { transform: desde }, 260); }
};
document.addEventListener('touchstart', ev => {
  const pagina = ev.target.closest('.pagina');
  toque = vista === 'sesion' && pagina && !ev.target.closest('input, textarea, iframe')
    ? { pagina, x: ev.touches[0].clientX, y: ev.touches[0].clientY, dx: 0 } : null;
}, { passive: true });
document.addEventListener('touchmove', ev => {
  if (!toque) return;
  const dx = ev.touches[0].clientX - toque.x, dy = ev.touches[0].clientY - toque.y;
  if (!toque.horizontal) {
    if (Math.abs(dx) > 12 && Math.abs(dx) > 1.5 * Math.abs(dy)) toque.horizontal = true;
    else { if (Math.abs(dy) > 12) toque = null; return; }
  }
  const p = pasoActual(), ultimo = grupos(actual.ejercicios).length - 1;
  toque.dx = dx;
  toque.borde = (dx > 0 && p === 0) || (dx < 0 && p === ultimo);
  toque.pagina.style.transform = `translateX(${toque.borde ? dx / 4 : dx}px)`;
}, { passive: true });
document.addEventListener('touchend', soltar, { passive: true });
document.addEventListener('touchcancel', soltar, { passive: true });
