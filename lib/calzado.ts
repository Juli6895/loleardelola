// =====================================================================
// Ropa y zapatos (diciembre de 2026, pedido de Juliana)
// =====================================================================
// Primero el calzado tuvo su propia página (app/zapatos). Juliana lo
// quiso de vuelta en Promociones, con los zapatos en los filtros (tipo de
// prenda y tallas 35 a 42): "ropa" es ahora todo, ropa y zapatos, y
// "zapatos" solo lo usa la marquita de zapato de la lista de marcas.
// Lo usan el servidor y el navegador: aquí no va nada más.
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

/** ¿Esta talla es de esa sección? En Promociones sirven todas. */
export function tallaDeSeccion(talla: string, seccion: SeccionPromos): boolean {
  return seccion === "zapatos" ? TALLAS_ZAPATO.includes(talla) : true;
}

/**
 * De las tallas escogidas, las que le aplican a esta prenda: a un zapato,
 * las de zapato; a la ropa, las demás. Vacío: no se filtra por talla (quien
 * escogió solo "M" sigue viendo todos los zapatos).
 */
export function tallasQueAplican(tipo: string | null | undefined, tallas: Iterable<string>): string[] {
  const zapato = esCalzado(tipo);
  return Array.from(tallas).filter((t) => TALLAS_ZAPATO.includes(t) === zapato);
}

/** Lee la sección de la dirección (?seccion=zapatos). Sin ella, ropa. */
export function seccionDe(valor: string | null | undefined): SeccionPromos {
  return valor === "zapatos" ? "zapatos" : "ropa";
}

/** ¿Esta prenda va en esa sección? En Promociones va todo. */
export function vaEnSeccion(tipo: string | null | undefined, seccion: SeccionPromos): boolean {
  return seccion === "zapatos" ? esCalzado(tipo) : true;
}
