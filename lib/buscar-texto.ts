// =====================================================================
// El buscador de Promociones / Ver todo / Zapatos (Juliana, diciembre de
// 2026: "pongamos buscador en la página donde sale todo y las
// promociones"). Filtra por el nombre de la prenda y la tienda, sin IA:
// no tiene costo. Cada palabra tiene que aparecer (sin tildes, y da igual
// singular o plural: "blusas" encuentra "blusa").
// =====================================================================

const sinTildes = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

/** La raíz de la palabra: "blusas" → "blusa", "pantalones" → "pantalon". */
const raiz = (w: string) => (w.length > 4 && w.endsWith("es") ? w.slice(0, -2) : w.length > 3 && w.endsWith("s") ? w.slice(0, -1) : w);

// Palabras que no ayudan a buscar.
const VACIAS = new Set(["de", "del", "la", "el", "los", "las", "y", "con", "en", "para", "un", "una"]);

/** Las palabras de lo que escribió (máximo 6). */
export function palabrasDeBusqueda(q: string | null | undefined): string[] {
  return sinTildes(q ?? "")
    .split(/[^a-z0-9ñ]+/)
    .filter((w) => w.length > 1 && !VACIAS.has(w))
    .map(raiz)
    .slice(0, 6);
}

// Algunas tiendas titulan en inglés ("Cowboy Boots"): la palabra en
// español también encuentra la inglesa.
const TAMBIEN: Record<string, string[]> = {
  bota: ["boot"],
  botin: ["boot", "bootie"],
  sandalia: ["sandal"],
  tenis: ["sneaker", "tennis"],
  tacon: ["heel"],
  zapato: ["shoe"],
  bolso: ["bag"],
};

// Palabras de prenda: tienen que estar en el nombre de la prenda, no
// basta con el de la tienda ("jeans" no trae todo lo de Stop Jeans).
const DE_PRENDA = new Set([
  "jean", "pantalon", "blusa", "vestido", "falda", "short", "camisa", "camiseta", "chaqueta", "abrigo",
  "bota", "botin", "sandalia", "tenis", "zapato", "tacon", "top", "buzo", "saco", "body", "bolso",
  "enterizo", "jogger", "legging", "blazer", "chaleco", "crop", "sueter", "cardigan", "kimono", "bermuda",
]);

/**
 * ¿La prenda tiene todas las palabras? Cada una tiene que estar en el
 * nombre de la prenda; la que no es de prenda ("coralina") vale también
 * en el nombre de la tienda.
 */
export function cumpleBusqueda(palabras: string[], titulo: string | null | undefined, tienda?: string | null): boolean {
  if (palabras.length === 0) return true;
  const enTitulo = sinTildes(titulo ?? "");
  const enTienda = sinTildes(tienda ?? "");
  return palabras.every((w) => {
    const formas = [w, ...(TAMBIEN[w] ?? [])];
    if (formas.some((f) => enTitulo.includes(f))) return true;
    return !DE_PRENDA.has(w) && enTienda.includes(w);
  });
}
