// =====================================================================
// Ropa y zapatos (diciembre de 2026, pedido de Juliana)
// =====================================================================
// El calzado tiene su propia sección, Zapatos (app/zapatos), con sus
// promociones y su "Ver todo". En Promociones queda solo la ropa. Lo usan
// el servidor y el navegador: aquí no va nada más.
// =====================================================================

/** Los tipos de calzado (sin tildes, como se guardan en la tabla de promos). */
export const CALZADO = new Set(["tenis", "sandalia", "zapato", "bota"]);

export type SeccionPromos = "ropa" | "zapatos";

export function esCalzado(tipo: string | null | undefined): boolean {
  return !!tipo && CALZADO.has(tipo);
}

/** Lee la sección de la dirección (?seccion=zapatos). Sin ella, ropa. */
export function seccionDe(valor: string | null | undefined): SeccionPromos {
  return valor === "zapatos" ? "zapatos" : "ropa";
}

/** ¿Esta prenda va en esa sección? Sin tipo conocido, va con la ropa. */
export function vaEnSeccion(tipo: string | null | undefined, seccion: SeccionPromos): boolean {
  return seccion === "zapatos" ? esCalzado(tipo) : !esCalzado(tipo);
}
