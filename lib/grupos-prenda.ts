// =====================================================================
// Los grupos del filtro "Tipo de prenda" (diciembre de 2026, Juliana)
// =====================================================================
// Las tiendas clasifican fino (blusa, camisa, top, body...), pero en el
// filtro se escogen por grupo: "Blusas" trae blusas, camisas, tops y
// bodys. Lo escogido se guarda como la lista de tipos (lib/filtros-promos.ts)
// y así viaja al servidor (&prendas=), que no sabe de grupos.
//
// Zapatos tiene además un segundo filtro: tenis, zuecos, tacones...
// Esos van en la misma lista con "z-" adelante (z-zueco); escogidos,
// reemplazan a los tipos de calzado (ver cumplePrenda).
// Lo usan el servidor y el navegador: aquí no va nada más.
// =====================================================================

import { CALZADO, esCalzado } from "./calzado";

export type GrupoPrenda = { id: string; nombre: string; tipos: string[] };

export const GRUPOS_PRENDA: GrupoPrenda[] = [
  { id: "blusas", nombre: "Blusas", tipos: ["blusa", "camisa", "top", "body"] },
  { id: "camisetas", nombre: "Camisetas", tipos: ["camiseta"] },
  { id: "buzos", nombre: "Buzos", tipos: ["buzo", "sueter"] },
  { id: "chaquetas", nombre: "Chaquetas", tipos: ["cardigan", "chaqueta", "blazer", "abrigo"] },
  { id: "chalecos", nombre: "Chalecos", tipos: ["chaleco"] },
  { id: "vestidos", nombre: "Vestidos", tipos: ["vestido"] },
  { id: "enterizos", nombre: "Enterizos", tipos: ["enterizo"] },
  { id: "conjuntos", nombre: "Conjuntos", tipos: ["conjunto"] },
  { id: "pantalones", nombre: "Pantalones", tipos: ["pantalon"] },
  { id: "jeans", nombre: "Jeans", tipos: ["jean"] },
  { id: "faldas", nombre: "Faldas", tipos: ["falda"] },
  { id: "shorts", nombre: "Shorts", tipos: ["short"] },
  { id: "zapatos", nombre: "Zapatos", tipos: Array.from(CALZADO) },
];

// ---------------------------------------------------------------------
// Qué zapato es: por el tipo y por el nombre en la tienda
// ---------------------------------------------------------------------
export type SubtipoCalzado = "tenis" | "sandalia" | "bota" | "zueco" | "tacon" | "baleta" | "mocasin" | "otro";

export const SUBTIPOS_CALZADO: Array<{ sub: SubtipoCalzado; nombre: string }> = [
  { sub: "tenis", nombre: "Tenis" },
  { sub: "sandalia", nombre: "Sandalias" },
  { sub: "bota", nombre: "Botas" },
  { sub: "zueco", nombre: "Zuecos" },
  { sub: "tacon", nombre: "Tacones" },
  { sub: "baleta", nombre: "Baletas" },
  { sub: "mocasin", nombre: "Mocasines" },
  { sub: "otro", nombre: "Otros zapatos" },
];

const PREFIJO = "z-";
export const valorSub = (s: SubtipoCalzado) => PREFIJO + s;
export const esSubCalzado = (valor: string) => valor.startsWith(PREFIJO);

const sinTildes = (t: string) => t.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "");

export function subtipoCalzado(titulo: string, tipo: string | null | undefined): SubtipoCalzado {
  const t = sinTildes(titulo);
  if (tipo === "tenis") return "tenis";
  if (tipo === "bota" || /^(botas?|botin\w*|boots?)\b/.test(t)) return "bota";
  // Un zueco puede venir como zapato o como sandalia.
  if (/\b(zuecos?|suecos?|clogs?)\b/.test(t)) return "zueco";
  if (tipo === "sandalia") return "sandalia";
  if (/\b(tacon(es)?|stilettos?|pumps?|slingbacks?|heels?|heeled)\b/.test(t)) return "tacon";
  if (/\b(baletas?|balerinas?|bailarinas?|flats?)\b/.test(t)) return "baleta";
  if (/\b(mocasin(es)?|loafers?)\b/.test(t)) return "mocasin";
  return "otro";
}

/**
 * ¿La prenda pasa el filtro de tipo? `escogidos` son los tipos (blusa,
 * zapato...) y, si escogió qué zapatos, los z-... Con z-..., un zapato
 * pasa solo si es de esos; la ropa, si su tipo está.
 */
export function cumplePrenda(tipo: string | null | undefined, titulo: string, escogidos: Set<string>): boolean {
  if (!tipo) return false;
  if (esCalzado(tipo)) {
    const subs = Array.from(escogidos).filter(esSubCalzado);
    if (subs.length > 0) return escogidos.has(valorSub(subtipoCalzado(titulo, tipo)));
  }
  return escogidos.has(tipo);
}

/** Cuántos grupos hay escogidos (para el número del botón de Filtros). */
export function gruposEscogidos(escogidos: string[]): number {
  return GRUPOS_PRENDA.filter((g) =>
    g.id === "zapatos" ? escogidos.some((t) => esSubCalzado(t) || esCalzado(t)) : g.tipos.some((t) => escogidos.includes(t))
  ).length;
}
