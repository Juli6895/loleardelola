-- =====================================================================
-- Cerrar el acceso público a la base (diciembre de 2026)
-- =====================================================================
-- Correr una vez en el SQL Editor de Supabase. Se puede correr de nuevo
-- sin romper nada.
--
-- Qué pasaba: la llave pública de Supabase (NEXT_PUBLIC_SUPABASE_ANON_KEY)
-- viaja en la página, y con ella cualquiera podía leer la tabla users
-- (correos, nombres, medidas), outfits, closet_items y searches —tenían
-- políticas "using (true)", abiertas a todos— y las vistas del tablero
-- (v_errores, v_se_quedaron_pagando, con correos...), que corrían como
-- "security definer" saltándose esas reglas. Son las alertas del Security
-- Advisor ("Security Definer View" y "Multiple Permissive Policies").
--
-- La app NO usa la llave pública para nada: todo pasa por el servidor con
-- la llave de servicio (lib/supabase.ts, supabaseAdmin), que no depende de
-- estas reglas. Por eso se puede cerrar todo sin que nada deje de andar.
-- =====================================================================

do $$
declare
  t record;
  p record;
  v record;
begin
  -- Tablas: RLS encendido, sin políticas abiertas y sin permisos públicos.
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t.tablename);
    for p in select policyname from pg_policies where schemaname = 'public' and tablename = t.tablename loop
      execute format('drop policy if exists %I on public.%I', p.policyname, t.tablename);
    end loop;
    execute format('revoke all on table public.%I from anon, authenticated', t.tablename);
  end loop;

  -- Vistas: que respeten las reglas de quien consulta, y sin permisos públicos.
  for v in select viewname from pg_views where schemaname = 'public' loop
    execute format('alter view public.%I set (security_invoker = true)', v.viewname);
    execute format('revoke all on table public.%I from anon, authenticated', v.viewname);
  end loop;
end $$;

-- Lo que se cree de ahora en adelante tampoco queda abierto.
alter default privileges in schema public revoke all on tables from anon, authenticated;
