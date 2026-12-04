"use client";

import { useEffect, useState } from "react";

/**
 * La marquita de zapato junto al nombre de una marca que vende zapatos
 * (diciembre de 2026, pedido de Juliana). Va al lado de la banderita de
 * Colombia en la lista de marcas.
 */
export default function MarcaZapato({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      role="img"
      aria-label="Vende zapatos"
      className={`inline-block h-[1em] w-[1em] shrink-0 align-[-0.12em] text-rosa-500 ${className}`}
    >
      <title>Vende zapatos</title>
      {/* Un tacón de lado: la suela, el empeine y el tacón. */}
      <path
        fill="currentColor"
        d="M2.5 9.2c0-.6.6-1 1.1-.7l1.6.9c.9.5 1.4 1.4 1.5 2.4l.1.8c2.4 2.3 5.5 3.6 8.8 3.8l3.4.2c1.5.1 2.7 1.3 2.7 2.8 0 .4-.3.6-.6.6H12.6c-2.4 0-4.7-.8-6.6-2.2l-.6-.5-.6 2.3c-.1.3-.4.5-.7.5h-.9c-.4 0-.7-.3-.7-.7z"
      />
    </svg>
  );
}

// Las marcas con zapatos en promoción hoy (ver app/api/promos, soloMarcas).
// Se pide una vez por visita, como la lista de marcas.
let pedida: Promise<Set<string>> | null = null;

function cargarConZapatos(): Promise<Set<string>> {
  pedida ??= fetch("/api/promos?seccion=zapatos&soloMarcas=1")
    .then((r) => r.json())
    .then((j) => new Set<string>(Array.isArray(j.marcas) ? j.marcas : []))
    .catch(() => {
      pedida = null;
      return new Set<string>();
    });
  return pedida;
}

/**
 * ¿Esta marca vende zapatos? Las que están marcadas en la lista de tiendas
 * (calzado) y las que hoy tienen zapatos en promoción.
 */
export function useVendeZapatos(): (m: { dominio: string; calzado?: boolean; soloCalzado?: boolean }) => boolean {
  const [conZapatos, setConZapatos] = useState<Set<string>>(new Set());
  useEffect(() => {
    cargarConZapatos().then(setConZapatos);
  }, []);
  return (m) => !!(m.calzado || m.soloCalzado || conZapatos.has(m.dominio));
}
