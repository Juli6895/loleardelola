-- =====================================================================
-- Comercios desde la administración (diciembre de 2026)
-- =====================================================================
-- Correr una vez en el SQL Editor de Supabase. Se puede correr de nuevo
-- sin romper nada.
--
-- Para que Juliana agregue o quite comercios desde /admin → Comercios sin
-- tocar el código (ver lib/comercios-admin.ts). Una fila por comercio:
--   accion = 'agregar': un comercio nuevo, con su plataforma.
--   accion = 'quitar':  uno de la lista del código que ya no debe salir.
-- Volver a poner uno quitado es borrar su fila.
-- =====================================================================

create table if not exists public.comercios_admin (
  dominio      text primary key,
  accion       text not null check (accion in ('agregar', 'quitar')),
  nombre       text,
  plataforma   text check (plataforma in ('shopify', 'vtex', 'woo')),
  host         text,
  calzado      boolean not null default false,
  solo_calzado boolean not null default false,
  colombiana   boolean not null default false,
  creado_por   text,
  created_at   timestamptz not null default now()
);

-- Como el resto de la base: solo el servidor (llave de servicio) la usa.
alter table public.comercios_admin enable row level security;
revoke all on table public.comercios_admin from anon, authenticated;
