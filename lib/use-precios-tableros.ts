"use client";

import { useEffect, useState } from "react";

// Los precios de hoy de las prendas de los tableros (ver
// app/api/tableros/precios). Se piden una sola vez por visita, aunque la
// página muestre muchos tableros (Tendencias).

let pedido: Promise<Record<string, number>> | null = null;

function pedirPrecios(): Promise<Record<string, number>> {
  pedido ??= fetch("/api/tableros/precios")
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`http ${r.status}`))))
    .then((j) => (j.precios ?? {}) as Record<string, number>)
    .catch(() => {
      pedido = null;
      return {};
    });
  return pedido;
}

/** Precio de hoy por enlace de la prenda. Vacío mientras llegan o si fallan. */
export function usePreciosTableros(): Record<string, number> {
  const [precios, setPrecios] = useState<Record<string, number>>({});
  useEffect(() => {
    let vigente = true;
    pedirPrecios().then((p) => {
      if (vigente) setPrecios(p);
    });
    return () => {
      vigente = false;
    };
  }, []);
  return precios;
}
