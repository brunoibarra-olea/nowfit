'use strict';
/* Marca NowFit: un disco de pesa atravesado por un rayo. Los íconos se generan con herramientas/icono.py */
const RAYO = 'M60 6 25 56H46L38 94 76 41H54L68 6Z';
const CORTE = 'M58.5 0 18 61H39L29 101 84 36H61L76 0Z';
const DISCO = 'M50 13a37 37 0 1 1 0 74a37 37 0 1 1 0-74ZM50 27a23 23 0 1 0 0 46a23 23 0 1 0 0-46Z';
const logo = (clase = '') => `<svg class="logo ${clase}" viewBox="0 0 100 100" aria-hidden="true"><path d="${DISCO}" mask="url(#corte)"/><path d="${RAYO}"/></svg>`;
function dibujarLogo(g, x, y, lado, color = '#fff') {
  const c = document.createElement('canvas'); c.width = c.height = lado;
  const h = c.getContext('2d'); h.scale(lado / 100, lado / 100); h.fillStyle = color;
  h.fill(new Path2D(DISCO), 'evenodd');
  h.globalCompositeOperation = 'destination-out'; h.fill(new Path2D(CORTE));
  h.globalCompositeOperation = 'source-over'; h.fill(new Path2D(RAYO));
  g.drawImage(c, x, y);
}
