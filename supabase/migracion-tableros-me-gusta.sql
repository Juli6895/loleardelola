-- =====================================================================
-- Me gusta de los tableros de looks (diciembre de 2026)
-- =====================================================================
-- Correr una vez en el SQL Editor de Supabase. Se puede correr de nuevo
-- sin romper nada.
--
-- Una usuaria con cuenta le da me gusta a un tablero (lib/tableros.ts);
-- vale uno por persona y tablero. Los corazones de cada prenda no usan
-- esta tabla: son los de siempre (seguimientos).
-- Sin políticas de acceso: solo el servidor (service role) la lee y
-- escribe.
-- =====================================================================

create table if not exists public.tableros_me_gusta (
  slug text not null,
  user_id uuid not null references public.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (slug, user_id)
);
create index if not exists idx_tableros_me_gusta_slug on public.tableros_me_gusta(slug);
alter table public.tableros_me_gusta enable row level security;
