'use strict';
/* Ventanas propias que suben desde abajo, en lugar de los avisos grises del sistema. */
function hoja(mensaje, botones) {
  return new Promise(resolver => {
    const d = document.createElement('dialog');
    d.className = 'hoja';
    const p = document.createElement('p');
    p.textContent = mensaje;
    d.append(p);
    let cerrando = false;
    const cerrar = valor => {
      if (cerrando) return;
      cerrando = true; d.classList.add('cerrando');
      despedir(d, { transform: 'translateY(100%)' }, () => { d.close(); d.remove(); resolver(valor); }, 180);
    };
    for (const [texto, valor, clase] of botones) {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = texto; b.className = 'wide ' + clase;
      b.addEventListener('click', () => cerrar(valor));
      d.append(b);
    }
    d.addEventListener('cancel', ev => { ev.preventDefault(); cerrar(false); });
    d.addEventListener('click', ev => { if (ev.target === d) cerrar(false); });
    document.body.append(d);
    d.showModal();
  });
}
const preguntar = (mensaje, aceptar = 'Aceptar', peligro = false) =>
  hoja(mensaje, [[aceptar, true, peligro ? 'peligro' : 'pri'], ['Cancelar', false, '']]);
const avisar = mensaje => hoja(mensaje, [['Entendido', true, 'pri']]);
