-- NowFit: tablas y permisos. Se pega una sola vez en Supabase → SQL Editor → Run.
-- Principio: nadie puede leer ni escribir nada que no sea suyo. Todo cambio entre
-- preparador y deportista pasa por funciones que comprueban quién llama.

-- ---------- Perfiles ----------
create table public.perfiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nombre text not null check (char_length(nombre) between 1 and 40),
  rol text not null check (rol in ('entrenador', 'cliente')),
  codigo text unique check (codigo ~ '^[A-Z2-9]{6}$'),
  creado timestamptz not null default now()
);

create function public.codigo_nuevo() returns text
language plpgsql set search_path = '' as $$
declare
  letras constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  bytes bytea := decode(replace(gen_random_uuid()::text, '-', ''), 'hex');
  r text := '';
begin
  for i in 0..5 loop
    r := r || substr(letras, (get_byte(bytes, i) % 32) + 1, 1);
  end loop;
  return r;
end $$;

-- al registrarse se crea el perfil; el código solo lo recibe un preparador
create function public.perfil_nuevo() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  es_prep boolean := new.raw_user_meta_data ->> 'rol' = 'entrenador';
begin
  insert into public.perfiles (id, nombre, rol, codigo)
  values (
    new.id,
    left(coalesce(nullif(trim(new.raw_user_meta_data ->> 'nombre'), ''), split_part(new.email, '@', 1)), 40),
    case when es_prep then 'entrenador' else 'cliente' end,
    case when es_prep then public.codigo_nuevo() end
  );
  return new;
end $$;

create trigger al_crear_usuario after insert on auth.users
  for each row execute function public.perfil_nuevo();

-- ---------- Vínculo preparador ↔ deportista (un preparador por deportista) ----------
create table public.vinculos (
  cliente_id uuid primary key references public.perfiles(id) on delete cascade,
  entrenador_id uuid not null references public.perfiles(id) on delete cascade,
  ver_registros boolean not null default false,
  rutina jsonb check (pg_column_size(rutina) < 200000),
  creado timestamptz not null default now()
);
create index on public.vinculos (entrenador_id);

-- ---------- Rutina propia y entrenamientos ----------
create table public.rutinas (
  usuario_id uuid primary key references public.perfiles(id) on delete cascade,
  datos jsonb not null check (pg_column_size(datos) < 200000),
  cambiado timestamptz not null default now()
);

create table public.entrenamientos (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.perfiles(id) on delete cascade,
  inicio bigint not null,
  compartible boolean not null default false,   -- solo los hechos con la rutina del preparador
  datos jsonb not null check (pg_column_size(datos) < 100000),
  unique (usuario_id, inicio)
);

-- intentos de código, para frenar que alguien los pruebe uno por uno
create table public.intentos (
  usuario_id uuid not null references auth.users(id) on delete cascade,
  hora timestamptz not null default now()
);
create index on public.intentos (usuario_id, hora);

-- ---------- Permisos por fila (RLS) ----------
alter table public.perfiles enable row level security;
alter table public.vinculos enable row level security;
alter table public.rutinas enable row level security;
alter table public.entrenamientos enable row level security;
alter table public.intentos enable row level security;   -- sin políticas: nadie la toca desde la app

create policy "ver perfil propio o del vinculado" on public.perfiles for select to authenticated
  using (
    id = (select auth.uid())
    or exists (select 1 from public.vinculos v
               where (v.entrenador_id = (select auth.uid()) and v.cliente_id = perfiles.id)
                  or (v.cliente_id = (select auth.uid()) and v.entrenador_id = perfiles.id))
  );

create policy "ver mis vínculos" on public.vinculos for select to authenticated
  using (cliente_id = (select auth.uid()) or entrenador_id = (select auth.uid()));

create policy "mi rutina" on public.rutinas for all to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));

create policy "mis entrenamientos" on public.entrenamientos for all to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));

create policy "el preparador ve lo autorizado" on public.entrenamientos for select to authenticated
  using (compartible and exists (
    select 1 from public.vinculos v
    where v.cliente_id = entrenamientos.usuario_id
      and v.entrenador_id = (select auth.uid()) and v.ver_registros));

-- ---------- Funciones de la app (comprueban quién llama) ----------
create function public.conectar(p_codigo text, p_ver_registros boolean) returns text
language plpgsql security definer set search_path = '' as $$
declare
  yo uuid := auth.uid();
  prep uuid;
begin
  if yo is null then return 'sin_sesion'; end if;
  if not exists (select 1 from public.perfiles where id = yo and rol = 'cliente') then return 'no_permitido'; end if;
  delete from public.intentos where hora < now() - interval '1 day';
  if (select count(*) from public.intentos where usuario_id = yo and hora > now() - interval '1 hour') >= 8 then
    return 'limite';
  end if;
  insert into public.intentos (usuario_id) values (yo);
  select id into prep from public.perfiles where codigo = upper(trim(p_codigo)) and rol = 'entrenador';
  if prep is null then return 'no_existe'; end if;
  insert into public.vinculos (cliente_id, entrenador_id, ver_registros)
  values (yo, prep, coalesce(p_ver_registros, false))
  on conflict (cliente_id) do update
    set entrenador_id = excluded.entrenador_id, ver_registros = excluded.ver_registros, rutina = null;
  return 'ok';
end $$;

create function public.desconectar() returns void
language sql security definer set search_path = '' as $$
  delete from public.vinculos where cliente_id = auth.uid();
$$;

create function public.permitir_registros(p_permitir boolean) returns void
language sql security definer set search_path = '' as $$
  update public.vinculos set ver_registros = coalesce(p_permitir, false) where cliente_id = auth.uid();
$$;

create function public.asignar_rutina(p_cliente uuid, p_datos jsonb) returns boolean
language plpgsql security definer set search_path = '' as $$
declare filas int;
begin
  update public.vinculos set rutina = p_datos
  where cliente_id = p_cliente and entrenador_id = auth.uid();
  get diagnostics filas = row_count;
  return filas > 0;
end $$;

-- las funciones se crean abiertas a todos por defecto: se cierran y se abren solo a quien inició sesión
revoke all on function public.codigo_nuevo() from public, anon, authenticated;
revoke all on function public.perfil_nuevo() from public, anon, authenticated;
revoke all on function public.conectar(text, boolean) from public, anon;
revoke all on function public.desconectar() from public, anon;
revoke all on function public.permitir_registros(boolean) from public, anon;
revoke all on function public.asignar_rutina(uuid, jsonb) from public, anon;
grant execute on function public.conectar(text, boolean) to authenticated;
grant execute on function public.desconectar() to authenticated;
grant execute on function public.permitir_registros(boolean) to authenticated;
grant execute on function public.asignar_rutina(uuid, jsonb) to authenticated;

-- ---------- Acceso por la API: solo a quien inició sesión, y solo lo necesario ----------
revoke all on public.perfiles, public.vinculos, public.rutinas, public.entrenamientos, public.intentos from anon, authenticated;
grant select on public.perfiles, public.vinculos to authenticated;
grant select, insert, update, delete on public.rutinas, public.entrenamientos to authenticated;
