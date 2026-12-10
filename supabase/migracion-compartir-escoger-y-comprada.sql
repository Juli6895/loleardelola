-- =====================================================================
-- Compartir escogiendo, y "Comprada" (diciembre de 2026)
-- =====================================================================
-- Correr una vez en el SQL Editor de Supabase, después de
-- migracion-compartir-outfits.sql. Se puede correr de nuevo sin romper
-- nada.
--
-- 1. Al compartir, la usuaria escoge: todo (sus outfits guardados y sus
--    prendas con corazón, también los que guarde después) o solo algunos
--    outfits y algunas prendas.
-- 2. En sus prendas con corazón, "Comprada": deja de avisarle y queda
--    la fecha, para saber qué están comprando (tablero de administración).
-- =====================================================================

alter table public.outfits_compartidos add column if not exists todo boolean not null default true;
alter table public.outfits_compartidos add column if not exists outfit_ids uuid[] not null default '{}';
-- Las prendas con corazón, por su dirección (seguimientos.url).
alter table public.outfits_compartidos add column if not exists prendas text[] not null default '{}';

alter table public.seguimientos add column if not exists comprada_at timestamptz;
create index if not exists idx_seguimientos_comprada on public.seguimientos(comprada_at) where comprada_at is not null;
