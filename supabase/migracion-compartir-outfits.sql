-- =====================================================================
-- Compartir los outfits guardados (diciembre de 2026)
-- =====================================================================
-- Correr una vez en el SQL Editor de Supabase. Se puede correr de nuevo
-- sin romper nada.
--
-- Una usuaria con cuenta le comparte sus outfits guardados a otra que
-- también tiene cuenta (por su correo). La otra los ve en "Outfits
-- compartidos" y a cada uno le puede dar me gusta o no me gusta; quien
-- compartió ve cuántas le dieron cada uno.
--
-- Sin políticas de acceso: solo el servidor (service role) las lee y
-- escribe, y él revisa quién puede ver qué.
-- =====================================================================

create table if not exists public.outfits_compartidos (
  de_user_id uuid not null references public.users(id) on delete cascade,
  para_user_id uuid not null references public.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (de_user_id, para_user_id),
  check (de_user_id <> para_user_id)
);
create index if not exists idx_outfits_compartidos_para on public.outfits_compartidos(para_user_id);
alter table public.outfits_compartidos enable row level security;

create table if not exists public.reacciones_outfit (
  outfit_id uuid not null references public.outfits(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  reaccion text not null check (reaccion in ('si', 'no')),
  created_at timestamptz not null default now(),
  primary key (outfit_id, user_id)
);
alter table public.reacciones_outfit enable row level security;
