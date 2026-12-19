'use strict';
/* Cardio: se anota en minutos según la actividad. El HIIT trae su propio reloj de intervalos. */
const ACTIVIDADES = ['Caminata', 'Trote', 'Bicicleta', 'Elíptica', 'Escaladora', 'Remo', 'Natación', 'HIIT'];
const esCardio = e => e.tipo === 'cardio';
const esHiit = e => esCardio(e) && e.actividad === 'HIIT';

// valores del plan, con un respaldo si el campo quedó vacío
const plan = e => ({
  minutos: Number(e.minutos) || 20, rondas: Math.min(Number(e.rondas) || 8, 50),
  trabajo: Number(e.trabajo) || 20, pausa: e.pausa === '' || e.pausa == null ? 10 : Number(e.pausa) || 0
});
const duracionHiit = e => { const p = plan(e); return p.rondas * p.trabajo + (p.rondas - 1) * p.pausa; };
const minutosPlan = e => esHiit(e) ? Math.max(1, Math.round(duracionHiit(e) / 60)) : plan(e).minutos;

function hacerCardio(e, actividad = e.actividad || 'Caminata') {
  Object.assign(e, { tipo: 'cardio', actividad, nombre: actividad, unir: false });
  for (const [k, v] of Object.entries(plan(e))) e[k] ??= v;
}

/* ---------- editor ---------- */
const selectorTipo = (e, i) => `<div class="splits tipo" role="group" aria-label="Tipo de ejercicio">${[['fuerza', 'Fuerza'], ['cardio', 'Cardio']].map(([v, t]) =>
  `<button data-a="tipo" data-i="${i}" data-v="${v}" aria-pressed="${esCardio(e) === (v === 'cardio')}">${t}</button>`).join('')}</div>`;

function camposCardio(e, i) {
  const numero = (f, t) => campo(i, f, t, e[f], 'inputmode="numeric"');
  return `<div class="actividades" role="group" aria-label="Actividad">${ACTIVIDADES.map(a =>
    `<button data-a="actividad" data-i="${i}" data-v="${a}" aria-pressed="${e.actividad === a}">${a}</button>`).join('')}</div>
    ${esHiit(e) ? `<div class="tres">${numero('rondas', 'Rondas')}${numero('trabajo', 'Trabajo (s)')}${numero('pausa', 'Descanso (s)')}</div>`
      : numero('minutos', 'Minutos')}`;
}

/* ---------- entrenamiento ---------- */
const resumenPlan = e => {
  const p = plan(e);
  return esHiit(e) ? `<span><b>${p.rondas}</b> rondas</span><span><b>${p.trabajo} s</b> trabajo</span><span><b>${p.pausa} s</b> descanso</span>`
    : `<span><b>${p.minutos}</b> min</span>`;
};
const hechoCardio = (e, x) => `${x.min || '–'} min${x.rondas ? ` · ${x.rondas} rondas` : ''}`;

function tarjetaCardio(e, i, etiqueta) {
  const { s, prev } = anterior(e);
  const antes = prev?.series.find(x => x.ok);
  const video = idYouTube(e.video || '');
  return `<section class="card ${e.series.every(x => x.ok) ? 'lista' : ''}">
    <h2>${etiqueta ? `<span class="tag">${etiqueta}</span>` : ''}${esc(e.nombre)}</h2>
    <p class="meta">${resumenPlan(e)}</p>
    ${e.nota ? `<p class="mut">${esc(e.nota)}</p>` : ''}
    ${s ? `<div class="ultima"><p><b>Última vez</b><span>${fecha(s.inicio)}</span></p><p><span>${esc(hechoCardio(e, antes))}</span></p></div>`
      : ''}
    ${video ? vistaPrevia(video, e.nombre) : ''}
    <div id="panel-${i}">${panelCardio(e, i)}</div>
    ${prev?.comentario ? `<p class="globo">${esc(prev.comentario)}</p>` : ''}
    <textarea data-c="${i}" rows="2" maxlength="300" placeholder="Comentario" aria-label="Comentario de ${esc(e.nombre)}">${esc(e.comentario)}</textarea>
  </section>`;
}

function panelCardio(e, i) {
  const x = e.series[0];
  if (x.ok) return `<div class="fichas"><button class="ok" data-a="ok" data-e="${i}" data-s="0" aria-label="Deshacer">✓ ${esc(hechoCardio(e, x))}</button></div>
    <p class="listo"><svg viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="24" pathLength="1"/><path d="M15 27l8 8 15-17" pathLength="1"/></svg>Cardio completado</p>`;
  if (esHiit(e)) return `<button class="wide pri completar" data-a="intervalos" data-e="${i}">Empezar intervalos</button>
    <button class="wide" data-a="ok" data-e="${i}" data-s="0">Marcar como hecho</button>`;
  const control = `<div class="paso">
    <button data-a="ajustar" data-e="${i}" data-s="0" data-f="min" data-d="-5" aria-label="Restar 5 minutos">−5</button>
    <label><input inputmode="numeric" data-e="${i}" data-s="0" data-f="min" value="${esc(x.min)}" placeholder="${plan(e).minutos}" aria-label="Minutos"><span>min</span></label>
    <button data-a="ajustar" data-e="${i}" data-s="0" data-f="min" data-d="5" aria-label="Sumar 5 minutos">+5</button></div>`;
  return control + `<button class="wide pri completar" data-a="ok" data-e="${i}" data-s="0">Registrar ${esc(e.nombre.toLowerCase())}</button>`;
}

/* ---------- reloj de intervalos ---------- */
function pitido(frecuencia, segundos = .18) {
  if (audio) {
    const o = audio.createOscillator();
    o.frequency.value = frecuencia; o.connect(audio.destination);
    o.start(); o.stop(audio.currentTime + segundos);
  }
  navigator.vibrate?.(segundos * 1000);
}

// se calcula con la hora, así no se atrasa si la app queda un momento en segundo plano
function intervalos(i) {
  parar();
  const e = actual.ejercicios[i], p = plan(e), ciclo = p.trabajo + p.pausa, total = duracionHiit(e);
  let inicio = Date.now() + 5000, pausado = 0, fase = '', pantalla = null;
  const d = document.createElement('dialog');
  d.className = 'intervalos';
  d.innerHTML = `<p class="fase" aria-live="assertive"></p><strong></strong><p class="ronda"></p>
    <button type="button" class="wide pri">Pausar</button><button type="button" class="wide">Terminar</button>`;
  const [titulo, reloj, ronda, pausar, terminar] = d.querySelectorAll('.fase, strong, .ronda, button');
  const transcurrido = () => ((pausado || Date.now()) - inicio) / 1000;
  const completadas = t => t < p.trabajo ? 0 : Math.min(p.rondas, Math.floor((t - p.trabajo) / ciclo) + 1);

  const cerrar = () => {
    clearInterval(paso);
    const t = Math.min(transcurrido(), total), hechas = completadas(t);
    pantalla?.release().catch(() => {});
    d.close(); d.remove();
    if (hechas && actual?.ejercicios[i] === e) {
      Object.assign(e.series[0], { ok: true, rondas: hechas, min: String(Math.max(1, Math.round(t / 60))) });
      save('actual', actual); render();
    }
  };
  const pintar = () => {
    const t = transcurrido();
    if (t >= total) { pitido(1200, .7); return cerrar(); }
    const k = Math.max(0, Math.floor(t / ciclo)), r = t - k * ciclo;
    const ahora = t < 0 ? 'Prepárate' : r < p.trabajo ? '¡Trabaja!' : 'Descansa';
    const quedan = t < 0 ? -t : r < p.trabajo ? p.trabajo - r : ciclo - r;
    reloj.textContent = Math.ceil(quedan);
    titulo.textContent = pausado ? 'En pausa' : ahora;
    ronda.textContent = `Ronda ${k + 1} de ${p.rondas}`;
    if (ahora + k !== fase) {
      if (fase) pitido(ahora === '¡Trabaja!' ? 1000 : 600, .35);
      fase = ahora + k;
      d.dataset.fase = ahora === '¡Trabaja!' ? 'trabajo' : 'pausa';
    }
  };
  pausar.addEventListener('click', () => {
    if (pausado) { inicio += Date.now() - pausado; pausado = 0; } else pausado = Date.now();
    pausar.textContent = pausado ? 'Seguir' : 'Pausar';
    pintar();
  });
  terminar.addEventListener('click', cerrar);
  d.addEventListener('cancel', ev => { ev.preventDefault(); cerrar(); });
  document.body.append(d);
  d.showModal();
  const paso = setInterval(pintar, 200);
  pintar();
  navigator.wakeLock?.request('screen').then(w => { pantalla = w; }).catch(() => {});   // que no se apague la pantalla
}
