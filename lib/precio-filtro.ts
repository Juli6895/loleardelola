// =====================================================================
// Filtro por precio (diciembre de 2026, pedido de Juliana)
// =====================================================================
// Rangos fijos en pesos, para ropa y zapatos. Se puede escoger más de
// uno. Lo usan el servidor (/api/promos y /api/promos/todo) y el panel
// de filtros: aquí no va nada del navegador.
// =====================================================================

export type RangoPrecio = "hasta-100" | "100-200" | "200-300" | "mas-300";

export const RANGOS_PRECIO: Array<{ rango: RangoPrecio; nombre: string; min: number; max: number }> = [
  { rango: "hasta-100", nombre: "Hasta $100.000", min: 0, max: 100_000 },
  { rango: "100-200", nombre: "$100.000 a $200.000", min: 100_000, max: 200_000 },
  { rango: "200-300", nombre: "$200.000 a $300.000", min: 200_000, max: 300_000 },
  { rango: "mas-300", nombre: "Más de $300.000", min: 300_000, max: Infinity },
];

const VALIDOS = new Set<string>(RANGOS_PRECIO.map((r) => r.rango));

export function rangosValidos(valores: string[]): RangoPrecio[] {
  return Array.from(new Set(valores.filter((v) => VALIDOS.has(v)))) as RangoPrecio[];
}

/** ¿Este precio cae en alguno de los rangos? Sin rangos, todo sirve; sin precio, no. */
export function cumplePrecio(precio: number | null | undefined, rangos: RangoPrecio[]): boolean {
  if (rangos.length === 0) return true;
  if (!precio) return false;
  return RANGOS_PRECIO.some((r) => rangos.includes(r.rango) && precio > r.min && precio <= r.max);
}
