'use strict';
/* Imágenes verticales (1080×1920) para subir como historia a Instagram. No incluyen nombre ni comentarios. */
function lienzoHistoria(etiqueta, titulo, subtitulo, cifras, sesiones, lineas) {
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1920;
  const g = c.getContext('2d');
  const fondo = g.createLinearGradient(0, 0, 1080, 1920);
  fondo.addColorStop(0, '#12337a'); fondo.addColorStop(.55, '#0a1f44'); fondo.addColorStop(1, '#061430');
  g.fillStyle = fondo; g.fillRect(0, 0, 1080, 1920);
  const escribir = (t, x, y, tam, { color = '#fff', peso = 700, ancho = 920, centro = false, cursiva = true } = {}) => {
    g.fillStyle = color; g.textAlign = centro ? 'center' : 'left';
    const css = getComputedStyle(document.documentElement);
    g.font = `${peso} ${tam}px ${css.getPropertyValue(cursiva ? '--titulo' : '--texto')}`;
    g.fillText(t, x, y, ancho);
  };
  const caja = (x, y, w, h) => { g.fillStyle = '#ffffff24'; g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, 36) : g.rect(x, y, w, h); g.fill(); };

  // Instagram tapa los bordes de arriba y abajo: el contenido queda entre 220 y 1700
  dibujarLogo(g, 790, 190, 190);
  escribir('NOWFIT', 80, 270, 62);
  escribir(etiqueta.toUpperCase(), 80, 390, 46, { color: '#c6f432', peso: 700 });
  escribir(titulo, 80, 520, 150);
  escribir(subtitulo, 80, 590, 46, { color: '#ffffffcc', peso: 600 });
  cifras.forEach(([valor, nombre], i) => {
    const x = 80 + (i % 2) * 470, y = 640 + Math.floor(i / 2) * 210;
    caja(x, y, 450, 190);
    escribir(String(valor), x + 40, y + 112, 110, { ancho: 370 });
    escribir(nombre, x + 40, y + 162, 38, { color: '#ffffffcc', peso: 600, cursiva: false });
  });

  const total = {};
  for (const s of sesiones) for (const e of s.ejercicios) for (const m of musculosDe(e)) total[m] = (total[m] || 0) + hechasDe(e).length;
  // solo cardio: no hay músculos que mostrar, así que las actividades van al centro
  if (!Object.values(total).some(n => n)) {
    lineas.slice(0, 5).forEach((t, i) => escribir(t, 540, 1180 + i * 100, 60, { centro: true }));
    return c;
  }
  g.fillStyle = '#061430cc'; g.beginPath(); g.roundRect ? g.roundRect(150, 1065, 780, 510, 44) : g.rect(150, 1065, 780, 510); g.fill();
  dibujarCuerpo(g, total, 'frente', 290, 1080, 480);
  dibujarCuerpo(g, total, 'dorso', 562, 1080, 480);
  const trabajados = Object.entries(total).filter(([, n]) => n).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([m]) => MUSCULOS[m]);
  escribir(trabajados.join(' · '), 540, 1615, 46, { centro: true });
  lineas.slice(0, 2).forEach((t, i) => escribir(t, 540, 1680 + i * 52, 40, { color: '#ffffffdd', peso: 600, centro: true }));
  return c;
}

const historiaSesion = s => {
  const records = (s.records || []).map(r => `Récord · ${r.nombre}: ${kilos(r.kg)} kg`);
  const cardio = s.ejercicios.filter(e => esCardio(e) && hechasDe(e).length).map(e => `${e.nombre}: ${hechasDe(e).reduce((t, x) => t + numero(x.min), 0)} min`);
  const cifras = !seriesDe(s) ? [[cardioDe(s), 'min de cardio'], [actividadesDe(s), actividadesDe(s) === 1 ? 'actividad' : 'actividades']]
    : [[s.termino ? minutosDe(s) : s.ejercicios.filter(e => hechasDe(e).length).length, s.termino ? 'minutos' : 'ejercicios'], [seriesDe(s), seriesDe(s) === 1 ? 'serie' : 'series'],
      [Math.round(volumenDe(s)).toLocaleString('es-CL'), 'kg totales'], cardioDe(s) ? [cardioDe(s), 'min de cardio'] : [s.records?.length || 0, 'récords']];
  return lienzoHistoria('Entrenamiento completado', s.dia,
    new Date(s.inicio).toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long' }), cifras, [s], [...cardio, ...records]);
};

function historiaSemana() {
  const semana = deLaSemana(historial);
  const dias = new Set(semana.map(s => new Date(s.inicio).toDateString())).size;
  const series = semana.reduce((t, s) => t + seriesDe(s), 0), cardio = semana.reduce((t, s) => t + cardioDe(s), 0);
  const activos = [dias, dias === 1 ? 'día activo' : 'días activos'];
  const cifras = [[semana.length, semana.length === 1 ? 'entrenamiento' : 'entrenamientos'],
    ...(series ? [[series, 'series'], [Math.round(semana.reduce((t, s) => t + volumenDe(s), 0)).toLocaleString('es-CL'), 'kg totales']] : []),
    ...(cardio ? [[cardio, 'min de cardio']] : [])];
  if (cifras.length < 4) cifras.push(activos);
  return lienzoHistoria('Resumen', 'Mi semana', 'Últimos 7 días', cifras, semana, []);
}

// muestra la imagen antes de compartirla; el toque en "Compartir" es el que autoriza al teléfono
function vistaHistoria(lienzo) {
  const datos = lienzo.toDataURL('image/png');
  const bytes = Uint8Array.from(atob(datos.split(',')[1]), x => x.charCodeAt(0));
  const d = document.createElement('dialog');
  d.className = 'hoja historia';
  d.innerHTML = `<img alt="Vista previa de tu historia" src="${datos}">
    <button type="button" class="wide pri">Compartir</button><button type="button" class="wide con-icono">${INSTAGRAM} Abrir Instagram</button>
    <button type="button" class="wide">Cerrar</button>`;
  const cerrar = () => despedir(d, { transform: 'translateY(100%)' }, () => { d.close(); d.remove(); }, 180);
  const [compartir, abrir, salir] = d.querySelectorAll('button');
  // una web no puede entregarle la imagen a Instagram; solo abrir su cámara de historias
  abrir.addEventListener('click', () => {
    location.href = 'instagram://story-camera';
    setTimeout(() => { if (!document.hidden) avisar('No se pudo abrir Instagram.'); }, 2500);
  });
  compartir.addEventListener('click', () => compartirArchivo(new File([bytes], 'nowfit-historia.png', { type: 'image/png' })));
  salir.addEventListener('click', cerrar);
  d.addEventListener('cancel', ev => { ev.preventDefault(); cerrar(); });
  document.body.append(d);
  d.showModal();
}
