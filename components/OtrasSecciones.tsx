"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { anotar } from "@/lib/use-evento";
import { HREF_LOLA } from "@/lib/secciones";

// =====================================================================
// "Siguiente paso" al final de cada página (Fase 1 de la propuesta de
// experiencia, diciembre de 2026). Antes era una lista con todas las
// secciones ("¿A dónde quieres ir?"); ahora es UNA tarjeta que lleva al
// paso que sigue en la ruta de estilo: Conócete → Tu manual → Lola →
// Compra. Así nunca queda en un callejón. Va en app/layout.tsx.
// =====================================================================

type Paso = { texto: string; href: string };

const PROMOS: Paso = { texto: "Mira las promociones de hoy", href: "/" };
const PERFIL: Paso = { texto: "Descubre qué te queda bien: completa tu perfil", href: "/mi-perfil" };

const SIGUIENTE: Record<string, Paso> = {
  "/": PERFIL,
  "/promociones": PERFIL,
  "/zapatos": PERFIL,
  "/buscar": PERFIL,
  "/tendencias": PERFIL,
  "/preguntas": PROMOS,
  "/mi-perfil": { texto: "Mira tu manual de estilo", href: "/manual" },
  "/manual": { texto: "Pídele a Lola un look con tu manual", href: HREF_LOLA },
  [HREF_LOLA]: PROMOS,
  "/mi-closet": { texto: "Pídele a Lola un look con tu clóset", href: HREF_LOLA },
  "/mis-outfits": { texto: "Mira qué bajó de precio hoy", href: "/" },
  "/membresia": PERFIL,
};

export default function OtrasSecciones() {
  const pathname = usePathname() ?? "/";
  const paso = SIGUIENTE[pathname];
  if (!paso) return null;

  return (
    <nav aria-label="Siguiente paso" className="mx-auto max-w-6xl px-4 pb-12 sm:px-6 lg:px-8">
      <Link
        href={paso.href}
        onClick={() => anotar("otras_secciones_clic", { desde: pathname, destino: paso.href })}
        className="group flex items-center justify-between gap-4 rounded-3xl bg-noche px-6 py-5 text-white transition hover:bg-rosa-600"
      >
        <span>
          <span className="block text-xs font-medium text-white/60">Siguiente paso</span>
          <span className="block font-display text-xl sm:text-2xl">{paso.texto}</span>
        </span>
        <span aria-hidden className="text-2xl transition group-hover:translate-x-1">→</span>
      </Link>
    </nav>
  );
}
