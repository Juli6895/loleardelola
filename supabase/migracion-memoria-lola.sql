-- =====================================================================
-- La memoria de Lola, la asesora virtual (diciembre de 2026)
-- =====================================================================
-- Por cada clienta: la conversación con Lola (para seguirla en otra
-- visita o en otro aparato), el hilo (de qué prenda venían hablando) y
-- lo que Lola ha aprendido de ella (colores favoritos, ocasiones, lo que
-- no se pone...). Lo lee y lo escribe solo el servidor (app/api/asesora).
--
-- Correr una sola vez en Supabase → SQL Editor → Run.
-- =====================================================================

create table if not exists public.lola_memoria (
  user_id uuid primary key references public.users(id) on delete cascade,
  conversacion jsonb not null default '[]'::jsonb,
  hilo jsonb not null default '{}'::jsonb,
  notas jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

-- Cerrada al público, como todas (ver migracion-cerrar-acceso-publico.sql).
alter table public.lola_memoria enable row level security;
revoke all on table public.lola_memoria from anon, authenticated;
