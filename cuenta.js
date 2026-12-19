'use strict';
/* Inicio de sesión y registro con Supabase Auth, usando su API directamente (sin librerías).
   Las contraseñas solo se envían a Supabase: no se guardan en el teléfono. */
const ROLES = { entrenador: 'Preparador físico', cliente: 'Deportista' };
const nubeLista = () => Boolean(SUPABASE_URL && SUPABASE_KEY);

async function supabase(ruta, cuerpo, token, metodo = 'POST') {
  const r = await fetch(`${SUPABASE_URL}/auth/v1/${ruta}`, {
    method: metodo,
    headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: JSON.stringify(cuerpo || {})
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error_code || d.code || String(r.status));
  return d;
}

const ERRORES = {
  invalid_credentials: 'Correo o contraseña incorrectos.',
  email_not_confirmed: 'Falta confirmar tu correo. Revisa tu bandeja de entrada.',
  user_already_exists: 'Ya existe una cuenta con ese correo.',
  weak_password: 'La contraseña es muy débil.',
  over_email_send_rate_limit: 'Se enviaron demasiados correos. Intenta más tarde.',
  over_request_rate_limit: 'Demasiados intentos. Intenta más tarde.',
  same_password: 'Elige una contraseña distinta a la anterior.',
  bad_jwt: 'El enlace venció. Pide otro.',
  session_not_found: 'El enlace venció. Pide otro.',
  validation_failed: 'Escribe un correo válido.'
};
const mensajeError = e => e instanceof TypeError ? 'Sin conexión. Revisa tu internet.' : ERRORES[e.message] || 'No se pudo completar. Intenta de nuevo.';

const usuarioDesde = d => ({
  id: d.user.id, correo: d.user.email, nombre: d.user.user_metadata?.nombre || d.user.email.split('@')[0],
  rol: d.user.user_metadata?.rol === 'entrenador' ? 'entrenador' : 'cliente',
  token: d.access_token, refresco: d.refresh_token
});
