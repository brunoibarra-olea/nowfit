'use strict';
/* Videos cortos de YouTube (15 a 70 segundos) para los ejercicios sin enlace propio.
   Se insertan desde YouTube; no se descargan. El orden importa: lo específico va antes. */
const VIDEOS = [
  [/talon|gemelo|pantorrilla|calf/, '6tqRg_tsi3o'],
  [/rumano/, '7j-2w4-P14I'], [/peso muerto|deadlift/, '0XL4cZR2Ink'],
  [/leg curl|curl (femoral|de pierna|nordico)|femoral|isquio/, 'CBCPBnMzsMI'],
  [/leg extension|extension(es)? de (pierna|cuadriceps)|sillon de cuadriceps/, 'J-Y-Z0EU9Ic'],
  [/hip thrust|puente/, 'pF17m_CXfL0'], [/bulgara/, 'K-6DG1hcHzU'], [/zancada|estocada|lunge/, 'Xcfs_3DMKlc'],
  [/prensa|leg press/, 'KdT2g0iSdG0'], [/sentadilla|squat|hack/, 'dS8tjWZGwwc'],
  [/elevacion(es)? de piernas/, '4oYU_1HjbtM'], [/abdom|crunch/, 'JWUyng_c-G0'],
  [/fondos|\bdips?\b/, 'vtEvQ-jHgfU'], [/frances|rompecraneo|copa|tras nuca|katana|sobre la cabeza/, 'EUm95bHsBds'],
  [/tricep|push ?down/, 'OlZnLb3S8pk'], [/face ?pull/, '0Po47vvj9g4'], [/lateral/, 'hgLpdwMtEEs'],
  [/elevacion(es)? frontal/, 'ZLG2Ed8C87A'], [/militar|press (de )?hombro|overhead press/, '8GTjlUPUPKQ'],
  [/jalon|pull ?down/, 'Su1dfZDi0sk'], [/dominada|pull ?up|chin ?up/, 'k-Kp5GJPQNU'], [/remo/, 'qGxSGldH1l8'],
  [/martillo/, 'RHdacbwKbTo'], [/curl|bicep/, 'a9hli15uWiA'],
  [/pec ?deck|contractora/, 'WKfTStqIXrw'], [/apertura/, 'UKwkChzThig'],
  [/inclinad/, 'oTD5g77GgSA'], [/banca|\bpb\b|press (plano|declinado)|bench|press de pecho/, 'YGvgy0C84mo']
];
const videoSugerido = nombre => VIDEOS.find(([r]) => r.test(sinTildes(nombre)))?.[1] ?? '';
