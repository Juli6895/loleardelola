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

/**
 * Las tallas de zapato del filtro "Mi talla" en Zapatos (Juliana,
 * diciembre de 2026). Se guardan en la misma lista que las de ropa
 * (lib/tallas-favoritas.ts); cada sección usa las suyas.
 */
export const TALLAS_ZAPATO = ["35", "36", "37", "38", "39", "40", "41", "42"];

/** ¿Esta talla es de esa sección? */
export function tallaDeSeccion(talla: string, seccion: SeccionPromos): boolean {
  return seccion === "zapatos" ? TALLAS_ZAPATO.includes(talla) : !TALLAS_ZAPATO.includes(talla);
}

/** Lee la sección de la dirección (?seccion=zapatos). Sin ella, ropa. */
export function seccionDe(valor: string | null | undefined): SeccionPromos {
  return valor === "zapatos" ? "zapatos" : "ropa";
}

/** ¿Esta prenda va en esa sección? Sin tipo conocido, va con la ropa. */
export function vaEnSeccion(tipo: string | null | undefined, seccion: SeccionPromos): boolean {
  return seccion === "zapatos" ? esCalzado(tipo) : !esCalzado(tipo);
}
