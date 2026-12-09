// =====================================================================
// Cómo se arma un outfit (diciembre de 2026, Juliana: "le pregunto por
// la combinación de una falda y me dice que con un jean"). Cada prenda
// tiene su lugar en el cuerpo, y un outfit lleva UNA de abajo (o una
// pieza completa), nunca dos. Lola (lib/asesora.ts) lo usa para revisar
// lo que sugiere antes de mostrarlo.
// =====================================================================

export type Rol = "arriba" | "abajo" | "completa" | "capa" | "zapatos" | "accesorio";

// El orden importa: "chaqueta de jean" es capa y "camisa de jean" es de
// arriba, aunque digan jean.
const ROLES: Array<[Rol, RegExp]> = [
  ["capa", /\b(blazer|chaqueta|abrigo|gabardina|trench|c[aá]rdigan|cardigan|chaleco|kimono|cazadora|chamarra|sobretodo|poncho|ruana|capa)\b/i],
  ["completa", /\b(vestido|enterizo|jumpsuit|overol|braga|mono)\b/i],
  ["arriba", /\b(blusa|camisa|camiseta|top|crop|body|bodysuit|su[eé]ter|sweater|buzo|polo|camisilla|esqueleto|bustier|cors[eé]|corset|t-?shirt)\b/i],
  ["zapatos", /\b(zapatos?|tenis|sandalias?|botas?|botines?|tacones?|tac[oó]n|mocasines?|baletas?|balerinas?|bailarinas?|stilettos?|zuecos?|alpargatas?|plataformas?|slingbacks?)\b/i],
  ["abajo", /\b(falda|faldas|minifalda|pantal[oó]n|pantalones|jeans?|short|shorts|bermudas?|culotte|leggings?|joggers?|palazzo)\b/i],
  ["accesorio", /\b(bolso|cartera|cintur[oó]n|correa|aretes|collar|pa[nñ]uelo|bufanda|sombrero|gafas|reloj|pulsera|anillo|gorra|diadema)\b/i],
];

/** Dónde va en el cuerpo la prenda (null si no se reconoce). */
export function rolDePrenda(tipo: string): Rol | null {
  for (const [rol, re] of ROLES) if (re.test(tipo)) return rol;
  return null;
}

/** Con qué NO se combina una prenda de cada lugar. */
const NO_VA_CON: Partial<Record<Rol, Rol[]>> = {
  abajo: ["abajo", "completa"],
  completa: ["abajo", "arriba", "completa"],
  arriba: ["completa"],
};

const NOMBRE_ROL: Record<Rol, string> = {
  arriba: "prenda de arriba",
  abajo: "prenda de abajo",
  completa: "pieza completa (vestido o enterizo)",
  capa: "capa",
  zapatos: "zapatos",
  accesorio: "accesorio",
};

// "Chaqueta de jean", "camisa de jean"...: ahí jean es la tela, no la prenda.
const TELA_JEAN = /\b(chaqueta|camisa|chaleco|blusa|vestido|falda|bolso|overol|enterizo|tela|tono|azul)\s+(de\s+)?(jean|jeans|mezclilla|denim)\b/gi;

/**
 * Qué está mal en lo que Lola propone para combinar con la prenda base:
 * otra prenda que ocupa el mismo lugar (una falda con un jean, un vestido
 * con un pantalón) o dos de abajo entre las sugeridas. Mira las prendas
 * sugeridas y también el texto (ahí puede decir "con tu jean").
 */
export function problemasDelOutfit(
  base: string,
  sugeridas: Array<{ tipo: string }>,
  texto: string
): string[] {
  const rolBase = rolDePrenda(base);
  const problemas: string[] = [];
  const prohibidos = (rolBase && NO_VA_CON[rolBase]) || [];

  for (const s of sugeridas) {
    const rol = rolDePrenda(s.tipo);
    if (rol && prohibidos.includes(rol)) {
      problemas.push(`sugeriste "${s.tipo}" (${NOMBRE_ROL[rol]}) para combinar con "${base}" (${NOMBRE_ROL[rolBase!]})`);
    }
  }
  const deAbajo = sugeridas.filter((s) => ["abajo", "completa"].includes(rolDePrenda(s.tipo) ?? ""));
  if (deAbajo.length > 1) {
    problemas.push(`sugeriste dos prendas de abajo a la vez (${deAbajo.map((s) => s.tipo).join(" y ")})`);
  }

  // En el texto: si la base es de abajo, no puede proponer otra de abajo.
  if (rolBase === "abajo" || rolBase === "completa") {
    const palabraBase = (base.match(ROLES.find(([r]) => r === rolBase)![1]) ?? [""])[0].toLowerCase();
    const limpio = texto.replace(TELA_JEAN, " ");
    const abajo = ROLES.find(([r]) => r === "abajo")![1];
    const otra = (limpio.match(new RegExp(abajo.source, "gi")) ?? [])
      .map((m) => m.toLowerCase())
      .find((m) => !m.startsWith(palabraBase.slice(0, 5)));
    if (otra) problemas.push(`en el texto propones "${otra}" con "${base}", y son dos prendas de abajo`);
  }
  return problemas;
}

/** Saca de la conversación la prenda que la clienta quiere combinar ahora. */
export function prendaQueCombina(ultimoDeElla: string, base?: string): string {
  const deAbajoOCompleta = /\b(falda|minifalda|pantal[oó]n|jeans?|short|bermuda|vestido|enterizo|jumpsuit|blusa|camisa|camiseta|top|su[eé]ter|blazer|chaqueta)\b[^.,;?!]{0,30}/i;
  const m = ultimoDeElla.match(deAbajoOCompleta);
  // Solo la prenda y cómo es ("falda negra plisada"), sin lo que sigue
  // ("... con una chaqueta"), que confundiría de qué prenda se trata.
  return m ? m[0].split(/\s(?:con|para|y|o|que|en|de color)\s/i)[0].trim() : (base ?? "");
}
