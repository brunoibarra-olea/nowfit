'use strict';
/* Récords, resumen al terminar, gráficos de progreso e imagen para compartir. */
const numero = x => Number(x) || 0;
const hechasDe = e => e.series.filter(x => x.ok);
const maximoKg = e => Math.max(0, ...hechasDe(e).map(x => numero(x.kg)));
const volumenDe = s => s.ejercicios.flatMap(hechasDe).reduce((t, x) => t + numero(x.kg) * numero(x.reps), 0);
const seriesDe = s => s.ejercicios.filter(e => !esCardio(e)).flatMap(hechasDe).length;
const cardioDe = s => s.ejercicios.filter(esCardio).flatMap(hechasDe).reduce((t, x) => t + numero(x.min), 0);
const actividadesDe = s => s.ejercicios.filter(e => esCardio(e) && hechasDe(e).length).length;
const minutosDe = s => Math.max(1, Math.round(((s.termino || s.inicio) - s.inicio) / 60000));
// escapa el resultado: los números llegan a veces del registro de otra persona
const kilos = n => esc(String(n).replace('.', ','));

// récord: levantar más que nunca en un ejercicio que ya tenía registros
function recordsDe(sesion, previos) {
  return sesion.ejercicios.flatMap(e => {
    const nuevo = maximoKg(e);
    const antes = Math.max(0, ...previos.flatMap(h => h.ejercicios.filter(x => clave(x) === clave(e)).map(maximoKg)));
    return antes > 0 && nuevo > antes ? [{ nombre: e.nombre, kg: nuevo, antes }] : [];
  });
}

function pantallaResumen(s) {
  const colores = ['#d9ff5c', '#c6f432', '#ffffff', '#9db4e6'];
  const confeti = Array.from({ length: 36 }, (_, i) =>
    `<i style="--x:${(i * 37) % 100}%;--r:${(i % 9) * 40}deg;--d:${(i % 12) / 10}s;--c:${colores[i % 4]}"></i>`).join('');
  const cifra = (valor, etiqueta) => `<div><b data-cuenta="${Math.round(valor)}">0</b><span>${etiqueta}</span></div>`;
  return `<div class="confeti" aria-hidden="true">${confeti}</div>
    <p class="sobre">${fecha(s.inicio)}</p><h1>¡Buen entreno!</h1><p class="mut">${esc(s.dia)}</p>
    <div class="bento">${seriesDe(s) ? cifra(minutosDe(s), minutosDe(s) === 1 ? 'minuto' : 'minutos') + cifra(seriesDe(s), seriesDe(s) === 1 ? 'serie' : 'series') + cifra(volumenDe(s), 'kg totales') + cifra(s.records?.length || 0, s.records?.length === 1 ? 'récord' : 'récords') : ''}
      ${cardioDe(s) ? cifra(cardioDe(s), 'min de cardio') + (seriesDe(s) ? '' : cifra(actividadesDe(s), actividadesDe(s) === 1 ? 'actividad' : 'actividades')) : ''}</div>
    ${s.records?.length ? `<section class="card records"><h2>Nuevos récords</h2>${s.records.map(r => `<p>${esc(r.nombre)}<br><span class="mut">${kilos(r.antes)} → <b>${kilos(r.kg)} kg</b></span></p>`).join('')}</section>` : ''}
    <button class="wide pri con-icono" data-a="imagen">${INSTAGRAM} Compartir en Historia</button>
    <button class="wide" data-a="inicio">Listo</button>`;
}

function animarCifras() {
  const els = [...document.querySelectorAll('[data-cuenta]')], inicio = performance.now();
  const sinMovimiento = quieto();
  const paso = t => {
    const k = sinMovimiento ? 1 : Math.min(1, Math.max(0, (t - inicio) / 900));
    for (const el of els) el.textContent = Math.round(Number(el.dataset.cuenta) * (1 - (1 - k) ** 3)).toLocaleString('es-CL');
    if (k < 1) requestAnimationFrame(paso);
  };
  requestAnimationFrame(paso);
}

function compartirArchivo(archivo) {
  if (navigator.canShare?.({ files: [archivo] })) { navigator.share({ files: [archivo] }).catch(() => {}); return; }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(archivo); a.download = archivo.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

const diaCorto = t => new Date(t).toLocaleDateString('es-CL', { day: 'numeric', month: 'short' }).replace('.', '');
function grafico(puntos, unidad = 'kg', titulo = 'Peso máximo en cada entrenamiento') {
  const v = puntos.map(p => p.kg), min = Math.min(...v), max = Math.max(...v), margen = max - min || 1;
  // cada punto tiene su propio espacio; si no caben, el gráfico se desliza hacia el lado
  const ancho = Math.max(320, puntos.length * 62), paso = ancho / puntos.length;
  const x = i => paso * i + paso / 2;
  const y = kg => 118 - (kg - min) / margen * 76;
  const linea = puntos.map((p, i) => `${x(i)},${y(p.kg)}`).join(' ');
  const ultimo = puntos.length - 1;
  return `<div class="rollo" tabindex="0" role="group" aria-label="${titulo}"><svg class="grafico" width="${ancho}" height="170" viewBox="0 0 ${ancho} 170" style="width:${ancho}px;height:170px">
    ${ultimo ? `<path class="area" d="M${x(0)},138 L${linea.replace(/ /g, ' L')} L${x(ultimo)},138Z"/><polyline points="${linea}" pathLength="1"/>` : ''}
    ${puntos.map((p, i) => `<line class="guia" x1="${x(i)}" y1="${y(p.kg)}" x2="${x(i)}" y2="142"/>
      <circle cx="${x(i)}" cy="${y(p.kg)}" r="${i === ultimo ? 6 : 4}"/>
      <text class="peso" x="${x(i)}" y="${y(p.kg) - 13}">${kilos(p.kg)} ${unidad}</text>
      <text class="cuando" x="${x(i)}" y="160">${diaCorto(p.t)}</text>`).join('')}</svg></div>`;
}
function pantallaGraficos() {
  const porEjercicio = new Map();
  for (const s of [...historial].reverse()) {
    for (const e of s.ejercicios) {
      const kg = esCardio(e) ? hechasDe(e).reduce((t, x) => t + numero(x.min), 0) : maximoKg(e);
      if (!kg) continue;
      if (!porEjercicio.has(clave(e))) porEjercicio.set(clave(e), { nombre: e.nombre, cardio: esCardio(e), puntos: [] });
      porEjercicio.get(clave(e)).puntos.push({ t: s.inicio, kg });
    }
  }
  return `${volver('Progreso', 'entrenos')}<h1>Mi progreso</h1>` + ([...porEjercicio.values()].map(({ nombre, cardio, puntos }) => {
    const u = cardio ? 'min' : 'kg';
    const dif = +(puntos[puntos.length - 1].kg - puntos[0].kg).toFixed(2);
    return `<section class="card"><h2>${esc(nombre)}</h2>
      <p class="mut">${cardio ? 'Máximo' : 'Récord'}: ${kilos(Math.max(...puntos.map(p => p.kg)))} ${u} · ${plural(puntos.length, 'registro', 'registros')}${dif ? ` · <span class="${dif > 0 ? 'up' : ''}">${dif > 0 ? '+' : ''}${kilos(dif)} ${u}</span>` : ''}</p>
      ${grafico(puntos, u, cardio ? 'Minutos en cada entrenamiento' : undefined)}</section>`;
  }).join('') || '<p class="mut">Sin registros todavía</p>');
}
