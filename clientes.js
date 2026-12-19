'use strict';
/* Historiales y vista del preparador: lista de personas y ficha de cada una. */
let clienteSel = 'real';   // persona que el preparador está mirando

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
const deLaSemana = lista => lista.filter(s => Date.now() - s.inicio < 7 * 864e5);
const hace = t => {
  const d = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / 864e5);
  return d === 0 ? 'hoy' : d === 1 ? 'ayer' : `hace ${d} días`;
};
const avatar = nombre => `<span class="avatar" aria-hidden="true">${esc(nombre.split(' ').slice(0, 2).map(p => p[0]).join('').toUpperCase())}</span>`;

const INSTAGRAM = '<svg class="ig" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5.5"/><circle cx="12" cy="12" r="4.2"/><circle cx="17.2" cy="6.8" r=".6"/></svg>';
const PAPELERA = '<svg class="ig" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/></svg>';

function filaHecha(e) {
  if (esCardio(e)) return `<li class="hecho-ej">
    <div class="hecho-top"><div><b>${esc(e.nombre)}</b><span class="musculo-tag">Cardio</span></div>
      <span class="maximo"><b>${hechasDe(e).reduce((t, x) => t + numero(x.min), 0)}</b> min</span></div>
    ${hechasDe(e).filter(x => x.rondas).map(x => `<p class="mut">${esc(x.rondas)} rondas de ${plan(e).trabajo} s, con ${plan(e).pausa} s de descanso</p>`).join('')}
    ${e.comentario ? `<p class="globo">${esc(e.comentario)}</p>` : ''}</li>`;
  const series = hechasDe(e), max = maximoKg(e), musculo = musculosDe(e).map(m => MUSCULOS[m])[0];
  return `<li class="hecho-ej">
    <div class="hecho-top"><div><b>${esc(e.nombre)}</b>${musculo ? `<span class="musculo-tag">${musculo}</span>` : ''}</div>
      ${max ? `<span class="maximo"><b>${kilos(max)}</b> kg</span>` : ''}</div>
    <ol class="pildoras">${series.map(x => `<li><b>${esc(kilos(x.kg || '–'))}</b><span>× ${esc(x.reps || '–')}</span></li>`).join('')}</ol>
    ${e.comentario ? `<p class="globo">${esc(e.comentario)}</p>` : ''}</li>`;
}

// tarjeta de un entrenamiento, para el historial propio y para el de un cliente
function tarjetaSesion(s, botones = '') {
  const f = new Date(s.inicio);
  const records = s.records?.length || 0;
  return `<section class="card registro">
    <header><div class="fecha-caja"><b>${f.getDate()}</b><span>${f.toLocaleDateString('es-CL', { month: 'short' }).replace('.', '')}</span></div>
      <div><h2>${esc(s.dia)}</h2><p class="mut">${f.toLocaleDateString('es-CL', { weekday: 'long' })} · ${hace(s.inicio)}</p></div>
      ${records ? `<span class="medalla">★ ${records}</span>` : ''}</header>
    <div class="cifras">${seriesDe(s) ? `${s.termino ? `<span><b>${minutosDe(s)}</b> min</span>` : ''}<span><b>${seriesDe(s)}</b> ${seriesDe(s) === 1 ? 'serie' : 'series'}</span><span><b>${Math.round(volumenDe(s)).toLocaleString('es-CL')}</b> kg</span>` : ''}
      ${cardioDe(s) ? `<span><b>${cardioDe(s)}</b> min de cardio</span>` : ''}</div>
    <ul class="hechos">${s.ejercicios.filter(e => hechasDe(e).length).map(filaHecha).join('')}</ul>
    ${botones ? `<div class="acciones">${botones}</div>` : ''}</section>`;
}

/* ---------- preparador ---------- */
// quien se conectó con tu código
function misClientes() {
  if (usuario && !usuario.local) return nube.clientes || [];
  return nube.cliente ? [{ id: 'real', nombre: nube.cliente.nombre, verRegistros: nube.cliente.verRegistros, rutina: nube.rutina, registros: nube.registros }] : [];
}
const clienteActual = () => misClientes().find(c => c.id === clienteSel);
const rutinaCliente = () => usuario.local ? nube.rutina : clienteActual().rutina;

function pantallaClientes() {
  const lista = misClientes();
  const activos = lista.filter(c => c.verRegistros && deLaSemana(c.registros).length).length;
  return `<section class="card codigo-caja"><p class="mut">Tu código</p><p class="codigo">${esc(nube.codigo)}</p></section>
    <div class="bento"><div><b>${lista.length}</b><span>${lista.length === 1 ? 'persona' : 'personas'}</span></div><div><b>${activos}</b><span>entrenaron esta semana</span></div></div>
    <p class="sobre seccion">Tus personas</p>` + (lista.length ? '' : '<p class="mut">Aún no hay personas.</p>') + lista.map(c => {
    const ultimo = c.registros[0], semana = deLaSemana(c.registros).length;
    const estado = !c.verRegistros ? 'No comparte sus registros' : !ultimo ? 'Aún sin entrenamientos' : `${esc(ultimo.dia)} · ${hace(ultimo.inicio)}`;
    return `<button class="persona" data-a="ver-cliente" data-id="${c.id}">${avatar(c.nombre)}
      <span class="datos"><b>${esc(c.nombre)}</b><span class="mut">${estado}</span></span>
      ${c.verRegistros && semana ? `<span class="semana-n"><b>${semana}</b><span>sem.</span></span>` : ''}</button>`;
  }).join('');
}

function pantallaCliente() {
  const c = clienteActual();
  if (!c) return volver('Persona', 'clientes');
  const semana = deLaSemana(c.registros);
  const kg = Math.round(semana.reduce((t, s) => t + volumenDe(s), 0)), cardio = semana.reduce((t, s) => t + cardioDe(s), 0);
  const dias = c.rutina?.dias || [];
  return `${volver('Persona', 'clientes')}
    <div class="ficha">${avatar(c.nombre)}<div><h1>${esc(c.nombre)}</h1></div></div>
    <section class="card"><h2>Su rutina</h2><p class="mut">${dias.length ? dias.map(d => esc(d.nombre || 'Sin nombre')).join(' · ') : 'Sin días asignados'}</p>
      <button class="wide pri" data-a="rutina-cliente">${dias.length ? 'Editar su rutina' : 'Armar su rutina'}</button></section>
    ${!c.verRegistros ? '<section class="card"><h2>Registros privados</h2><p class="mut">Sin permiso para verlos</p></section>' : `
    <div class="bento"><div><b>${semana.length}</b><span>esta semana</span></div>${!kg && cardio ? `<div><b>${cardio}</b><span>min de cardio</span></div>` : `<div><b>${kg.toLocaleString('es-CL')}</b><span>kg esta semana</span></div>`}</div>
    ${tarjetaMusculos(c.registros)}
    <p class="sobre seccion">Su historial</p>
    ${c.registros.length ? calendario(c.registros, 'c' + c.id) : '<p class="mut">Sin entrenamientos</p>'}`}`;
}

/* ---------- calendario ---------- */
let cal = { de: null, mes: null, dia: null };
const claveDia = t => new Date(t).toDateString();
// muestra un mes con los días entrenados; al tocar uno salen sus entrenamientos
function calendario(registros, de, botones = () => '') {
  if (cal.de !== de) {
    const ultimo = new Date(registros[0]?.inicio ?? Date.now());
    cal = { de, mes: new Date(ultimo.getFullYear(), ultimo.getMonth(), 1).getTime(), dia: ultimo.toDateString() };
  }
  const mes = new Date(cal.mes), hoy = claveDia(Date.now());
  const huecos = (mes.getDay() + 6) % 7, total = new Date(mes.getFullYear(), mes.getMonth() + 1, 0).getDate();
  const porDia = new Map();
  for (const s of registros) porDia.set(claveDia(s.inicio), [...(porDia.get(claveDia(s.inicio)) || []), s]);
  const celdas = Array.from({ length: total }, (_, k) => {
    const d = new Date(mes.getFullYear(), mes.getMonth(), k + 1), llave = d.toDateString(), ss = porDia.get(llave);
    return `<button data-a="cal-dia" data-d="${llave}" class="${ss ? 'con' : ''} ${llave === hoy ? 'hoy' : ''}" aria-pressed="${llave === cal.dia}"
      aria-label="${d.toLocaleDateString('es-CL', { day: 'numeric', month: 'long' })}${ss ? ': ' + esc(ss.map(s => s.dia).join(', ')) : ''}">
      <b>${k + 1}</b>${ss ? `<small>${esc(ss[0].dia)}</small>` : ''}</button>`;
  }).join('');
  const elegidos = porDia.get(cal.dia) || [];
  const nombreMes = mes.toLocaleDateString('es-CL', { month: 'long', year: 'numeric' });
  return `<section class="card calendario">
      <header><button data-a="cal-mes" data-d="-1" aria-label="Mes anterior">‹</button><h2>${nombreMes[0].toUpperCase() + nombreMes.slice(1)}</h2>
        <button data-a="cal-mes" data-d="1" aria-label="Mes siguiente">›</button></header>
      <div class="rejilla">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map(l => `<span aria-hidden="true">${l}</span>`).join('')}${'<i></i>'.repeat(huecos)}${celdas}</div></section>
    <p class="sobre seccion">${new Date(cal.dia).toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
    ${elegidos.map(s => tarjetaSesion(s, botones(s))).join('') || '<p class="mut">No hay entrenamientos este día.</p>'}`;
}

/* ---------- historial propio ---------- */
function pantallaHistorial() {
  return `${volver(plural(historial.length, 'guardado', 'guardados'), 'entrenos')}<h1>Historial</h1>` + (historial.length
    ? `<button class="wide pri con-icono" data-a="historia-semana">${INSTAGRAM} Compartir semana en Historia</button>` + calendario(historial, 'mio', s => {
      const i = historial.indexOf(s);
      return `<button class="pri con-icono" data-a="historia" data-i="${i}">${INSTAGRAM} Compartir en Historia</button><button class="borrar" data-a="borrar" data-i="${i}" aria-label="Borrar entrenamiento">${PAPELERA}</button>`;
    })
    : '<p class="mut">Todavía no hay entrenamientos.</p><button class="wide pri" data-a="entrenos">Empezar uno</button>');
}
