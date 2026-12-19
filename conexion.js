'use strict';
/* Conexión preparador ↔ cliente. SIN CUENTAS funciona solo entre los perfiles de
   este mismo teléfono. Al activar Supabase, leerNube/guardarNube pasan a ser tablas con permisos. */
const leerNube = () => {
  const base = { codigo: '', cliente: null, rutina: null, registros: [] };
  try { return { ...base, ...JSON.parse(localStorage.getItem('gym2.local.nube')) }; } catch { return base; }
};
const guardarNube = n => localStorage.setItem('gym2.local.nube', JSON.stringify(n));
const crearCodigo = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), b => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32]).join('');
