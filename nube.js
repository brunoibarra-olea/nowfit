'use strict';
/* Sincronización con Supabase. La app sigue guardando todo en el teléfono (así funciona sin internet)
   y copia a la nube lo que cambia. Quién puede ver qué lo decide la base de datos (supabase/esquema.sql),
   no este archivo. Todo lo que llega de otra persona se limpia antes de usarse. */
const enNube = () => nubeLista() && Boolean(usuario) && !usuario.local;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/* ---------- conexión ---------- */
let renovando = null;
function renovar() {
  renovando ||= supabase('token?grant_type=refresh_token', { refresh_token: usuario.refresco })
    .then(d => {
      usuario.token = d.access_token; usuario.refresco = d.refresh_token;
      localStorage.setItem('gym2.usuario', JSON.stringify(usuario));
      return true;
    })
    .catch(() => false)
    .finally(() => { renovando = null; });
  return renovando;
}
async function api(ruta, { metodo = 'GET', cuerpo, preferir } = {}, otraVez = true) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${ruta}`, {
    method: metodo,
    headers: {
      apikey: SUPABASE_KEY, Authorization: `Bearer ${usuario.token}`,
      ...(cuerpo !== undefined && { 'Content-Type': 'application/json' }), ...(preferir && { Prefer: preferir })
    },
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo)
  });
  if (r.status === 401 && otraVez && await renovar()) return api(ruta, { metodo, cuerpo, preferir }, false);
  if (!r.ok) throw new Error(String(r.status));
  return r.json().catch(() => null);
}

/* ---------- limpieza de lo que llega de la nube ---------- */
const prim = (v, n = 80) => typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'string' ? v.slice(0, n) : '';
const lista = (v, n) => Array.isArray(v) ? v.slice(0, n) : [];
const objeto = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
const CAMPOS_EJERCICIO = ['id', 'nombre', 'series', 'repsMin', 'repsMax', 'descanso', 'nota', 'video', 'musculo', 'tipo', 'actividad', 'minutos', 'rondas', 'trabajo', 'pausa'];
function limpiarEjercicio(e) {
  e = objeto(e);
  const o = { unir: e.unir === true };
  for (const k of CAMPOS_EJERCICIO) if (k in e && k !== 'series') o[k] = prim(e[k], k === 'nota' || k === 'video' ? 300 : 80);
  o.nombre = String(o.nombre ?? '');
  o.series = prim(e.series, 10);
  return o;
}
function limpiarRutina(r) {
  if (!r || !Array.isArray(r.dias)) return null;
  return {
    nombre: String(prim(r.nombre, 40)),
    dias: lista(r.dias, 14).map(d => ({
      id: String(prim(objeto(d).id, 20)), nombre: String(prim(objeto(d).nombre, 30)),
      ejercicios: lista(objeto(d).ejercicios, 40).map(limpiarEjercicio)
    }))
  };
}
function limpiarSesion(s) {
  s = objeto(s);
  if (!Number.isFinite(s.inicio)) return null;
  return {
    inicio: s.inicio, ...(Number.isFinite(s.termino) && { termino: s.termino }), dia: String(prim(s.dia, 30)),
    diaId: String(prim(s.diaId, 20)), asignada: s.asignada === true,
    records: lista(s.records, 30).map(r => ({ nombre: String(prim(objeto(r).nombre, 60)), kg: prim(objeto(r).kg, 10), antes: prim(objeto(r).antes, 10) })),
    ejercicios: lista(s.ejercicios, 40).map(e => ({
      ...limpiarEjercicio(e), comentario: String(prim(objeto(e).comentario, 300)),
      series: lista(objeto(e).series, 60).map(x => ({
        kg: String(prim(objeto(x).kg, 10)), reps: String(prim(objeto(x).reps, 10)), min: String(prim(objeto(x).min, 10)),
        ...(objeto(x).rondas !== undefined && { rondas: String(prim(objeto(x).rondas, 10)) }), ok: objeto(x).ok === true
      }))
    }))
  };
}

/* ---------- lo que se envía ---------- */
const temporizadores = {};
const luego = (clave, fn, ms = 700) => { clearTimeout(temporizadores[clave]); temporizadores[clave] = setTimeout(fn, ms); };

function rutinaPropiaCambiada() {
  save('rutina_t', Date.now());
  if (enNube()) luego('rutina', subirRutina);
}
async function subirRutina() {
  if (!enNube()) return;
  const t = load('rutina_t', 0) || Date.now();
  try {
    await api('rutinas?on_conflict=usuario_id', {
      metodo: 'POST', preferir: 'resolution=merge-duplicates,return=minimal',
      cuerpo: { usuario_id: usuario.id, datos: rutina, cambiado: new Date(t).toISOString() }
    });
  } catch {}
}

// el preparador cambia la rutina de una persona
function rutinaDePersonaCambiada(c) {
  c.pendiente = true; guardarNube(nube);
  if (enNube()) luego('as-' + c.id, () => subirRutinaDePersona(c));
}
async function subirRutinaDePersona(c) {
  try {
    await api('rpc/asignar_rutina', { metodo: 'POST', cuerpo: { p_cliente: c.id, p_datos: c.rutina } });
    c.pendiente = false; guardarNube(nube);
  } catch {}
}

const paraNube = s => ({ usuario_id: usuario.id, inicio: s.inicio, compartible: s.asignada === true, datos: s });
async function subirEntrenamientos(sesiones) {
  if (!enNube() || !sesiones.length) return;
  try {
    await api('entrenamientos?on_conflict=usuario_id,inicio', {
      metodo: 'POST', preferir: 'resolution=merge-duplicates,return=minimal', cuerpo: sesiones.map(paraNube)
    });
  } catch {}
}
const entrenamientoTerminado = s => { if (enNube()) subirEntrenamientos([s]); };

// los borrados que no llegaron a la nube se repiten luego
function entrenamientoBorrado(inicio) {
  if (!enNube()) return;
  save('borrados', [...load('borrados', []), inicio]);
  subirBorrados();
}
async function subirBorrados() {
  for (const inicio of load('borrados', [])) {
    try {
      await api(`entrenamientos?usuario_id=eq.${usuario.id}&inicio=eq.${Number(inicio)}`, { metodo: 'DELETE' });
      save('borrados', load('borrados', []).filter(x => x !== inicio));
    } catch { return; }
  }
}

async function conectarConCodigo(codigo, ver) {
  const r = await api('rpc/conectar', { metodo: 'POST', cuerpo: { p_codigo: codigo, p_ver_registros: ver } });
  if (r === 'ok') await traerVinculo();
  return r;
}
const dejarDePreparador = () => api('rpc/desconectar', { metodo: 'POST', cuerpo: {} });
const permitirRegistros = v => api('rpc/permitir_registros', { metodo: 'POST', cuerpo: { p_permitir: v } });

/* ---------- lo que se recibe ---------- */
const editando = () => ['editar', 'editarDia', 'sesion'].includes(vista);

async function traerPerfil() {
  const [p] = await api(`perfiles?select=rol,nombre,codigo&id=eq.${usuario.id}`);
  if (!p) return;
  const rol = p.rol === 'entrenador' ? 'entrenador' : 'cliente';
  if (usuario.rol !== rol || usuario.nombre !== p.nombre) {
    usuario.rol = rol; usuario.nombre = String(p.nombre).slice(0, 40);
    localStorage.setItem('gym2.usuario', JSON.stringify(usuario));
  }
  nube.codigo = p.codigo || '';
}

async function traerRutina() {
  const [f] = await api(`rutinas?select=datos,cambiado&usuario_id=eq.${usuario.id}`);
  const t = f ? Date.parse(f.cambiado) : 0, local = load('rutina_t', 0), hay = rutina.dias.length > 0;
  const datos = f && limpiarRutina(f.datos);
  if (datos && (!hay || t > local)) {
    if (editando()) return;
    rutina = datos; save('rutina', rutina); save('rutina_t', t);
  } else if (hay && (!f || local > t)) {
    if (!local) save('rutina_t', Date.now());
    await subirRutina();
  }
}

async function traerHistorial() {
  await subirBorrados();
  const filas = await api(`entrenamientos?select=datos&usuario_id=eq.${usuario.id}&order=inicio.desc&limit=500`);
  const borrados = new Set(load('borrados', []));
  const enLaNube = new Map(filas.map(f => limpiarSesion(f.datos)).filter(Boolean).map(s => [s.inicio, s]));
  const propios = new Set(historial.map(s => s.inicio));
  const nuevos = [...enLaNube.values()].filter(s => !propios.has(s.inicio) && !borrados.has(s.inicio));
  const faltan = historial.filter(s => !enLaNube.has(s.inicio));
  if (nuevos.length) { historial = [...historial, ...nuevos].sort((a, b) => b.inicio - a.inicio); save('historial', historial); }
  await subirEntrenamientos(faltan);
}

// deportista: su preparador y la rutina que le asignó
async function traerVinculo() {
  const [v] = await api(`vinculos?select=entrenador_id,ver_registros,rutina&cliente_id=eq.${usuario.id}`);
  if (!v) { nube.cliente = null; nube.rutina = null; return; }
  let preparador = '';
  if (UUID.test(v.entrenador_id)) preparador = (await api(`perfiles?select=nombre&id=eq.${v.entrenador_id}`))[0]?.nombre || '';
  nube.cliente = { nombre: usuario.nombre, verRegistros: v.ver_registros === true, preparador: String(preparador).slice(0, 40) };
  nube.rutina = limpiarRutina(v.rutina);
}

// preparador: sus personas, la rutina de cada una y los entrenamientos que autorizaron
async function traerClientes() {
  for (const c of nube.clientes || []) if (c.pendiente) await subirRutinaDePersona(c);
  const vinculos = await api('vinculos?select=cliente_id,ver_registros,rutina');
  const ids = vinculos.map(v => v.cliente_id).filter(id => UUID.test(id));
  const nombres = ids.length ? await api(`perfiles?select=id,nombre&id=in.(${ids.join(',')})`) : [];
  const sesiones = ids.length ? await api(`entrenamientos?select=usuario_id,datos&usuario_id=in.(${ids.join(',')})&compartible=eq.true&order=inicio.desc&limit=400`) : [];
  const previas = new Map((nube.clientes || []).map(c => [c.id, c]));
  nube.clientes = vinculos.filter(v => UUID.test(v.cliente_id)).map(v => {
    const antes = previas.get(v.cliente_id);
    return {
      id: v.cliente_id, nombre: String(nombres.find(n => n.id === v.cliente_id)?.nombre || 'Sin nombre').slice(0, 40),
      verRegistros: v.ver_registros === true,
      rutina: antes?.pendiente ? antes.rutina : limpiarRutina(v.rutina),
      registros: v.ver_registros ? sesiones.filter(s => s.usuario_id === v.cliente_id).map(s => limpiarSesion(s.datos)).filter(Boolean) : []
    };
  });
}

/* ---------- ciclo ---------- */
let sincronizando = false, ultimaVez = 0;
async function sincronizar(forzar = false) {
  if (!enNube() || sincronizando || (!forzar && Date.now() - ultimaVez < 20000)) return false;
  sincronizando = true;
  const antes = JSON.stringify([rutina, historial, nube]);
  let bien = false;
  try {
    await traerPerfil(); await traerRutina(); await traerHistorial();
    if (usuario.rol === 'entrenador') await traerClientes(); else await traerVinculo();
    guardarNube(nube); bien = true; ultimaVez = Date.now();
  } catch {}
  sincronizando = false;
  if (bien && !editando() && antes !== JSON.stringify([rutina, historial, nube])) render();
  return bien;
}
// se activan al terminar de cargar: antes, app.js todavía no definió «usuario»
addEventListener('load', () => {
  addEventListener('online', () => sincronizar(true));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) sincronizar(); });
});
