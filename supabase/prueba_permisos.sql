-- Prueba de permisos de NowFit. Se pega en Supabase → SQL Editor → Run.
-- Crea tres personas de prueba, comprueba quién puede ver qué y DESHACE todo al final (rollback):
-- no queda nada guardado. Si algo falla, el error dice cuál regla se rompió.
-- Al terminar bien, el resultado dice «Todas las pruebas pasaron».

begin;

insert into auth.users (id, aud, role, email, raw_user_meta_data) values
  ('aaaaaaaa-0000-4000-8000-0000000000a1', 'authenticated', 'authenticated', 'prep@prueba.test', '{"nombre":"Preparador","rol":"entrenador"}'),
  ('bbbbbbbb-0000-4000-8000-0000000000b2', 'authenticated', 'authenticated', 'ana@prueba.test',  '{"nombre":"Ana","rol":"cliente"}'),
  ('cccccccc-0000-4000-8000-0000000000c3', 'authenticated', 'authenticated', 'otra@prueba.test', '{"nombre":"Otra","rol":"cliente"}');

select set_config('prueba.codigo', (select codigo from public.perfiles where id = 'aaaaaaaa-0000-4000-8000-0000000000a1'), true);

-- ===== Ana =====
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-0000000000b2","role":"authenticated"}', true);
do $$
declare r text; ok boolean;
begin
  assert (select count(*) from public.perfiles) = 1, 'Ana solo debe ver su propio perfil';
  assert public.conectar('AAAAAA', false) = 'no_existe', 'un código falso debe dar no_existe';
  assert public.conectar(current_setting('prueba.codigo'), false) = 'ok', 'el código real debe conectar';
  assert (select count(*) from public.perfiles) = 2, 'Ana debe ver su perfil y el de su preparador';
  insert into public.entrenamientos (usuario_id, inicio, compartible, datos) values (auth.uid(), 1, true, '{"dia":"Push"}');
  insert into public.entrenamientos (usuario_id, inicio, compartible, datos) values (auth.uid(), 2, false, '{"dia":"Libre"}');
  ok := false;
  begin
    insert into public.entrenamientos (usuario_id, inicio, datos) values ('cccccccc-0000-4000-8000-0000000000c3', 3, '{}');
  exception when sqlstate '42501' then ok := true; end;
  assert ok, 'Ana no debe poder escribir en la cuenta de otra persona';
  ok := false;
  begin
    update public.vinculos set ver_registros = true;
  exception when sqlstate '42501' then ok := true; end;
  assert ok, 'Ana no debe poder cambiar el vínculo directamente (solo con la función)';
end $$;
reset role;

-- ===== Preparador: Ana aún no autoriza =====
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-0000000000a1","role":"authenticated"}', true);
do $$
begin
  assert (select count(*) from public.vinculos) = 1, 'El preparador debe ver a su persona';
  assert (select count(*) from public.entrenamientos) = 0, 'Sin autorización no debe ver ningún entrenamiento';
  assert public.asignar_rutina('bbbbbbbb-0000-4000-8000-0000000000b2', '{"dias":[]}') = true, 'Debe poder asignar rutina a su persona';
  assert public.asignar_rutina('cccccccc-0000-4000-8000-0000000000c3', '{"dias":[]}') = false, 'No debe poder asignar rutina a quien no es suyo';
end $$;
reset role;

-- ===== Ana autoriza =====
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-0000000000b2","role":"authenticated"}', true);
select public.permitir_registros(true);
reset role;

-- ===== Preparador: ahora ve solo lo compartible =====
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-0000000000a1","role":"authenticated"}', true);
do $$
begin
  assert (select count(*) from public.entrenamientos) = 1, 'Debe ver solo el entrenamiento hecho con su rutina (no el libre)';
end $$;
reset role;

-- ===== Ana retira el permiso =====
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-0000000000b2","role":"authenticated"}', true);
select public.permitir_registros(false);
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-0000000000a1","role":"authenticated"}', true);
do $$
begin
  assert (select count(*) from public.entrenamientos) = 0, 'Al retirar el permiso, el preparador no debe ver nada';
end $$;
reset role;

-- ===== Otra persona: no ve nada ajeno, y los intentos de código tienen tope =====
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"cccccccc-0000-4000-8000-0000000000c3","role":"authenticated"}', true);
do $$
begin
  assert (select count(*) from public.perfiles) = 1, 'La otra persona solo debe verse a sí misma';
  assert (select count(*) from public.vinculos) = 0, 'La otra persona no debe ver vínculos ajenos';
  assert (select count(*) from public.entrenamientos) = 0, 'La otra persona no debe ver entrenamientos ajenos';
  for i in 1..8 loop
    assert public.conectar('BBBBBB', false) = 'no_existe', 'los primeros 8 intentos se responden normal';
  end loop;
  assert public.conectar(current_setting('prueba.codigo'), false) = 'limite', 'el intento 9 en una hora debe bloquearse, incluso con el código correcto';
end $$;
reset role;

-- ===== Sin iniciar sesión: nada =====
set local role anon;
do $$
declare ok boolean := false;
begin
  begin
    perform count(*) from public.perfiles;
  exception when sqlstate '42501' then ok := true; end;
  assert ok, 'Sin iniciar sesión no se debe poder leer perfiles';
end $$;
reset role;

rollback;
select 'Todas las pruebas pasaron' as resultado;
