// =====================================================================
// Las reglas de asesoría de imagen que se revisan en el código, no solo
// se le piden a Lola (diciembre de 2026: "todavía sigue alucinando").
// Orden de prioridad, de mayor a menor:
//   1. Colorimetría: lo que va cerca de la cara, en su paleta.
//   2. Silueta: nada de los cortes que no le favorecen.
//   3. Lo que quiere proyectar.
//   4. Tendencias y marcas, adaptadas a lo anterior.
// Lola (lib/asesora.ts) recibe el perfil técnico ya resuelto, las
// tendencias filtradas para ella, y lo que sugiere se revisa aquí; si
// algo choca con 1 o 2, responde de nuevo (y si insiste, no se muestra).
// =====================================================================

import { ESTACIONES, inferirEstacion, type Estacion } from "./image-consulting/colorimetria";
import { SILUETAS, inferirSiluetaPorMedidas, type Silueta } from "./image-consulting/morfologia";
import { TENDENCIAS } from "./tendencias";
import { rolDePrenda } from "./estructura-outfit";
import { coincideColor } from "./color-swatch";

/** Lo que va cerca de la cara: ahí manda la colorimetría. */
const CERCA_DE_LA_CARA = new Set(["arriba", "capa", "completa"]);

/** "negro puro" → "negro", "gris frío" → "gris": el color que se revisa. */
function colorBase(c: string): string {
  return c
    .toLowerCase()
    .replace(/\b(puro|cálido|calido|frío|frio)\b/g, "")
    .replace(/^amarillo mostaza$/, "mostaza")
    .trim();
}

const contiene = (texto: string, termino: string) =>
  new RegExp(`(^|[^a-záéíóúñ])${termino.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-záéíóúñ]|$)`, "i").test(texto);

// Los cortes que no le favorecen a cada silueta, como palabras que se
// pueden buscar en el nombre de la prenda (lo de morfologia.ts, en corto).
const CORTES_A_EVITAR: Partial<Record<Silueta, RegExp>> = {
  reloj_de_arena: /\b(oversize|oversized|holgad[oa]s?|sin forma|tipo bata)\b/i,
  pera: /\b(skinny|pitillo|cargo|leggings?)\b/i,
  manzana: /\b(crop|ombliguer[oa]|top corto|bodycon|cintur[oó]n ancho)\b/i,
  triangulo_invertido: /\b(hombreras?|abullonad[oa]s?|manga globo|mangas globo|escote barco|halter)\b/i,
};

export type PerfilTecnico = {
  estacion: Estacion | null;
  paletaPermitida: string[];
  coloresEvitar: string[];
  silueta: Silueta | null;
};

/** Su perfil técnico: estación y silueta (de lo guardado o de sus medidas). */
export function perfilTecnico(fila: any): PerfilTecnico {
  const estacion: Estacion | null =
    (fila?.estacion as Estacion | null) ??
    (fila?.subtono && fila?.contraste ? inferirEstacion(fila.subtono, fila.contraste) : null);
  const silueta: Silueta | null =
    (fila?.silueta as Silueta | null) ??
    (fila?.bust_cm && fila?.waist_cm && fila?.hip_cm
      ? inferirSiluetaPorMedidas(fila.bust_cm, fila.waist_cm, fila.hip_cm)
      : null);
  const paleta = estacion ? ESTACIONES[estacion] : null;
  return {
    estacion,
    paletaPermitida: paleta?.paletaRecomendada ?? [],
    coloresEvitar: (paleta?.coloresEvitar ?? []).map(colorBase),
    silueta: silueta && SILUETAS[silueta] ? silueta : null,
  };
}

/** El perfil técnico en texto, para Lola, con el orden de prioridad. */
export function perfilTecnicoEnTexto(p: PerfilTecnico): string {
  const s = p.silueta ? SILUETAS[p.silueta] : null;
  return [
    "PERFIL TÉCNICO (ya calculado; respétalo en este orden):",
    p.estacion
      ? `1. COLOR (lo primero): cerca de la cara (blusas, camisas, chaquetas, vestidos) SOLO colores de su paleta ${ESTACIONES[p.estacion].label}: ${p.paletaPermitida.join(", ")}, o neutros que no estén en la lista a evitar. A EVITAR cerca de la cara: ${p.coloresEvitar.join(", ")} (si le encantan, van abajo, en zapatos o en accesorios).`
      : "1. COLOR: no sabemos su estación todavía; pregúntale por su subtono antes de jugarte con colores fuertes cerca de la cara.",
    s
      ? `2. SILUETA ${s.label}: objetivo ${s.objetivoVisual} Le favorecen: ${s.prendasFavorecen.join("; ")}. EVITA: ${s.prendasEvitar.join("; ")}.`
      : "2. SILUETA: no la sabemos; si vas a sugerir cortes ajustados o con volumen, pregúntale primero.",
    "3. Lo que quiere proyectar decide texturas, caídas y qué tan estructurado.",
    "4. Tendencias y marcas, al final, y solo adaptadas a 1 y 2 (abajo verás cuáles le sirven).",
  ].join("\n");
}

/** Las tendencias, cruzadas con su color y su silueta. */
export function tendenciasParaElla(p: PerfilTecnico): string {
  const cortes = p.silueta ? CORTES_A_EVITAR[p.silueta] : undefined;
  return TENDENCIAS.map((t) => {
    const colorEvitado = (nombre: string) => p.coloresEvitar.some((e) => contiene(nombre.toLowerCase(), e));
    const coloresCara = t.colores.filter((c) => !colorEvitado(c.nombre)).map((c) => c.nombre);
    const coloresAbajo = t.colores.filter((c) => colorEvitado(c.nombre)).map((c) => c.nombre);
    const prendasSi = t.prendas.filter((x) => !(cortes && cortes.test(x)));
    const prendasNo = t.prendas.filter((x) => cortes && cortes.test(x));
    return [
      `${t.ano}: ${t.resumen}`,
      coloresCara.length ? `  Colores que le sirven cerca de la cara: ${coloresCara.join(", ")}.` : "",
      coloresAbajo.length ? `  Colores de tendencia SOLO abajo o en accesorios (no son de su paleta): ${coloresAbajo.join(", ")}.` : "",
      prendasSi.length ? `  Prendas de tendencia que le sirven: ${prendasSi.join("; ")}.` : "",
      prendasNo.length ? `  NO para su silueta: ${prendasNo.join("; ")}.` : "",
    ]
      .filter(Boolean)
      .join("\n");
  }).join("\n");
}

/**
 * Qué choca con su perfil en lo que Lola propone: un color que no es de
 * su paleta cerca de la cara (1) o un corte que no le favorece (2). Si
 * ella misma lo pidió en su último mensaje, no cuenta (Lola le dirá cómo
 * llevarlo).
 */
export function problemasDeEstilo(
  p: PerfilTecnico,
  sugeridas: Array<{ tipo: string; color?: string }>,
  loQuePidio: string
): string[] {
  const problemas: string[] = [];
  const pidio = loQuePidio.toLowerCase();
  for (const s of sugeridas) {
    const color = (s.color ?? "").toLowerCase();
    const rol = rolDePrenda(s.tipo);
    if (rol && CERCA_DE_LA_CARA.has(rol) && color) {
      const malo = p.coloresEvitar.find((e) => contiene(color, e) && !contiene(pidio, e));
      if (malo) {
        problemas.push(
          `"${s.tipo} ${s.color}" va cerca de la cara y el ${malo} no es de su paleta (${ESTACIONES[p.estacion!].label}); cámbialo por un color de su paleta o lleva ese color abajo o en un accesorio`
        );
      }
    }
    const cortes = p.silueta ? CORTES_A_EVITAR[p.silueta] : undefined;
    const corte = cortes ? `${s.tipo}`.match(cortes)?.[0] : undefined;
    if (corte && !pidio.includes(corte.toLowerCase())) {
      problemas.push(`"${s.tipo}" no le favorece a su silueta ${SILUETAS[p.silueta!].label} (${corte})`);
    }
  }
  return problemas;
}

// ---------------------------------------------------------------------
// El manual como límite (Juliana, diciembre de 2026: "que se alimente del
// manual... así tiene un limitante"). Lola recomienda desde el manual de
// la clienta; lo que se sale de sus colores no se muestra.
// ---------------------------------------------------------------------

/** Neutros que siempre caben (los de su lista a evitar los frena la regla 1). */
const NEUTROS = ["blanco", "crudo", "marfil", "beige", "arena", "camel", "nude", "gris", "negro", "azul oscuro", "azul marino", "azul jean", "denim"];

type ManualParaLola = {
  paleta?: Array<{ nombre: string }>;
  estilo?: Array<{ color?: string }>;
  basicos?: Array<{ color?: string }>;
  outfits?: Array<{ prendas?: Array<{ color?: string }> }>;
};

/** Los colores que salen del manual: su paleta, sus prendas y los neutros. */
export function coloresDelManual(m: ManualParaLola): string[] {
  const prendas = [...(m.estilo ?? []), ...(m.basicos ?? []), ...(m.outfits ?? []).flatMap((o) => o.prendas ?? [])];
  return Array.from(
    new Set(
      [...(m.paleta ?? []).map((c) => c.nombre), ...prendas.map((p) => p.color ?? ""), ...NEUTROS]
        .map((c) => c.toLowerCase().trim())
        .filter(Boolean)
    )
  );
}

/** Lo que Lola propone en un color que no sale del manual (salvo que ella lo pidió). */
export function problemasDelManual(
  permitidos: string[],
  sugeridas: Array<{ tipo: string; color?: string }>,
  loQuePidio: string
): string[] {
  if (permitidos.length === 0) return [];
  const pidio = loQuePidio.toLowerCase();
  const problemas: string[] = [];
  for (const s of sugeridas) {
    const color = (s.color ?? "").toLowerCase().trim();
    if (!color || pidio.includes(color)) continue;
    const enElManual = permitidos.some((p) => coincideColor(color, p) !== "no");
    if (!enElManual) {
      problemas.push(
        `"${s.tipo} ${s.color}": ese color no está en su manual. Usa uno de su manual: ${permitidos.slice(0, 12).join(", ")}`
      );
    }
  }
  return problemas;
}
