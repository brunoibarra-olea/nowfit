'use strict';
/* Conexión preparador ↔ cliente. SIN CUENTAS funciona solo entre los perfiles de
   este mismo teléfono. Al activar Supabase, leerNube/guardarNube pasan a ser tablas con permisos. */
// con cuenta, la copia de la conexión es de esa persona; sin cuenta, de este teléfono
const claveNube = () => usuario && !usuario.local ? prefijo() + 'nube' : 'gym2.local.nube';
const leerNube = () => {
  const base = { codigo: '', cliente: null, rutina: null, registros: [], clientes: [] };
  try { return { ...base, ...JSON.parse(localStorage.getItem(claveNube())) }; } catch { return base; }
};
const guardarNube = n => { try { localStorage.setItem(claveNube(), JSON.stringify(n)); } catch {} };
const crearCodigo = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), b => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32]).join('');
