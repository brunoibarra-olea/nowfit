'use strict';
/* Versión 2: las rutinas se crean dentro de la app y cada ejercicio puede tener un video de YouTube.
   Usa claves propias ("gym2.") para no mezclarse con los datos de la primera app. */
const $ = s => document.querySelector(s);
let usuario = null;
try { usuario = JSON.parse(localStorage.getItem('gym2.usuario')); } catch {}
if (usuario?.prueba) usuario = null;
// el enlace de «Olvidé mi contraseña» trae una sesión temporal tras el #; se usa una vez y se borra de la dirección
let recuperacion = null, avisoInicial = '';
{
  const h = new URLSearchParams(location.hash.slice(1));
  if (h.get('type') === 'recovery' && h.get('access_token')) recuperacion = { token: h.get('access_token'), refresco: h.get('refresh_token') || '' };
  else if (h.get('error_code')) avisoInicial = 'El enlace venció. Pide otro.';
  if (recuperacion || avisoInicial) { history.replaceState(null, '', location.pathname + location.search); usuario = null; }
}
const prefijo = () => 'gym2.' + (usuario ? usuario.id + '.' : '');
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(prefijo() + k)) ?? d; } catch { return d; } };
const save = (k, v) => {
  try { localStorage.setItem(prefijo() + k, JSON.stringify(v)); }
  catch { avisar('No se pudo guardar en el teléfono.'); }
};
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const nuevoId = () => Math.random().toString(36).slice(2, 9);

let rutina, historial, actual, vista, modo = 'entrar', diaEditado = 0;
let destino = 'mia', nube = leerNube();
function cargarDatos() {
  rutina = load('rutina', { nombre: 'Mi rutina', dias: [] });
  historial = load('historial', []);
  actual = load('actual', null);   // sesión en curso
  nube = leerNube(); destino = 'mia';
  vista = !usuario ? 'acceso' : actual ? 'sesion' : 'inicio';
}
cargarDatos();
if (recuperacion) modo = 'nueva'; else if (avisoInicial) modo = 'olvido';
// el editor sirve para la rutina propia o para la que el preparador arma a su cliente
const R = () => destino === 'cliente' ? rutinaCliente() : rutina;
const guardarRutina = () => {
  if (destino !== 'cliente') { save('rutina', rutina); return rutinaPropiaCambiada(); }
  if (usuario.local) return guardarNube(nube);
  rutinaDePersonaCambiada(clienteActual());
};
const fecha = t => new Date(t).toLocaleDateString('es-CL', { weekday: 'short', day: 'numeric', month: 'short' });
const texto = s => s.filter(x => x.ok).map(x => `${kilos(x.kg || '–')} kg × ${x.reps || '–'}`).join(' · ');
const clave = e => (e.tipo === 'cardio' ? 'cardio:' : '') + e.nombre.trim().toLowerCase();
const rango = e => esc(e.repsMin === e.repsMax ? e.repsMin : `${e.repsMin}–${e.repsMax}`);

/* ---------- videos ---------- */
function idYouTube(enlace) {
  try {
    const u = new URL(/^https?:\/\//i.test(enlace.trim()) ? enlace.trim() : 'https://' + enlace.trim());
    const host = u.hostname.replace(/^(www|m)\./, '');
    let id = '';
    if (host === 'youtu.be') id = u.pathname.split('/')[1];
    else if (host === 'youtube.com') id = u.searchParams.get('v') || u.pathname.match(/^\/(?:shorts|embed|live)\/([^/]+)/)?.[1];
    return /^[\w-]{11}$/.test(id || '') ? id : '';
  } catch { return ''; }
}
// el id puede venir de una rutina ajena: solo se aceptan los 11 caracteres válidos de YouTube
const vistaPrevia = (id, titulo) => !/^[\w-]{11}$/.test(id ?? '') ? '' : `<div class="video">
    <button class="previa" data-a="video" data-id="${id}" aria-label="Reproducir video de ${esc(titulo)}">
      <img src="https://i.ytimg.com/vi/${id}/hqdefault.jpg" alt="" loading="lazy" referrerpolicy="no-referrer"><span>▶</span></button>
    <a href="https://youtu.be/${id}" target="_blank" rel="noopener noreferrer">Abrir en YouTube</a></div>`;
// sin la imagen de la miniatura (sin internet), se quita; no se usa onerror en el HTML porque la CSP lo bloquea
document.addEventListener('error', ev => { if (ev.target.matches?.('.previa img')) ev.target.remove(); }, true);
function reproducir(boton) {
  const f = document.createElement('iframe');
  f.src = `https://www.youtube-nocookie.com/embed/${boton.dataset.id}?autoplay=1&playsinline=1&rel=0`;
  f.title = 'Video del ejercicio';
  f.referrerPolicy = 'strict-origin-when-cross-origin';
  f.allow = 'autoplay; encrypted-media; picture-in-picture';
  f.allowFullscreen = true;
  boton.replaceWith(f);
}

/* ---------- biseries: "unir" junta un ejercicio con el siguiente ---------- */
function grupos(ejercicios) {
  const g = [];
  ejercicios.forEach((e, i) => {
    if (i && ejercicios[i - 1].unir) g[g.length - 1].push(i);
    else g.push([i]);
  });
  return g;
}

/* ---------- piezas de pantalla ---------- */
const volver = (etiqueta, destino) => destino === 'inicio' ? `<nav class="top solo"><span class="chip">${etiqueta}</span></nav>` : `<nav class="top"><button class="volver" data-a="${destino}" aria-label="Volver">
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5m6-6-6 6 6 6"/></svg></button>
  <span class="chip">${etiqueta}</span></nav>`;
const opcion = (accion, titulo, detalle) =>
  `<button class="opcion" data-a="${accion}"><b>${titulo}</b><span class="mut">${detalle}</span></button>`;
const filaDia = (accion, d, i, detalle) =>
  `<button class="dia" data-a="${accion}" data-i="${i}"><i>${i + 1}</i><span><b>${esc(d.nombre || 'Sin nombre')}</b><span class="mut">${detalle}</span></span></button>`;

function progreso() {
  const t = actual.ejercicios.flatMap(e => e.series), n = t.filter(x => x.ok).length;
  return `<div class="barra"><span class="mut">${n} de ${t.length} ${unidad()}</span><div><i style="width:${100 * n / t.length}%"></i></div></div>`;
}

/* ---------- editor ---------- */
const campo = (i, f, etiqueta, valor, extra = '') =>
  `<label class="campo"><span>${etiqueta}</span><input data-i="${i}" data-r="${f}" value="${esc(valor)}" ${extra}></label>`;

function fichaEjercicio(e, i, total) {
  return `<section class="card">
    ${selectorTipo(e, i)}
    ${esCardio(e) ? camposCardio(e, i) : `
    ${campo(i, 'nombre', 'Ejercicio', e.nombre, 'placeholder="Ej: Press banca" maxlength="60"')}
    <div class="cuatro">
      ${campo(i, 'series', 'Series', e.series, 'inputmode="numeric"')}
      ${campo(i, 'repsMin', 'Reps mín', e.repsMin, 'inputmode="numeric"')}
      ${campo(i, 'repsMax', 'Reps máx', e.repsMax, 'inputmode="numeric"')}
      ${campo(i, 'descanso', 'Desc. (s)', e.descanso, 'inputmode="numeric"')}
    </div>
    <label class="campo"><span>Músculo</span><select data-i="${i}" data-r="musculo"><option value="" id="auto-${i}">${esc(etiquetaAuto(e.nombre))}</option>
      ${Object.entries(MUSCULOS).map(([k, t]) => `<option value="${k}" ${e.musculo === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`}
    ${campo(i, 'nota', 'Indicaciones (opcional)', e.nota, 'maxlength="120"')}
    ${campo(i, 'video', 'Video de YouTube', e.video, 'inputmode="url" autocapitalize="off" autocorrect="off" placeholder="https://youtu.be/..."')}
    <p class="aviso" id="aviso-${i}">${e.video && !idYouTube(e.video) ? 'Ese enlace no parece un video de YouTube.' : ''}</p>
    ${i < total - 1 && !esCardio(e) ? `<label class="cardio"><input type="checkbox" data-i="${i}" data-r="unir" ${e.unir ? 'checked' : ''}> <span>Biserie con el siguiente</span></label>` : ''}
    <div class="acciones">
      ${i ? `<button data-a="subir" data-i="${i}">↑ Subir</button>` : ''}
      <button data-a="quitar" data-i="${i}">Quitar</button>
    </div>
  </section>`;
}

const asignada = () => usuario.rol === 'cliente' && nube.cliente ? nube.rutina : null;
const conNombre = d => d.ejercicios.filter(e => e.nombre.trim());
const listaDias = (r, src) => r.dias.map((d, i) => {
  const u = historial.find(s => s.diaId === d.id);
  return `<button class="dia" data-a="dia" data-src="${src}" data-i="${i}"><i>${i + 1}</i><span><b>${esc(d.nombre || 'Sin nombre')}</b><span class="mut">${plural(conNombre(d).length, 'ejercicio', 'ejercicios')} · ${u ? 'último ' + fecha(u.inicio) : 'sin registros'}</span></span></button>`;
}).join('');
const casillaRegistros = marcada => `<label class="cardio"><input type="checkbox" id="ver-registros" ${marcada ? 'checked' : ''}>
  <span>Permitir que vea mis kg, reps y comentarios de su rutina</span></label>`;

const ICONOS = {
  inicio: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>',
  entrenos: '<path d="M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12"/>',
  editar: '<path d="M4 20l4-1L19 8l-3-3L5 16zM14 7l3 3"/>',
  personas: '<circle cx="9" cy="8" r="3.5"/><path d="M3 20c0-4 3-6 6-6s6 2 6 6M16 5a3.5 3.5 0 010 6M18 14c2 .8 3 3 3 6"/>',
  config: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-5 4-7 8-7s8 2 8 7"/>'
};
function barraInferior() {
  const nav = $('#tabs');
  nav.hidden = ['acceso', 'sesion', 'resumen'].includes(vista);
  document.body.classList.toggle('con-tabs', !nav.hidden);
  if (nav.hidden) return;
  const persona = usuario.rol === 'entrenador' ? ['clientes', 'Clientes'] : ['preparador', 'Preparador'];
  const activa = { cliente: 'clientes', historial: 'entrenos', graficos: 'entrenos', editarDia: 'editar' }[vista] || vista;
  const secciones = [['inicio', 'Inicio'], ['entrenos', 'Entrenar'], ['editar', 'Rutina'], persona, ['config', 'Cuenta']];
  const elegida = destino === 'cliente' && activa === 'editar' ? 'clientes' : activa;
  nav.style.setProperty('--i', Math.max(0, secciones.findIndex(([a]) => a === elegida)));
  nav.innerHTML = secciones.map(([a, t]) => {
    const on = a === elegida;
    return `<button data-a="${a}" class="${on ? 'on' : ''}" ${on ? 'aria-current="page"' : ''}>
      <svg viewBox="0 0 24 24" aria-hidden="true">${ICONOS[a] || ICONOS.personas}</svg><span>${t}</span></button>`;
  }).join('');
}

// sugiere el día que sigue al último entrenado
function siguiente() {
  const src = asignada()?.dias.some(d => conNombre(d).length) ? 'asignada' : 'mia';
  const dias = (src === 'asignada' ? asignada() : rutina).dias;
  const ultimo = historial.find(h => dias.some(d => d.id === h.diaId));
  const desde = ultimo ? dias.findIndex(d => d.id === ultimo.diaId) + 1 : 0;
  // el primer día con ejercicios a partir del último entrenado
  const i = dias.map((_, k) => (desde + k) % dias.length).find(k => conNombre(dias[k]).length);
  return i === undefined ? undefined : { src, i, dia: dias[i] };
}
function semanaActual() {
  const lunes = new Date(); lunes.setHours(0, 0, 0, 0); lunes.setDate(lunes.getDate() - (lunes.getDay() + 6) % 7);
  return ['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((letra, k) => {
    const d = new Date(lunes); d.setDate(d.getDate() + k);
    const sesion = historial.find(h => new Date(h.inicio).toDateString() === d.toDateString()), hecho = !!sesion;
    return `<div class="${hecho ? 'hecho' : ''} ${d.toDateString() === new Date().toDateString() ? 'hoy' : ''}"><span>${letra}</span><i>${hecho ? '✓' : d.getDate()}</i>${hecho ? `<small>${esc(sesion.dia)}</small>` : ''}</div>`;
  }).join('');
}

const SPLITS = ['Push', 'Pull', 'Piernas', 'Cardio'];

/* ---------- vistas ---------- */
const vistas = {
  acceso: () => {
    const cuenta = nubeLista(), aparte = cuenta && (modo === 'olvido' || modo === 'nueva'), registro = !cuenta || modo === 'registro';
    const subtitulo = modo === 'olvido' && cuenta ? 'Recuperar contraseña' : modo === 'nueva' && cuenta ? 'Nueva contraseña' : 'Tu momento es ahora';
    const boton = !cuenta ? 'Empezar' : modo === 'registro' ? 'Crear cuenta' : modo === 'olvido' ? 'Enviar enlace' : modo === 'nueva' ? 'Guardar contraseña' : 'Entrar';
    return `<div class="acceso"><div class="portada">${logo()}</div><h1 class="marca">Now<span>Fit</span></h1><p class="sobre">${subtitulo}</p>
    ${cuenta && !aparte ? `<div class="semanas dos"><button data-a="modo-entrar" class="${modo === 'entrar' ? 'on' : ''}">Iniciar sesión</button>
      <button data-a="modo-registro" class="${modo === 'registro' ? 'on' : ''}">Registrarse</button></div>` : ''}
    <form id="form-cuenta">
      ${registro ? '<label class="campo"><span>Nombre</span><input name="nombre" required maxlength="40" autocomplete="name"></label>' : ''}
      ${cuenta && modo !== 'nueva' ? '<label class="campo"><span>Correo</span><input name="correo" type="email" required autocomplete="email" autocapitalize="off"></label>' : ''}
      ${cuenta && !aparte ? `<label class="campo"><span>Contraseña</span><input name="clave" type="password" required minlength="8" autocomplete="${modo === 'registro' ? 'new-password' : 'current-password'}"></label>` : ''}
      ${cuenta && modo === 'nueva' ? '<label class="campo"><span>Nueva contraseña</span><input name="clave" type="password" required minlength="8" autocomplete="new-password"></label>' : ''}
      ${registro ? `<fieldset class="roles"><legend>Soy</legend>
        <label><input type="radio" name="rol" value="cliente" checked><span>Quiero entrenar</span></label>
        <label><input type="radio" name="rol" value="entrenador"><span>Soy preparador físico</span></label></fieldset>` : ''}
      <p class="aviso" id="aviso-cuenta" role="alert"></p>
      <button class="wide pri" type="submit">${boton}</button>
      ${cuenta && modo === 'entrar' ? '<button type="button" class="enlace" data-a="modo-olvido">Olvidé mi contraseña</button>' : ''}
      ${cuenta && modo === 'olvido' ? '<button type="button" class="enlace" data-a="modo-entrar">Volver</button>' : ''}
    </form>
  </div>`;
  },

  inicio: () => {
    const n = siguiente();
    const hero = actual
      ? `<button class="hero" data-a="seguir"><span class="sobre">En curso</span><b>${esc(actual.dia)}</b><em>Continuar →</em>${logo('fondo')}</button>`
      : n
        ? `<button class="hero" data-a="dia" data-src="${n.src}" data-i="${n.i}"><span class="sobre">${n.src === 'asignada' ? 'Tu preparador · te toca' : 'Te toca'}</span>
            <b>${esc(n.dia.nombre || 'Día ' + (n.i + 1))}</b><span>Ejercicios: ${conNombre(n.dia).length}</span><em>Empezar →</em>${logo('fondo')}</button>`
        : `<button class="hero" data-a="editar"><span class="sobre">Primer paso</span><b>Arma tu rutina</b><em>Crear →</em>${logo('fondo')}</button>`;
    return `<p class="sobre">${fecha(Date.now())} · ${ROLES[usuario.rol]}</p><h1>Hola, ${esc(usuario.nombre.split(' ')[0])}</h1>
      ${hero}
      <div class="semana">${semanaActual()}</div>
      <div class="bento"><div><b>${historial.filter(h => Date.now() - h.inicio < 7 * 864e5).length}</b><span>últimos 7 días</span></div>
        <button data-a="historial"><b>${historial.length}</b><span>${historial.length === 1 ? 'entrenamiento' : 'entrenamientos'} ›</span></button></div>
      <button class="wide" data-a="graficos">Ver mi progreso ›</button>
      ${tarjetaMusculos(historial)}`;
  },

  entrenos: () => volver('Entrenar', 'inicio') + '<h1>Entrenar</h1>' +
    (asignada()?.dias.length ? `<p class="sobre">De tu preparador</p>${listaDias(asignada(), 'asignada')}<p class="sobre seccion">Mi rutina</p>` : '') +
    (rutina.dias.length ? listaDias(rutina, 'mia') : '<button class="wide" data-a="editar">Crear rutina</button>') +
    '<button class="wide" data-a="historial">Historial</button>',

  clientes: () => volver('Preparador', 'inicio') + '<h1>Mis clientes</h1>' + pantallaClientes(),
  cliente: () => pantallaCliente(),

  preparador: () => volver('Conexión', 'inicio') + '<h1>Mi preparador</h1>' + (!nube.cliente ? `
    <label class="campo"><span>Código</span><input id="codigo" maxlength="6" autocapitalize="characters" autocorrect="off" autocomplete="off"></label>
    ${casillaRegistros(false)}
    <p class="aviso" id="aviso-codigo" role="alert"></p>
    <button class="wide pri" data-a="conectar">Conectar</button>` : `
    <section class="card"><h2>${esc(nube.cliente.preparador || 'Conectado')}</h2>
      ${casillaRegistros(nube.cliente.verRegistros)}</section>
    <button class="wide" data-a="desconectar">Desconectar</button>`),

  editar: () => `${volver('Editar', destino === 'cliente' ? 'ficha' : 'inicio')}<h1>${destino === 'cliente' ? 'Rutina de ' + esc(clienteActual().nombre.split(' ')[0]) : 'Mi rutina'}</h1>
    <label class="campo"><span>Nombre de la rutina</span><input data-r="rutina" value="${esc(R().nombre)}" maxlength="40"></label>
    ${R().dias.map((d, i) => filaDia('editar-dia', d, i, `${d.ejercicios.length} ejercicios`)).join('')}
    <button class="wide pri" data-a="nuevo-dia">+ Agregar día</button>`,

  editarDia: () => {
    const d = R().dias[diaEditado];
    return `${volver('Día ' + (diaEditado + 1), 'volver-rutina')}<h1>Editar día</h1>
      <label class="campo"><span>Nombre del día</span><input data-r="dia" value="${esc(d.nombre)}" placeholder="Ej: Push" maxlength="30"></label>
      <div class="splits" role="group" aria-label="Elegir split">${SPLITS.map(n => `<button data-a="split" data-v="${n}" aria-pressed="${d.nombre === n}">${n}</button>`).join('')}</div>
      ${d.ejercicios.map((e, i) => fichaEjercicio(e, i, d.ejercicios.length)).join('')}
      <button class="wide pri" data-a="nuevo-ejercicio">+ Agregar ejercicio</button>
      <button class="wide" data-a="borrar-dia">Borrar este día</button>`;
  },

  sesion: () => pantallaSesion(),
  resumen: () => pantallaResumen(ultimo),
  graficos: () => pantallaGraficos(),

  historial: () => pantallaHistorial(),

  config: () => `${volver('Ajustes', 'inicio')}<h1>Mi cuenta</h1>
    <section class="card"><h2>${esc(usuario.nombre)}</h2><p class="mut">${esc(usuario.correo)}</p><p class="mut">${ROLES[usuario.rol]}</p></section>
    <section class="card"><h2 id="t-apariencia">Apariencia</h2>
      <div class="apariencia" role="group" aria-labelledby="t-apariencia">${[['auto', 'Automático'], ['claro', 'Claro'], ['oscuro', 'Oscuro']].map(([v, t]) =>
        `<button data-a="tema" data-v="${v}" aria-pressed="${temaElegido() === v}">${t}</button>`).join('')}</div></section>
    <section class="card"><h2 id="t-mov">Animaciones</h2>
      <div class="apariencia" role="group" aria-labelledby="t-mov">${[['auto', 'Automáticas'], ['completas', 'Completas'], ['suaves', 'Suaves']].map(([v, t]) =>
        `<button data-a="mov" data-v="${v}" aria-pressed="${movElegido() === v}">${t}</button>`).join('')}</div></section>
    <button class="wide" data-a="salir">${usuario.local ? 'Cambiar de perfil' : 'Cerrar sesión'}</button>`
};
let ultimo = null;   // entrenamiento recién terminado
const render = () => {
  $('#app').innerHTML = vistas[vista](); barraInferior();
  if (vista === 'resumen') animarCifras();
  document.querySelectorAll('.rollo').forEach(r => { r.scrollLeft = r.scrollWidth; });   // muestra lo más reciente
};
// la animación se aplica solo al cambiar de pantalla, no en cada actualización
function animar() {
  const m = $('#app');
  m.classList.remove('entra'); void m.offsetWidth; m.classList.add('entra');
  clearTimeout(m.fin); m.fin = setTimeout(() => m.classList.remove('entra'), 800);   // para que no se repita al redibujar
}
const ORDEN = { inicio: 0, entrenos: 1, historial: 1.5, graficos: 1.6, sesion: 1.8, resumen: 1.9, editar: 2, editarDia: 2.5, clientes: 3, cliente: 3.2, preparador: 3, config: 4 };
const PESTANAS = ['inicio', 'entrenos', 'editar', 'clientes', 'preparador', 'config'];
let origen = null;   // título tocado que se transforma en el título de la pantalla siguiente
const ir = v => {
  const atras = ORDEN[v] < ORDEN[vista];
  const lado = PESTANAS.includes(v) && PESTANAS.includes(vista);
  const desde = origen; origen = null;
  const suave = quieto(), abre = !!desde?.closest?.('.hero') || v === 'sesion' && !atras;
  if (desde?.isConnected && !suave) desde.style.viewTransitionName = 'titulo';
  vista = v;
  const cambiar = () => {
    render(); scrollTo(0, 0); animar();   // las tarjetas entran una tras otra junto con la pantalla
    const t = $('#app h1');
    if (desde && !suave && t) { t.style.viewTransitionName = 'titulo'; t.style.animation = 'none'; }
  };
  if (!document.startViewTransition) return cambiar();
  document.documentElement.dataset.dir = suave ? 'suave' : abre ? 'abrir' : (lado ? 'lado-' : '') + (atras ? 'atras' : 'adelante');
  document.startViewTransition(cambiar).ready.catch(() => {});
};

/* ---------- temporizador: usa la hora de término, así sigue bien al bloquear ---------- */
let fin = load('fin', 0), total = 90, audio, avisado = false;
function descansar(seg, ajuste) { const el = $('#timer'); delete el.dataset.saliendo; el.getAnimations().forEach(a => a.cancel()); total = ajuste ? Math.max(total, seg) : seg; fin = Date.now() + seg * 1000; avisado = false; save('fin', fin); if (!ajuste) $('#timer').classList.add('grande'); tick(); }
function parar() {
  const el = $('#timer');
  fin = 0; save('fin', 0);
  if (el.hidden) { el.classList.remove('grande'); return; }
  el.dataset.saliendo = '1';
  despedir(el, { transform: 'translateY(110%)', opacity: 0 }, () => { delete el.dataset.saliendo; el.classList.remove('grande'); tick(); });
}
function tick() {
  const el = $('#timer');
  if (!fin) { if (!el.dataset.saliendo) el.hidden = true; return; }
  el.hidden = false;
  const r = Math.max(0, Math.ceil((fin - Date.now()) / 1000));
  $('#time').textContent = r ? `${Math.floor(r / 60)}:${String(r % 60).padStart(2, '0')}` : '¡Dale!';
  el.classList.toggle('fin', !r);
  el.style.setProperty('--p', Math.min(1, r / total));
  if (!r && !avisado) {
    avisado = true;
    if (audio) {
      const o = audio.createOscillator();
      o.frequency.value = 880; o.connect(audio.destination);
      o.start(); o.stop(audio.currentTime + 0.5);
    }
  }
}
setInterval(tick, 250);

/* ---------- entrenamiento ---------- */
function empezar(i, src) {
  const d = (src === 'asignada' ? asignada() : rutina).dias[i];
  const validos = d.ejercicios.filter(e => e.nombre.trim());
  if (!validos.length) return avisar('Ese día no tiene ejercicios con nombre.');
  actual = {
    inicio: Date.now(), asignada: src === 'asignada', dia: d.nombre || `Día ${i + 1}`, diaId: d.id,
    ejercicios: validos.map(e => {
      if (esCardio(e)) return { ...e, ...plan(e), comentario: '', series: [{ min: '', ok: false }] };
      const repsMin = Number(e.repsMin) || 8;
      return { ...e, comentario: '', repsMin, repsMax: Math.max(Number(e.repsMax) || 12, repsMin),
        series: Array.from({ length: Math.min(Number(e.series) || 3, 10) }, () => ({ kg: '', reps: '', ok: false })) };
    })
  };
  save('actual', actual); ir('sesion');
}

function marcar(i, j) {
  const e = actual.ejercicios[i], x = e.series[j];
  x.ok = !x.ok;
  if (esCardio(e)) {   // sin descanso: solo completa los minutos
    if (!x.ok) { delete x.rondas; if (esHiit(e)) x.min = ''; }
    else {
      if (!Number(x.min)) x.min = String(minutosPlan(e));
      if (esHiit(e)) x.rondas = plan(e).rondas;
    }
  } else if (x.ok) {
    // si no se escribió nada, se usa el valor de la última vez (el que aparece en gris)
    for (const f of ['kg', 'reps']) {
      const inp = $(`input[data-e="${i}"][data-s="${j}"][data-f="${f}"]`);
      if (!x[f] && inp.placeholder !== '–') x[f] = inp.placeholder.replace(',', '.');
    }
    // en una biserie se pasa directo al siguiente si le queda esa serie
    const sig = actual.ejercicios[i + 1];
    if (e.unir && sig?.series[j] && !sig.series[j].ok) parar();
    else descansar(Number(e.descanso) || 80);
  }
  save('actual', actual);
  const zona = $(`#panel-${i}`);
  zona.innerHTML = panel(e, i);
  if (x.ok) {
    zona.querySelectorAll('.fichas > *')[j]?.classList.add('nuevo');
    zona.querySelectorAll('.paso').forEach(p => rebote(p, { transform: 'translateY(14px)', opacity: 0 }, 320));
  }
  zona.closest('.card').classList.toggle('lista', e.series.every(y => y.ok));
  actualizarBarra();
  const g = grupos(actual.ejercicios)[pasoActual()];
  const completo = g.every(k => actual.ejercicios[k].series.every(y => y.ok));
  document.querySelectorAll('.puntos button')[pasoActual()].classList.toggle('hecho', completo);
  $('#sigue').textContent = proximo(g);
}

// se actualiza sin recrearla para que la barra avance con animación
function actualizarBarra() {
  const t = actual.ejercicios.flatMap(e => e.series), n = t.filter(x => x.ok).length;
  $('.barra span').textContent = `${n} de ${t.length} ${unidad()}`;
  $('.barra i').style.width = `${100 * n / t.length}%`;
}

const unidad = () => actual.ejercicios.every(esCardio) ? 'actividades' : 'series';

// qué viene después del descanso
function proximo(g) {
  const hechas = e => e.series.filter(x => x.ok).length;
  const pendientes = g.map(k => actual.ejercicios[k]).filter(e => e.series.some(x => !x.ok));
  if (pendientes.length) {
    const e = pendientes.reduce((a, b) => hechas(b) < hechas(a) ? b : a);
    return esCardio(e) ? `Sigue: ${e.nombre}` : `Sigue: ${e.nombre} · serie ${e.series.findIndex(x => !x.ok) + 1}`;
  }
  const sig = grupos(actual.ejercicios)[pasoActual() + 1];
  return sig ? `Sigue: ${actual.ejercicios[sig[0]].nombre}` : '¡Era la última serie!';
}

function soloNumeros(v, tipo) {
  if (tipo !== 'kg') return v.replace(/\D/g, '').slice(0, 3);
  const [ent, ...dec] = v.replace(/[^\d.,]/g, '').split(/[.,]/);
  const coma = v.match(/[.,]/)?.[0];
  return ent.slice(0, 4) + (coma ? coma + dec.join('').slice(0, 2) : '');
}

/* ---------- cuenta ---------- */
function entrarComo(u) {
  usuario = u;
  localStorage.setItem('gym2.usuario', JSON.stringify(u));
  parar(); cargarDatos(); render(); animar(); scrollTo(0, 0);
  sincronizar(true);
}
async function enviarAcceso(form) {
  const aviso = $('#aviso-cuenta'), boton = form.querySelector('[type="submit"]');
  const d = Object.fromEntries(new FormData(form));
  if (!nubeLista()) {
    const nombre = d.nombre.trim();
    if (!nombre) { aviso.textContent = 'Escribe tu nombre.'; return; }
    const rol = d.rol === 'entrenador' ? 'entrenador' : 'cliente';
    return entrarComo({ id: 'local-' + rol, local: true, rol, nombre, correo: 'Sin cuenta: datos solo en este teléfono' });
  }
  aviso.textContent = ''; aviso.classList.remove('bien'); boton.disabled = true;
  try {
    if (modo === 'olvido') {
      await supabase('recover', { email: d.correo.trim() });
      aviso.classList.add('bien'); aviso.textContent = 'Revisa tu correo.';
      return;
    }
    if (modo === 'nueva') {
      const u = await supabase('user', { password: d.clave }, recuperacion.token, 'PUT');
      const sesion = { user: u, access_token: recuperacion.token, refresh_token: recuperacion.refresco };
      recuperacion = null; modo = 'entrar';
      return entrarComo(usuarioDesde(sesion));
    }
    const r = modo === 'registro'
      ? await supabase('signup', { email: d.correo.trim(), password: d.clave, data: { nombre: d.nombre.trim(), rol: d.rol } })
      : await supabase('token?grant_type=password', { email: d.correo.trim(), password: d.clave });
    if (r.access_token) entrarComo(usuarioDesde(r));
    else { modo = 'entrar'; render(); $('#aviso-cuenta').classList.add('bien'); $('#aviso-cuenta').textContent = 'Revisa tu correo para confirmar la cuenta.'; }
  } catch (e) { aviso.textContent = mensajeError(e); }
  finally { boton.disabled = false; }
}

/* ---------- acciones ---------- */
const ejercicios = () => R().dias[diaEditado].ejercicios;
const acciones = {
  inicio: () => ir('inicio'), entrenos: () => ir('entrenos'), historial: () => ir('historial'),
  config: () => ir('config'), editar: () => { destino = 'mia'; ir('editar'); }, 'volver-rutina': () => ir('editar'),
  clientes: () => {
    nube = leerNube(); destino = 'mia';
    if (usuario.local && !nube.codigo) { nube.codigo = crearCodigo(); guardarNube(nube); }
    ir('clientes'); sincronizar(true);
  },
  preparador: () => { nube = leerNube(); ir('preparador'); sincronizar(true); },
  ficha: () => { destino = 'mia'; ir('cliente'); },
  'cal-mes': b => {
    const m = new Date(cal.mes), paso = Number(b.dataset.d);
    cal.mes = new Date(m.getFullYear(), m.getMonth() + paso, 1).getTime(); render();
    entrarEnOrden([$('.calendario .rejilla')], paso * 48, 0);
  },
  'cal-dia': b => { cal.dia = b.dataset.d; render(); entrarEnOrden(document.querySelectorAll('.calendario ~ *')); },
  'ver-cliente': b => { clienteSel = b.dataset.id; ir('cliente'); },
  'rutina-cliente': () => {
    if (usuario.local) nube.rutina ||= { nombre: 'Rutina de ' + nube.cliente.nombre, dias: [] };
    else clienteActual().rutina ||= { nombre: 'Rutina de ' + clienteActual().nombre, dias: [] };
    destino = 'cliente'; guardarNube(nube); ir('editar');
  },
  conectar: async () => {
    const codigo = $('#codigo').value.trim().toUpperCase();
    if (!usuario.local) {
      const aviso = $('#aviso-codigo'), ver = $('#ver-registros').checked;
      if (!/^[A-Z2-9]{6}$/.test(codigo)) { aviso.textContent = 'Escribe el código de 6 caracteres.'; return; }
      aviso.textContent = '';
      try {
        const r = await conectarConCodigo(codigo, ver);
        if (r === 'ok') { guardarNube(nube); return ir('preparador'); }
        aviso.textContent = r === 'limite' ? 'Demasiados intentos. Prueba en una hora.' : r === 'no_existe' ? 'Ese código no existe.' : 'No se pudo conectar.';
      } catch { aviso.textContent = 'Sin conexión. Revisa tu internet.'; }
      return;
    }
    if (!nube.codigo || codigo !== nube.codigo) { $('#aviso-codigo').textContent = 'Ese código no existe.'; return; }
    nube.cliente = { nombre: usuario.nombre, verRegistros: $('#ver-registros').checked };
    guardarNube(nube); ir('preparador');
  },
  desconectar: async () => {
    if (!await preguntar('¿Desconectarte de tu preparador?', 'Desconectar', true)) return;
    if (!usuario.local) {
      try { await dejarDePreparador(); } catch { return avisar('Sin conexión. Revisa tu internet.'); }
    }
    nube.cliente = null; nube.rutina = null; nube.registros = []; guardarNube(nube); ir('preparador');
  }, seguir: () => ir('sesion'),
  'modo-entrar': () => { modo = 'entrar'; render(); },
  'modo-registro': () => { modo = 'registro'; render(); },
  'modo-olvido': () => { modo = 'olvido'; render(); },
  salir: async () => {
    if (!await preguntar(...(usuario.local ? ['¿Salir de este perfil? Tus datos quedan guardados.', 'Salir'] : ['¿Cerrar sesión?', 'Cerrar sesión']))) return;
    if (!usuario.local) {
      // lo guardado en la nube se borra del teléfono; si no hay internet se conserva para no perder cambios
      const copiado = await sincronizar(true);
      supabase('logout', {}, usuario.token).catch(() => {});
      if (copiado) for (const k of Object.keys(localStorage)) if (k.startsWith(prefijo())) localStorage.removeItem(k);
    }
    usuario = null; localStorage.removeItem('gym2.usuario'); modo = 'entrar';
    parar(); cargarDatos(); render(); animar(); scrollTo(0, 0);
  },
  'editar-dia': b => { diaEditado = Number(b.dataset.i); ir('editarDia'); },
  split: b => {
    const d = R().dias[diaEditado];
    d.nombre = b.dataset.v;
    if (d.nombre === 'Cardio') d.ejercicios.filter(e => !e.nombre.trim()).forEach(e => hacerCardio(e));
    guardarRutina(); render();
  },
  'nuevo-dia': () => {
    R().dias.push({ id: nuevoId(), nombre: '', ejercicios: [] });
    guardarRutina(); diaEditado = R().dias.length - 1; ir('editarDia');
  },
  'borrar-dia': async () => {
    if (!await preguntar('¿Borrar este día y sus ejercicios?', 'Borrar día', true)) return;
    R().dias.splice(diaEditado, 1); guardarRutina(); ir('editar');
  },
  'nuevo-ejercicio': () => {
    const nuevo = { id: nuevoId(), nombre: '', series: 3, repsMin: 8, repsMax: 12, descanso: 90, nota: '', video: '', unir: false };
    if (R().dias[diaEditado].nombre === 'Cardio') hacerCardio(nuevo);
    ejercicios().push(nuevo);
    guardarRutina(); render();
    const nueva = [...document.querySelectorAll('#app .card')].pop();
    nueva.classList.add('aparece');
    nueva.scrollIntoView({ behavior: quieto() ? 'auto' : 'smooth', block: 'center' });
  },
  tipo: b => {
    const i = Number(b.dataset.i), es = ejercicios(), e = es[i];
    if (esCardio(e) === (b.dataset.v === 'cardio')) return;
    if (b.dataset.v === 'cardio') { hacerCardio(e); if (i) es[i - 1].unir = false; }
    else { delete e.tipo; e.nombre = ''; }
    guardarRutina(); render();
  },
  actividad: b => { hacerCardio(ejercicios()[b.dataset.i], b.dataset.v); guardarRutina(); render(); },
  intervalos: b => intervalos(Number(b.dataset.e)),
  quitar: async b => {
    const i = Number(b.dataset.i), es = ejercicios();
    if (es[i].nombre && !await preguntar(`¿Quitar "${es[i].nombre}"?`, 'Quitar', true)) return;
    // si era el último de una biserie, el anterior deja de estar unido
    await despedida(b.closest('.card'), { transform: 'translateX(-40px)', opacity: 0 });
    if (i && !es[i].unir) es[i - 1].unir = false;
    es.splice(i, 1); guardarRutina(); render();
  },
  subir: b => {
    const i = Number(b.dataset.i), es = ejercicios();
    [es[i - 1], es[i]] = [es[i], es[i - 1]];
    es.forEach(e => { e.unir = false; });   // al reordenar hay que volver a marcar las biseries
    guardarRutina(); render();
  },
  dia: async b => {
    if (actual && !await preguntar('Hay un entrenamiento en curso. ¿Descartarlo y empezar otro?', 'Empezar otro', true)) return;
    empezar(Number(b.dataset.i), b.dataset.src);
  },
  ok: b => marcar(Number(b.dataset.e), Number(b.dataset.s)),
  video: reproducir,
  terminar: async () => {
    if (!actual.ejercicios.some(e => e.series.some(x => x.ok))) return avisar('Completa al menos una serie antes de terminar.');
    if (!await preguntar('¿Terminar y guardar el entrenamiento?', 'Terminar')) return;
    actual.termino = Date.now();
    actual.records = recordsDe(actual, historial);
    historial.unshift(actual); save('historial', historial);
    nube = leerNube();
    if (usuario.local) { if (actual.asignada && nube.cliente?.verRegistros) { nube.registros.unshift(actual); guardarNube(nube); } }
    else entrenamientoTerminado(actual);
    ultimo = actual; actual = null; save('actual', null); parar(); ir('resumen');
  },
  descartar: async () => {
    if (!await preguntar('¿Descartar este entrenamiento?', 'Descartar', true)) return;
    actual = null; save('actual', null); parar(); ir('entrenos');
  },
  graficos: () => ir('graficos'),
  paso: b => irPaso(Number(b.dataset.i)),
  ajustar: b => {
    const { e, s: serie, f, d } = b.dataset, x = actual.ejercicios[e].series[serie];
    const entrada = $(`input[data-e="${e}"][data-s="${serie}"][data-f="${f}"]`);
    const valor = Math.max(0, +((Number(String(x[f] || entrada.placeholder).replace(',', '.')) || 0) + Number(d)).toFixed(2));
    x[f] = String(valor); entrada.value = kilos(x[f]); save('actual', actual);
    rebote(entrada, { transform: `translateY(${d > 0 ? 12 : -12}px)`, opacity: .2 });
  },
  imagen: () => vistaHistoria(historiaSesion(ultimo)),
  historia: b => vistaHistoria(historiaSesion(historial[Number(b.dataset.i)])),
  'historia-semana': () => {
    if (!deLaSemana(historial).length) return avisar('No tienes entrenamientos en los últimos 7 días.');
    vistaHistoria(historiaSemana());
  },
  't-min': () => despedir($('#timer'), { transform: 'translateY(60%)', opacity: 0 }, () => $('#timer').classList.remove('grande')),
  borrar: async b => {
    if (!await preguntar('¿Borrar este entrenamiento?', 'Borrar', true)) return;
    await despedida(b.closest('.card'), { transform: 'translateX(-40px)', opacity: 0 });
    const [fuera] = historial.splice(Number(b.dataset.i), 1); save('historial', historial);
    nube = leerNube(); nube.registros = nube.registros.filter(s => s.inicio !== fuera.inicio); guardarNube(nube);
    entrenamientoBorrado(fuera.inicio);
    render();
  },
  't-menos': () => descansar(Math.max(0, (fin - Date.now()) / 1000 - 15), true),
  't-mas': () => descansar(Math.max(0, (fin - Date.now()) / 1000) + 15, true),
  't-fin': parar,
  mov: b => {
    try { localStorage.setItem('gym2.mov', b.dataset.v); } catch {}
    aplicarMovimiento(); render();
  },
  tema: b => {
    try { localStorage.setItem('gym2.tema', b.dataset.v); } catch {}
    const cambiarTema = () => { aplicarTema(); render(); };
    if (!document.startViewTransition || quieto()) return cambiarTema();
    document.documentElement.dataset.dir = 'tema';
    document.startViewTransition(cambiarTema).ready.catch(() => {});
  }
};

document.addEventListener('click', ev => {
  if (ev.target.closest('#timer:not(.grande) .reloj')) $('#timer').classList.add('grande');
  const b = ev.target.closest('[data-a]');
  if (!b) return;
  if (['dia', 'editar-dia', 'seguir'].includes(b.dataset.a)) origen = b.querySelector('b');
  // iOS solo permite sonido si el audio se activa con un toque
  const AC = window.AudioContext || window.webkitAudioContext;
  if (AC) { audio ??= new AC(); audio.resume(); }
  if (Object.hasOwn(acciones, b.dataset.a)) acciones[b.dataset.a](b);
});

document.addEventListener('input', ev => {
  const el = ev.target, d = el.dataset;
  if (d.c !== undefined) {         // comentario del ejercicio
    actual.ejercicios[d.c].comentario = el.value; save('actual', actual);
  } else if (d.f) {                // kg y reps durante el entrenamiento
    const v = soloNumeros(el.value, d.f);
    if (v !== el.value) el.value = v;
    actual.ejercicios[d.e].series[d.s][d.f] = v.replace(',', '.'); save('actual', actual);
  } else if (d.r && el.type !== 'checkbox') {   // editor de rutina
    if (d.r === 'rutina') R().nombre = el.value;
    else if (d.r === 'dia') R().dias[diaEditado].nombre = el.value;
    else {
      if (['series', 'repsMin', 'repsMax', 'descanso', 'minutos', 'rondas', 'trabajo', 'pausa'].includes(d.r)) el.value = soloNumeros(el.value, d.r);
      ejercicios()[d.i][d.r] = el.value;
      if (d.r === 'nombre') $(`#auto-${d.i}`).textContent = etiquetaAuto(el.value);
      if (d.r === 'video') $(`#aviso-${d.i}`).textContent = el.value && !idYouTube(el.value) ? 'Ese enlace no parece un video de YouTube.' : '';
    }
    guardarRutina();
  }
});
document.addEventListener('submit', ev => { ev.preventDefault(); enviarAcceso(ev.target); });
document.addEventListener('change', ev => {
  // al quitar el permiso se borra lo que ya se había compartido
  if (ev.target.id === 'ver-registros' && nube.cliente) {
    nube.cliente.verRegistros = ev.target.checked;
    if (!ev.target.checked) nube.registros = [];
    guardarNube(nube);
    if (!usuario.local) permitirRegistros(ev.target.checked).catch(() => avisar('No se pudo guardar. Revisa tu internet.'));
  }
  if (ev.target.dataset.r === 'unir') { ejercicios()[ev.target.dataset.i].unir = ev.target.checked; guardarRutina(); }
});

navigator.storage?.persist?.();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
render(); animar(); tick(); sincronizar(true);
if (avisoInicial) $('#aviso-cuenta').textContent = avisoInicial;
