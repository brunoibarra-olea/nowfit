'use strict';
/* Reconoce los músculos a partir del nombre del ejercicio y los dibuja en una silueta. */
const MUSCULOS = {
  pecho: 'Pecho', espalda: 'Espalda', hombro: 'Hombros', biceps: 'Bíceps', triceps: 'Tríceps', abdomen: 'Abdomen',
  cuadriceps: 'Cuádriceps', isquios: 'Isquiotibiales', gluteos: 'Glúteos', gemelos: 'Gemelos'
};
// el orden importa: las reglas específicas van antes que las generales
const REGLAS = [
  [/talon|gemelo|pantorrilla|calf/, ['gemelos']],
  [/peso muerto|deadlift|rumano/, ['isquios', 'gluteos', 'espalda']],
  [/leg curl|curl (femoral|de pierna|nordico)|femoral|isquio/, ['isquios']],
  [/leg extension|extension de (pierna|cuadriceps)|cuadriceps/, ['cuadriceps']],
  [/hip thrust|puente|gluteo|patada de gluteo|abductor/, ['gluteos']],
  [/sentadilla|squat|zancada|estocada|lunge|bulgara|prensa|leg press|hack/, ['cuadriceps', 'gluteos']],
  [/abdom|crunch|plancha|plank|elevacion de piernas/, ['abdomen']],
  [/tricep|push ?down|katana|frances|rompecraneo|copa|press cerrado/, ['triceps']],
  [/bicep|curl|predicador|martillo/, ['biceps']],
  [/lateral|militar|hombro|deltoide|face ?pull|pajaro|arnold|elevacion(es)? frontal/, ['hombro']],
  [/remo|pull ?down|jalon|dominada|pull ?up|pullover|chin ?up|espalda|dorsal/, ['espalda']],
  [/banca|\bpb\b|pec ?deck|apertura|pecho|press (inclinado|declinado|plano)|flexion|bench|fondos|cruce/, ['pecho']]
];
const sinTildes = t => String(t).toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
const detectar = nombre => REGLAS.find(([r]) => r.test(sinTildes(nombre)))?.[1] ?? [];
const musculosDe = e => e.tipo === 'cardio' ? [] : MUSCULOS[e.musculo] ? [e.musculo] : detectar(e.nombre);
const etiquetaAuto = nombre => 'Automático: ' + (detectar(nombre).map(m => MUSCULOS[m]).join(', ') || 'sin detectar');

// series completadas por músculo en los últimos 7 días
function seriesSemana(historial) {
  const total = {};
  let sin = 0;
  for (const s of historial.filter(h => Date.now() - h.inicio < 7 * 864e5)) {
    for (const e of s.ejercicios) {
      if (e.tipo === 'cardio') continue;
      const n = e.series.filter(x => x.ok).length, ms = musculosDe(e);
      if (!n) continue;
      if (!ms.length) sin += n;
      for (const m of ms) total[m] = (total[m] || 0) + n;
    }
  }
  return { total, sin };
}

// figura anatómica: se dibuja la mitad izquierda y se refleja (el centro es x = 120)
const SILUETA = 'M120 8C106 8 98 19 98 34C95 34 95 41 97 47C98 50 100 50 101 49C103 55 105 58 107 61L107 76C101 83 90 87 78 92C64 94 56 108 56 126C55 142 55 154 52 166C50 174 47 180 46 186C38 204 36 228 31 260C27 265 21 273 15 284C13 288 17 290 20 287L27 279C24 290 21 300 21 307C21 311 25 312 27 308L31 297C29 305 28 312 29 315C31 318 34 317 35 313L39 299C38 306 37 311 39 313C41 315 44 314 45 310L48 292C51 282 49 270 45 262C52 246 62 220 66 200C68 192 68 186 68 180C73 166 77 148 79 132C81 148 84 164 86 188C86 204 81 220 78 236C74 252 73 276 77 302C80 322 86 338 87 348C88 356 86 362 85 368C81 382 81 398 85 414C89 432 96 448 97 462C96 472 90 480 84 488C80 494 86 497 92 495C94 498 99 498 101 495C104 498 109 497 111 493C112 482 108 472 108 462C109 444 112 424 113 408C114 392 113 378 110 366C108 358 110 352 111 346C114 320 118 292 120 264';
const CABEZA = 'M120 13C108 13 103 23 103 35C103 50 110 62 120 65';
// [músculo, trazo]: sin músculo = parte de la figura que nunca se pinta
const FRENTE = [
  ['', 'M108 63C110 74 114 82 119 90V94C112 87 107 77 105 67Z'],
  ['', 'M106 72L110 83L101 86C104 82 106 77 106 72Z'],
  ['espalda', 'M104 78C100 84 92 88 83 90C90 93 100 92 109 90C107 86 105 82 104 78Z'],
  ['hombro', 'M92 94C78 91 63 98 59 113C56 123 56 133 58 142C63 131 70 125 77 120C86 113 92 105 92 94Z'],
  ['pecho', 'M118 96C110 94 100 94 95 96C94 107 89 116 80 125C82 135 90 142 100 142C108 142 115 139 118 135Z'],
  ['biceps', 'M77 126C68 130 62 138 59 150C56 161 56 170 58 179C65 173 72 163 75 151C78 141 79 133 77 126Z'],
  ['triceps', 'M56 145C53 155 51 166 52 175C54 169 56 159 58 148Z'],
  ['triceps', 'M80 134C80 146 77 158 71 171C75 169 79 159 81 149Z'],
  ['', 'M51 181C45 191 40 209 37 232C43 219 52 205 57 191C58 185 55 182 51 181Z'],
  ['', 'M64 183C62 199 54 219 45 245L42 256C43 237 48 215 58 191C60 187 62 184 64 183Z'],
  ['', 'M56 196C51 214 45 236 39 259L35 258C36 240 41 224 48 210Z'],
  ['', 'M82 135C86 141 92 145 97 147L95 151C89 149 85 145 83 141Z'],
  ['', 'M84 147C88 152 93 155 98 157L96 161C91 159 87 156 85 152Z'],
  ['abdomen', 'M103 147C108 144 114 144 118 145V159C113 160 106 160 101 159C101 154 101 150 103 147Z'],
  ['abdomen', 'M101 163C106 162 113 162 118 163V177C112 178 106 178 100 177Z'],
  ['abdomen', 'M100 181C106 180 113 180 118 181V195C112 196 105 196 100 195Z'],
  ['abdomen', 'M100 199H118V248C110 236 102 219 100 199Z'],
  ['abdomen', 'M86 164C90 167 95 169 97 170C96 185 96 203 100 218C96 222 90 225 86 229C90 213 91 199 89 187C88 177 87 169 86 164Z'],
  ['cuadriceps', 'M84 234C80 245 77 258 79 273C84 262 90 249 92 237C89 233 86 232 84 234Z'],
  ['cuadriceps', 'M89 232C94 251 102 274 108 296C111 310 112 324 110 338H107C108 318 104 299 98 281C92 263 88 246 86 234Z'],
  ['cuadriceps', 'M94 250C100 264 103 282 101 300C100 316 97 330 95 340C90 324 87 302 87 284C87 270 90 258 94 250Z'],
  ['cuadriceps', 'M83 264C77 282 76 307 82 327C85 337 89 342 92 344C90 325 85 307 84 291C84 280 84 271 83 264Z'],
  ['cuadriceps', 'M105 313C110 325 110 339 106 346C102 350 98 346 99 339C102 330 104 322 105 313Z'],
  ['', 'M112 263C115 266 118 270 119 272C117 290 113 304 112 300C108 288 104 272 101 260Z'],
  ['', 'M92 351C98 349 101 357 99 363C96 368 90 366 89 360C89 355 90 352 92 351Z'],
  ['gemelos', 'M87 373C82 389 82 404 89 424C91 408 92 390 90 375Z'],
  ['', 'M95 371C101 385 103 404 101 428L100 458H97C97 430 93 400 93 386Z'],
  ['gemelos', 'M108 373C112 387 112 402 107 420C104 408 104 389 108 373Z']
];
const DORSO = [
  ['espalda', 'M118 62C114 71 108 81 92 90C100 96 108 105 112 117C115 129 118 143 118 157Z'],
  ['hombro', 'M88 94C76 91 63 98 59 113C56 123 56 133 58 142C66 129 76 121 92 113C93 106 92 99 88 94Z'],
  ['espalda', 'M96 101C103 108 109 116 111 126C102 130 92 128 83 122C87 116 93 109 96 101Z'],
  ['espalda', 'M82 129C90 135 102 137 113 131C115 147 116 160 116 172C108 184 102 196 98 208C92 194 88 182 87 170C85 156 83 142 82 129Z'],
  ['espalda', 'M117 166V232C110 228 102 222 99 214C102 200 108 182 117 166Z'],
  ['abdomen', 'M87 182C91 192 95 204 96 214C92 218 88 224 85 230C87 214 88 198 87 182Z'],
  ['triceps', 'M78 124C80 138 77 156 70 172C66 166 66 150 70 140C72 132 75 127 78 124Z'],
  ['triceps', 'M66 133C60 141 56 156 55 173C58 169 62 161 64 153C66 145 66 139 66 133Z'],
  ['', 'M52 182C46 194 40 214 37 238C44 222 52 205 57 190Z'],
  ['', 'M63 184C60 204 52 227 42 251C44 229 52 206 60 188Z'],
  ['gluteos', 'M118 236C110 226 94 226 86 238C80 250 80 266 88 276C98 286 113 280 118 268Z'],
  ['isquios', 'M86 283C90 289 97 291 101 287C102 307 99 328 95 346C89 334 83 310 86 283Z'],
  ['isquios', 'M105 287C110 289 115 283 118 277C117 300 112 324 107 346C104 330 103 309 105 287Z'],
  ['', 'M80 277C78 297 80 318 85 333C83 313 83 296 82 281Z'],
  ['gemelos', 'M97 362C88 369 82 385 86 403C89 413 96 415 99 409C101 393 101 375 97 362Z'],
  ['gemelos', 'M103 362C109 369 113 385 111 403C108 413 102 415 100 409C99 393 100 375 103 362Z'],
  ['', 'M89 416C93 421 97 421 99 417V446C95 438 91 428 89 416Z']
];
const intensidad = n => .6 + Math.min(n, 10) / 10 * .4;
const REFLEJO = 'matrix(-1 0 0 1 239.5 0)';
function mapaCuerpo(total) {
  const figura = (trazos, titulo) => {
    const mitad = `<path class="base" d="${SILUETA}"/><path class="base" d="${CABEZA}"/>` + trazos.map(([m, d]) =>
      `<path class="fibra" d="${d}"/>` + (total[m] ? `<path class="activo" d="${d}" style="opacity:${intensidad(total[m])}"/>` : '')).join('');
    return `<figure><svg viewBox="0 0 240 504" aria-hidden="true"><g>${mitad}</g><g transform="${REFLEJO}">${mitad}</g></svg><figcaption>${titulo}</figcaption></figure>`;
  };
  return `<div class="cuerpos" role="img" aria-label="Músculos trabajados: ${Object.keys(total).map(m => MUSCULOS[m]).join(', ') || 'ninguno'}">${figura(FRENTE, 'Frente')}${figura(DORSO, 'Espalda')}</div>`;
}
// la misma figura en un lienzo, para las historias
function dibujarCuerpo(g, total, vista, x, y, alto) {
  const trazos = vista === 'frente' ? FRENTE : DORSO;
  for (const reflejo of [false, true]) {
    g.save(); g.translate(x, y); g.scale(alto / 504, alto / 504);
    if (reflejo) g.transform(-1, 0, 0, 1, 239.5, 0);
    g.lineWidth = 1.4; g.lineJoin = 'round'; g.strokeStyle = '#3b3a3f';
    for (const d of [SILUETA, CABEZA]) { const p = new Path2D(d); g.fillStyle = '#fff'; g.fill(p); g.stroke(p); }
    for (const [m, d] of trazos) {
      const p = new Path2D(d);
      g.fillStyle = '#48474b'; g.fill(p);
      if (total[m]) { g.globalAlpha = intensidad(total[m]); g.fillStyle = '#c6f432'; g.fill(p); g.globalAlpha = 1; }
    }
    g.restore();
  }
}
function tarjetaMusculos(historial, titulo = 'Músculos de la semana') {
  const { total, sin } = seriesSemana(historial);
  const lista = Object.entries(total).sort((a, b) => b[1] - a[1]).map(([m, n]) => `<span>${MUSCULOS[m]} <b>${n}</b></span>`).join('');
  return `<section class="card musculos"><h2>${titulo}</h2>${mapaCuerpo(total)}
    <div class="etiquetas">${lista}</div>
    ${sin ? `<p class="mut">Series sin músculo: ${sin}</p>` : ''}</section>`;
}
