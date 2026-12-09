-- El tablero de Lola: las prendas de tienda que la clienta aceptó con
-- "con esta sí" en el chat (foto, tienda, precio, enlace). Se guarda en su
-- cuenta y se pega al final de su manual de estilo (diciembre de 2026).
-- Correr una vez en el SQL Editor de Supabase.
alter table public.lola_memoria
  add column if not exists tablero jsonb not null default '[]'::jsonb;
