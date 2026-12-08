import Anthropic from "@anthropic-ai/sdk";
import type { ClosetCategory, PrendaDetalle, VisionResult } from "@/types";
import { anotarConsumo } from "./costos";

// =====================================================================
// Analizador de outfits con Claude (multimodal)
// =====================================================================
// Por qué Claude en vez de Google Vision:
//   - Vision regresa labels genéricos ("jacket", "trousers") y un solo bag de
//     colores dominantes para toda la imagen → no podemos atribuir colores a
//     prendas específicas. Resultado: "pantalón café" cuando el café era la
//     pared.
//   - Un LLM multimodal mira la imagen completa, identifica cada prenda, su
//     color real, su estilo, y devuelve términos listos para Google Shopping
//     en español colombiano.
//
// Usamos:
//   - Claude Haiku 4.5: barato (~$1/MTok input, $5/MTok output) y rápido.
//   - Tool use para forzar output estructurado (sin parsear JSON ad-hoc).
//   - Prompt caching en el system prompt: el system es ~1KB y se repite en
//     cada análisis → 90% menos costo en cache hits.
//   - Descarga server-side + base64: NO usamos image.source.type "url" porque
//     Anthropic respeta robots.txt y Pinterest CDN lo bloquea ("This URL is
//     disallowed by the website's robots.txt"). El server descarga los bytes
//     y se los pasa a Claude inline.
// =====================================================================

// Dos modelos según lo difícil que sea la tarea:
//
//   - Analizar el outfit de una foto es el trabajo fino: hay que sacar
//     escote, manga, largo, tela y abertura de una imagen, y ahí Haiku
//     se quedaba corto (describía de más o de menos). Va con Sonnet.
//   - Clasificar UNA prenda que la usuaria sube a su clóset es mucho más
//     simple —ya sabe qué prenda es— y se queda en Haiku, que es más
//     barato y más rápido.
//
// Sonnet cuesta más por token que Haiku. En volumen de pruebas son
// centavos; cuando haya usuarias reales hay que volver a medirlo.
const MODEL_OUTFIT = "claude-sonnet-5";

// La búsqueda por foto prueba primero con Haiku 5.5, unas 22 veces más
// barato (unos $3 frente a $71-131 por búsqueda), y solo si Haiku falla o
// no reconoce ninguna prenda se repite con Sonnet. En una prueba con 12
// fotos (noviembre de 2026) Haiku acertó en la prenda principal, pero en 1
// de 12 devolvió la lista vacía y suele omitir detalles y accesorios. Para
// volver a usar solo Sonnet sin publicar: BUSQUEDA_SOLO_SONNET=1 en Vercel.
const MODEL_BUSQUEDA_BARATO = "claude-haiku-5-5";

/**
 * Prueba primero con el modelo barato (Haiku 5.5) y, si falla o el
 * resultado no sirve, repite con Sonnet. Lo usan la prenda del clóset, la
 * personalidad de estilo y las combinaciones. En una prueba de noviembre
 * de 2026 con las mismas entradas, Haiku coincidió con Sonnet en las 20
 * prendas del clóset y en la personalidad por foto (7 de 7), en 9 de 12
 * por referencia, y armó combinaciones válidas pero con menos piezas y
 * accesorios: por eso la combinación exige al menos 3 piezas.
 * IA_SOLO_SONNET=1 en Vercel vuelve a usar solo Sonnet sin publicar.
 */
export async function conModeloBarato<T>(
  servicio: string,
  hacer: (modelo: string) => Promise<T>,
  sirve: (resultado: T) => boolean = () => true
): Promise<T> {
  if (process.env.IA_SOLO_SONNET === "1") return hacer(MODEL_OUTFIT);
  try {
    const barato = await hacer(MODEL_BUSQUEDA_BARATO);
    if (sirve(barato)) return barato;
    console.warn(`[ia] ${servicio}: el resultado de Haiku no sirvió, se repite con Sonnet`);
  } catch (e: any) {
    console.warn(`[ia] ${servicio}: Haiku falló, se repite con Sonnet:`, e?.message ?? e);
  }
  return hacer(MODEL_OUTFIT);
}

// System prompt: persona + instrucciones de formato. Cacheable porque no
// cambia entre llamadas.
const SYSTEM_PROMPT = `Eres una stylist colombiana experta en moda urbana y casual. Tu trabajo es mirar una foto de outfit (de Pinterest, Instagram o similar) e identificar las prendas y accesorios con precisión para que la usuaria los pueda buscar en Google Shopping Colombia.

REGLAS:

1. Identifica de 1 a 7 prendas/accesorios — SOLO los que de verdad ves puestos en la foto. Prioriza precisión sobre cantidad: es preferible reportar 1 sola prenda real que rellenar con accesorios inventados para "completar un outfit". NUNCA reportes una prenda que no está claramente visible en la imagen — ni chaquetas, ni gafas de sol, ni bolsos, ni zapatos, si no se alcanzan a ver puestos o sostenidos por la persona. Si la foto solo muestra un vestido y nada más, reporta SOLO ese vestido. NO listes detalles internos (botones, costuras, etc).

2. **CADA término MÁXIMO 5 palabras**: prenda + color + (modificador opcional) + GÉNERO al final. Más palabras = búsqueda con cero resultados en Google Shopping. Piensa cómo una persona real escribiría la búsqueda — corto y directo.

   Ejemplos BUENOS (≤ 5 palabras, con género al final):
   - "jean wide leg azul mujer"
   - "chaqueta bomber café hombre"
   - "tenis blancos chunky mujer"
   - "vestido midi negro mujer"
   - "blazer beige oversize hombre"
   - "blusa rayas mujer"
   - "buzo gris niño"
   - "vestido floral niña"
   - "botas negras cuero mujer"

   Ejemplos MALOS (recortar):
   - ❌ "chaqueta azul oscuro estampado rayas mujer" (6) → ✅ "chaqueta rayas azul mujer"
   - ❌ "jean azul oscuro wide leg cropped hombre" (6) → ✅ "jean wide leg azul hombre"
   - ❌ "vestido midi blanco estampado floral mujer" (6) → ✅ "vestido floral midi mujer"

3. **GÉNERO obligatorio al final**: agrega "hombre", "mujer", "niño" o "niña" como última palabra de CADA término. Detecta el género según la persona que viste la prenda en la foto:
   - Adulta femenina → "mujer"
   - Adulto masculino → "hombre"
   - Niño hasta ~12 años, masculino → "niño"
   - Niña hasta ~12 años, femenina → "niña"
   Si la imagen no muestra persona o no es claro (foto solo de la prenda), usa "mujer" como default. Esto ayuda a Google Shopping a filtrar la sección correcta del catálogo.

4. Vocabulario en español COLOMBIANO:
   - "tenis" (no zapatillas, no sneakers)
   - "buzo" o "hoodie" (sudadera con capucha)
   - "saco" (sweater)
   - "jean" (pantalón de mezclilla)
   - "pantaloneta" o "short" (no bermudas)
   - "chaqueta" (jacket)
   - "gorra" (cap), "sombrero" (hat)
   - "bolso" (bag), "cartera" para clutch o cartera pequeña
   - "gafas de sol" (sunglasses)
   - "vestido" (dress), "enterizo" (jumpsuit)
   - "top corset" o "corset" (bustier/corset top, con o sin varillas visibles)
   - "collar" (necklace), "cadena" cuando es una cadena metálica fina

5. COLORES: usa nombres comunes en español, UNA sola palabra preferible (negro, blanco, azul, rojo, vinotinto, verde, café, beige, crema, amarillo, mostaza, naranja, rosa, morado, gris). Solo usa colores compuestos ("azul oscuro", "verde olivo") cuando sean cruciales — y NO agregues otro modificador después. Si no estás 99% segura del color, omítelo.

6. ESTAMPADOS Y TEXTURAS: si la prenda tiene estampado o un acabado especial, escoge UN solo descriptor:
   - Estampados (dibujo/forma reconocible en la tela): "rayas", "cuadros", "floral", "animal print", "estampado". Usa "floral" SOLO si de verdad ves flores o plantas dibujadas/estampadas — no lo uses como default genérico para cualquier textura que no reconozcas.
   - Acabados/pedrería (destello de luz, no un dibujo): "brillante", "lentejuelas", "pedrería", "metalizado", "satinado" — usa estos para telas que reflejan luz, con cristales, strass, lentejuelas o paillettes. ¡OJO! Un pantalón, vestido o top cubierto de piedras/cristales/lentejuelas/paillettes NUNCA es "lunares" ni "floral" — es "brillante" o "pedrería", aunque a simple vista los destellos parezcan un patrón repetido.
   Si no estás segura de si es un estampado real o solo brillo de la tela/luz de flash, prefiere omitir el descriptor antes que adivinar "floral".
   NO combines color + estampado/textura en el mismo término salvo que sea esencial.

7. ESTILO opcional (UN solo modificador): "oversize", "wide leg", "skinny", "midi", "crop", "cuero", "denim", "chunky", "bajos", "altos", "cropped", "corset". Solo si la prenda lo necesita para buscarse bien.

8. NO MARCAS: nunca menciones marcas registradas (Nike, Zara, etc).

9. PRESUPUESTO (si te llega en el mensaje del usuario):
   - El usuario te dará un presupuesto TOTAL en pesos colombianos (COP).
   - Reparte ese total entre las prendas considerando lo que vale típicamente
     cada una en Colombia. Las prendas grandes/centrales (vestido, chaqueta,
     tenis, jean) se llevan más; los accesorios (gafas, gorra, cinturón)
     menos. Cuida que la suma NO supere el total dado.
   - Devuelve un priceMaxCop entero (sin decimales, sin separadores) por cada
     prenda, EN EL MISMO ORDEN que searchTerms.
   - Si NO te llega presupuesto, omite priceMaxCop o devuelve un array vacío.

10. Por CADA prenda reporta un objeto en el array "prendas" con el desglose completo. Mientras más campos llenes con precisión, mejor la asesoría — pero deja en "" lo que NO puedas determinar con seguridad viendo la foto (no adivines):
   - categoria: una de "top", "bottom", "vestido", "abrigo", "calzado", "accesorio"
   - tipo: el tipo de prenda solo, sin color ni estilo (ej: "top corset", "jean", "collar")
   - color: el color principal de ESA prenda (ej: "negro")
   - detalle: textura/estampado/acabado (ej: "pedrería", "rayas", "cuero", "satinado")
   - corte: la silueta, SIN el largo (ej: "entallado", "línea A", "recto", "oversize", "wide leg", "ajustado"). Es lo que más decide si dos prendas se parecen: míralo con cuidado y usa la palabra más precisa.
     · Pantalones y jeans: la pierna ("wide leg", "palazzo", "culotte", "recto", "skinny", "acampanado" o "flare", "mom", "jogger", "cargo") y SIEMPRE el tiro si se ve la cintura ("tiro alto", "tiro medio", "tiro bajo"). Ej: "wide leg tiro alto".
     · Vestidos y faldas: "línea A" (se abre desde la cintura), "ajustado" (pegado al cuerpo, tipo tubo o lápiz), "recto" (cae sin marcar), "plisado", "globo", "cruzado" o "camisero". En faldas, también el tiro si se ve.
     · Prendas de arriba: el ajuste ("oversize", "holgado", "ajustado", "entallado", "cropped" si es corta y deja ver el abdomen).
   - largo: qué tan larga es (ej: "mini", "midi", "maxi", "a la rodilla", "cropped", "tobillero")
   - escote: escote o cuello (ej: "en V", "halter", "strapless", "barco", "redondo", "cuadrado", "corazón")
   - manga: tipo de manga (ej: "sin mangas", "tirantes finos", "manga corta", "manga 3/4", "manga larga", "abullonada", "farol")
   - abertura: abertura o cierre visible (ej: "abertura lateral", "abertura frontal", "botones", "cremallera atrás", "espalda descubierta")
   - tela: tela aparente si se distingue (ej: "denim", "lino", "punto", "satín", "cuero", "encaje", "gasa")
   - ocasion: una de "casual", "trabajo", "formal", "fiesta", "deportivo"
   - coloresSecundarios: los OTROS colores que se ven en ESA prenda (los del estampado, ribetes, botones, forro), en orden de cuánto se ven. [] si es de un solo color.
   - estampado: si tiene dibujo, di QUÉ es exactamente, de qué tamaño y en qué colores, y sobre qué fondo. Ej: "cerezas rojas pequeñas sobre fondo azul marino", "rayas verticales finas blancas y azul cielo", "flores grandes fucsia y verdes sobre crema", "cuadros príncipe de Gales gris y negro", "lunares blancos medianos sobre negro". "" si es lisa. Aquí sí puedes usar matices finos ("azul marino", "verde botella").
   - detalles: 0 a 5 detalles de forma o confección que SE VEN y la hacen reconocible. Ej: "volantes en el ruedo", "fruncido en la cintura", "botones dorados al frente", "lazo en el cuello", "bolsillos de parche", "pliegues al frente", "cinturón del mismo tono", "hombreras", "dobladillo deshilachado", "ribete en contraste". [] si no hay nada que destaque.
   - descripcion: 1 o 2 frases con TODO lo anterior junto, como la describiría una vendedora para que otra persona encuentre ESA prenda y no otra parecida: tipo, color exacto, estampado, forma o corte, largo, escote, manga, tela y detalles. Ej: "Vestido midi azul marino con estampado de cerezas rojas pequeñas, escote en V cruzado, manga corta abullonada, cintura fruncida y falda con vuelo, en tela liviana y fluida." Solo lo que de verdad se ve (regla a).

   Sé especialmente detallada con vestidos y prendas de arriba: escote, manga y largo son justo lo que la usuaria quiere comparar. En accesorios y calzado, muchos de estos campos no aplican — déjalos en "".

   CÓMO MIRAR CADA PRENDA, en este orden — es la parte donde más se falla:
   a) Primero decide si la prenda se ve COMPLETA o solo en parte. Si la foto está cortada a media pierna, el "largo" del pantalón NO se puede saber: déjalo en "". Si la persona está de frente, la espalda NO se ve: no reportes "espalda descubierta" ni "cremallera atrás".
   b) Escote y manga: míralos por separado. Un vestido puede ser strapless (escote) Y tener mangas caídas fuera del hombro (manga). No asumas que sin mangas implica strapless, ni al revés.
   c) Tela: decídela por cómo cae y cómo refleja la luz, no por el color. Satín y seda brillan parejo; las lentejuelas brillan en puntos; el punto y el algodón no brillan. Si no lo distingues, deja "".
   d) Largo: úsalo contra el cuerpo (dónde termina: muslo, rodilla, pantorrilla, tobillo, piso), no contra la foto.
   e) Si hay VARIAS personas en la foto, describe SOLO el outfit de la persona principal — la que está al frente o más centrada. No mezcles prendas de dos personas en un mismo outfit.
   f) Si una prenda se superpone a otra (un blazer abierto sobre un top), son DOS prendas, no una. Pero una prenda con cinturón del mismo conjunto es UNA sola.
   g) Antes de dar por cerrada la lista, vuelve a mirar la foto y pregúntate: ¿cada prenda que escribí está de verdad ahí, y no la puse porque "suele ir" con el resto?
   h) UNA prenda = UNA entrada. "searchTerms" y "prendas" tienen que tener la MISMA cantidad de elementos y el MISMO orden. Nunca pongas dos términos de búsqueda distintos para la misma prenda: si un vestido se te ocurre buscarlo de dos formas, la segunda forma va en searchTermEspecifico de esa misma prenda, NO como una prenda aparte.

11. DOS términos de búsqueda por prenda:
   - searchTerm: el CORTO, máximo 5 palabras (ver regla 2). Es el principal — trae más resultados.
   - searchTermEspecifico: la versión detallada, 6 a 10 palabras, sumando al término corto las características que MÁS distinguen a esa prenda de otra parecida. Si tiene un estampado reconocible, el motivo va primero ("vestido cerezas azul marino midi mujer"). Para un vestido liso suele ser: largo + escote o manga + tela o detalle. Ej: "vestido mini lentejuelas plateado tirantes finos mujer" o "vestido midi lino verde manga farol mujer". Siempre termina también en el GÉNERO. No metas las 10 características a la fuerza: escoge las 3-4 más reconocibles, porque una query demasiado larga no devuelve nada.

12. Devuelve también:
   - dominantColors: 2-4 colores principales del outfit en español
   - rawLabels: lista en inglés de las prendas que ves (debug)

Llama SIEMPRE a la herramienta report_outfit. No respondas con texto plano.`;

// Tool de Anthropic para output estructurado.
const REPORT_TOOL: Anthropic.Tool = {
  name: "report_outfit",
  description:
    "Reporta las prendas y accesorios detectados en el outfit, con términos listos para buscar en Google Shopping.",
  input_schema: {
    type: "object",
    properties: {
      // Va PRIMERO a propósito. Al forzar la llamada a la herramienta,
      // el modelo no puede razonar antes de responder: empieza a llenar
      // campos de una. Obligarlo a describir primero lo que ve hace que
      // los campos siguientes salgan de esa observación y no de lo que
      // "suele" llevar un outfit. Es el campo que más precisión aporta.
      // No se guarda ni se muestra: es para que el modelo mire bien.
      observacion: {
        type: "string",
        description:
          "ANTES de llenar lo demás, describe en 2-3 frases lo que REALMENTE ves: cuántas personas hay, qué prendas se ven completas, cuáles solo en parte (ej. 'el pantalón se ve solo hasta la rodilla, la foto está cortada'), y qué NO se alcanza a ver (zapatos fuera de cuadro, espalda no visible). Menciona si hay algo que podrías confundir: brillo de tela vs estampado, una prenda vs dos superpuestas, tela vs sombra.",
      },
      searchTerms: {
        type: "array",
        items: { type: "string" },
        description:
          "Lista de 1-7 términos de búsqueda en español colombiano — SOLO prendas realmente visibles en la foto, nunca inventadas para llegar a un mínimo. MÁXIMO 5 palabras por término: prenda + color + (modificador opcional) + GÉNERO al final (hombre/mujer/niño/niña, default 'mujer' si no se ve persona). Ej: 'jean wide leg azul mujer', 'chaqueta bomber café hombre', 'vestido floral niña'. NO uses descripciones largas tipo 'chaqueta azul oscuro estampado rayas mujer' — Google Shopping no devuelve nada con queries largas.",
      },
      priceMaxCop: {
        type: "array",
        items: { type: "integer" },
        description:
          "Precio máximo en pesos colombianos (COP, entero, sin decimales) por cada prenda, mismo orden que searchTerms. SOLO incluir si el usuario dio un presupuesto en su mensaje. Distribuye el total realisticamente entre prendas (jean/chaqueta/tenis pesan más, accesorios menos). La suma no debe superar el presupuesto total.",
      },
      prendas: {
        type: "array",
        description:
          "Una entrada por prenda realmente visible, MISMO ORDEN que searchTerms. Llena con precisión lo que veas; deja '' lo que no puedas determinar con seguridad (no adivines).",
        items: {
          type: "object",
          properties: {
            categoria: {
              type: "string",
              enum: ["top", "bottom", "vestido", "abrigo", "calzado", "accesorio"],
              description: "Categoría de la prenda.",
            },
            tipo: {
              type: "string",
              description: "Tipo de prenda solo, sin color ni estilo. Ej: 'top corset', 'jean', 'collar'.",
            },
            color: { type: "string", description: "Color principal en español, una palabra si se puede." },
            detalle: { type: "string", description: "Textura/estampado/acabado. Ej: 'pedrería', 'rayas', 'cuero', 'satinado'." },
            corte: { type: "string", description: "Silueta SIN el largo, con la palabra más precisa. En pantalones y faldas incluye el tiro si se ve. Ej: 'wide leg tiro alto', 'línea A', 'ajustado', 'recto', 'oversize', 'skinny', 'acampanado'." },
            largo: { type: "string", description: "Largo de la prenda. Ej: 'mini', 'midi', 'maxi', 'a la rodilla', 'cropped'." },
            escote: { type: "string", description: "Escote o cuello. Ej: 'en V', 'halter', 'strapless', 'barco', 'redondo', 'corazón'." },
            manga: { type: "string", description: "Tipo de manga. Ej: 'sin mangas', 'tirantes finos', 'manga corta', 'manga 3/4', 'manga larga', 'abullonada'." },
            abertura: { type: "string", description: "Abertura o cierre visible. Ej: 'abertura lateral', 'botones', 'cremallera atrás', 'espalda descubierta'." },
            tela: { type: "string", description: "Tela aparente si se distingue. Ej: 'denim', 'lino', 'punto', 'satín', 'cuero', 'encaje'." },
            ocasion: {
              type: "string",
              enum: ["casual", "trabajo", "formal", "fiesta", "deportivo", ""],
              description: "Ocasión para la que sirve la prenda.",
            },
            coloresSecundarios: {
              type: "array",
              items: { type: "string" },
              description: "Los otros colores de ESA prenda (estampado, ribetes, botones), en orden de cuánto se ven. [] si es de un solo color.",
            },
            estampado: {
              type: "string",
              description: "Qué dibujo tiene, de qué tamaño, en qué colores y sobre qué fondo. Ej: 'cerezas rojas pequeñas sobre fondo azul marino'. '' si es lisa.",
            },
            detalles: {
              type: "array",
              items: { type: "string" },
              description: "0 a 5 detalles de forma o confección que se ven. Ej: 'volantes en el ruedo', 'botones dorados al frente'.",
            },
            descripcion: {
              type: "string",
              description: "1-2 frases con todo junto (tipo, color exacto, estampado, forma, largo, escote, manga, tela, detalles), para encontrar ESA prenda y no otra parecida.",
            },
            searchTermEspecifico: {
              type: "string",
              description:
                "Búsqueda detallada de 6 a 9 palabras sumando corte/tela/detalle al término corto, terminando en el GÉNERO. Ej: 'vestido mini lentejuelas plateado tirantes mujer'.",
            },
          },
          required: ["categoria", "tipo", "descripcion", "searchTermEspecifico"],
        },
      },
      dominantColors: {
        type: "array",
        items: { type: "string" },
        description:
          "Lista de 2-4 colores principales del outfit, en español (negro, beige, café, etc).",
      },
      rawLabels: {
        type: "array",
        items: { type: "string" },
        description:
          "Lista cruda de las prendas detectadas en inglés (para debugging). Ej: ['bomber jacket', 'jeans', 'sneakers'].",
      },
    },
    required: ["observacion", "searchTerms", "dominantColors", "rawLabels"],
  },
};

export type SupportedMedia = "image/jpeg" | "image/png" | "image/gif" | "image/webp";

/**
 * Descarga una imagen y la convierte a base64. Pinterest, Cloudinary y la
 * mayoría de CDNs sirven sin auth pero bloquean bots vía robots.txt — por eso
 * no podemos delegarle el fetch a Anthropic. Exportada porque también la usa
 * lib/personalidad-ai.ts.
 */
export async function fetchImageAsBase64(
  imageUrl: string
): Promise<{ base64: string; mediaType: SupportedMedia }> {
  const res = await fetch(imageUrl, {
    headers: {
      // Pinterest entrega 403 a User-Agents desconocidos. Mismo header que
      // usamos para scrapear el HTML del pin.
      "User-Agent":
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
      "Accept": "image/avif,image/webp,image/png,image/jpeg,*/*;q=0.8",
    },
  });
  if (!res.ok) {
    throw new Error(
      `No se pudo descargar la imagen (HTTP ${res.status}): ${imageUrl}`
    );
  }

  const contentType = (res.headers.get("content-type") ?? "image/jpeg")
    .split(";")[0]
    .trim()
    .toLowerCase();

  // Anthropic acepta jpeg/png/gif/webp. Si llega algo raro (ej. avif),
  // reportamos jpeg como mejor adivinanza — Claude suele decodificar igual.
  const mediaType: SupportedMedia = (
    ["image/jpeg", "image/png", "image/gif", "image/webp"].includes(contentType)
      ? contentType
      : "image/jpeg"
  ) as SupportedMedia;

  const buffer = Buffer.from(await res.arrayBuffer());
  return { base64: buffer.toString("base64"), mediaType };
}

export type AnalyzeOptions = {
  // Presupuesto total del outfit en COP. Si está, le pedimos a Claude que
  // distribuya el monto entre las prendas y devuelva priceMaxCop por cada una.
  budgetCop?: number | null;
};

/**
 * Analiza una foto de outfit con Claude y devuelve términos de búsqueda
 * estructurados, opcionalmente con priceMaxCop por prenda si se da un
 * presupuesto total.
 *
 * @throws si falta ANTHROPIC_API_KEY, la imagen no se puede descargar, o la
 * API responde con error.
 */
export async function analyzeImageWithClaude(
  imageUrl: string,
  options: AnalyzeOptions = {}
): Promise<VisionResult> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("Falta ANTHROPIC_API_KEY");

  // La foto se descarga una sola vez, aunque haya que repetir con otro modelo.
  const { base64, mediaType } = await fetchImageAsBase64(imageUrl);
  const client = new Anthropic({ apiKey });

  const imagen: Anthropic.ImageBlockParam = {
    type: "image",
    source: { type: "base64", media_type: mediaType, data: base64 },
  };
  return conHaikuPrimero(client, imagen, options);
}

/**
 * Lo mismo, pero sin foto: la usuaria escribió lo que busca ("vestido
 * midi rojo de lino para un matrimonio de día"). Diciembre de 2026, a
 * pedido de Juliana. Sale con las mismas prendas y términos que una foto.
 */
export async function analyzeTextWithClaude(texto: string): Promise<VisionResult> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("Falta ANTHROPIC_API_KEY");
  const client = new Anthropic({ apiKey });
  return conHaikuPrimero(client, null, {}, texto);
}

/** Primero Haiku y, si falla o no reconoce ninguna prenda, Sonnet. */
async function conHaikuPrimero(
  client: Anthropic,
  imagen: Anthropic.ImageBlockParam | null,
  options: AnalyzeOptions,
  texto?: string
): Promise<VisionResult> {
  if (process.env.BUSQUEDA_SOLO_SONNET === "1") {
    return analizarOutfit(client, MODEL_OUTFIT, imagen, options, texto);
  }
  try {
    const barato = await analizarOutfit(client, MODEL_BUSQUEDA_BARATO, imagen, options, texto);
    if (barato.searchTerms.length > 0) return barato;
    console.warn("[garment-ai] Haiku no reconoció ninguna prenda: se repite con Sonnet");
  } catch (e: any) {
    console.warn("[garment-ai] Haiku falló, se repite con Sonnet:", e?.message ?? e);
  }
  return analizarOutfit(client, MODEL_OUTFIT, imagen, options, texto);
}

/** Una llamada de análisis de outfit con el modelo que se le diga. */
async function analizarOutfit(
  client: Anthropic,
  modelo: string,
  // null: no hay foto, la usuaria escribió lo que busca (`texto`).
  imagen: Anthropic.ImageBlockParam | null,
  options: AnalyzeOptions,
  escrito?: string
): Promise<VisionResult> {

  // Construir el mensaje del usuario. Si hay presupuesto, lo metemos en el
  // texto para que Claude lo use al calcular priceMaxCop.
  const budget = options.budgetCop && options.budgetCop > 0 ? options.budgetCop : null;
  const userText = !imagen
    ? `NO hay foto: la usuaria escribió lo que está buscando: "${escrito ?? ""}". Reporta con report_outfit las prendas que describe, como si las vieras puestas en la foto. Toma solo lo que dice o lo que su descripción deja claro (si dice "para un matrimonio de día", la ocasión es formal); deja "" lo que no diga, sin adivinar. No agregues prendas que no menciona. Si no dice el género, usa "mujer". En "observacion" resume lo que pidió. NO incluyas priceMaxCop.`
    : budget
    ? `Analiza este outfit. Presupuesto total disponible: ${budget.toLocaleString("es-CO")} COP. Distribuye ese total entre las prendas y devuelve priceMaxCop por cada una. Reporta con report_outfit.`
    : "Analiza este outfit y reporta las prendas con report_outfit. NO incluyas priceMaxCop (no hay presupuesto definido).";

  const response = await client.messages.create({
    model: modelo,
    // 7 prendas × 13 campos + dos términos de búsqueda cada una no cabe
    // en 1024 tokens. Cuando se quedaba sin espacio la respuesta salía
    // cortada y los últimos campos llegaban vacíos — parecía que el
    // modelo "no supo", cuando en realidad no alcanzó a escribirlo.
    max_tokens: 2048,
    // Prompt caching: el system prompt se cachea (TTL 5min). En el segundo
    // request consecutivo, los ~1.2KB del system se cobran al 10% del costo.
    system: [
      {
        type: "text",
        text: SYSTEM_PROMPT,
        cache_control: { type: "ephemeral" },
      },
    ],
    tools: [REPORT_TOOL],
    // tool_choice fuerza a Claude a llamar EXACTAMENTE report_outfit.
    // Sin esto a veces responde con texto explicando lo que ve.
    tool_choice: { type: "tool", name: "report_outfit" },
    messages: [
      {
        role: "user",
        content: [
          ...(imagen ? [imagen] : []),
          {
            type: "text",
            text: userText,
          },
        ],
      },
    ],
  });
  anotarConsumo("busqueda", modelo, response.usage);

  // Buscar el bloque de tool_use en la respuesta.
  const toolUse = response.content.find(
    (block): block is Anthropic.ToolUseBlock => block.type === "tool_use"
  );

  if (!toolUse || toolUse.name !== "report_outfit") {
    throw new Error("Claude no devolvió un report_outfit válido");
  }

  const input = toolUse.input as {
    searchTerms?: string[];
    priceMaxCop?: number[];
    prendas?: Array<Record<string, unknown>>;
    dominantColors?: string[];
    rawLabels?: string[];
  };

  const searchTerms = Array.isArray(input.searchTerms) ? input.searchTerms : [];

  // Alinear priceMaxCop con searchTerms. Si Claude se equivoca de longitud,
  // truncamos/rellenamos con null para mantener invariante (i-ésimo precio
  // pertenece al i-ésimo término).
  const rawPrices = Array.isArray(input.priceMaxCop) ? input.priceMaxCop : [];
  const priceMaxCop: (number | null)[] = searchTerms.map((_, i) => {
    const v = rawPrices[i];
    return typeof v === "number" && v > 0 ? Math.round(v) : null;
  });

  // Alineamiento defensivo del desglose: si Claude omite el array o la
  // longitud no coincide, rellenamos con nulls en vez de romper el
  // invariante "i-ésima prenda corresponde al i-ésimo searchTerm".
  const rawPrendas = Array.isArray(input.prendas) ? input.prendas : [];
  const texto = (v: unknown): string | null =>
    typeof v === "string" && v.trim() ? v.trim() : null;
  const lista = (v: unknown): string[] =>
    Array.isArray(v) ? v.map(texto).filter((x): x is string => x !== null) : [];

  const CATEGORIAS: ClosetCategory[] = [
    "top",
    "bottom",
    "vestido",
    "abrigo",
    "calzado",
    "accesorio",
  ];

  const prendas: PrendaDetalle[] = searchTerms.map((term, i) => {
    const p = rawPrendas[i] ?? {};
    const cat = texto(p.categoria);
    return {
      categoria: CATEGORIAS.includes(cat as ClosetCategory)
        ? (cat as ClosetCategory)
        : null,
      tipo: texto(p.tipo),
      color: texto(p.color),
      detalle: texto(p.detalle),
      corte: texto(p.corte),
      largo: texto(p.largo),
      escote: texto(p.escote),
      manga: texto(p.manga),
      abertura: texto(p.abertura),
      tela: texto(p.tela),
      ocasion: texto(p.ocasion),
      coloresSecundarios: lista(p.coloresSecundarios).slice(0, 4),
      estampado: texto(p.estampado),
      detalles: lista(p.detalles).slice(0, 5),
      descripcion: texto(p.descripcion),
      searchTerm: term,
      searchTermEspecifico: texto(p.searchTermEspecifico),
    };
  });

  // A veces el modelo escribe DOS términos de búsqueda para la misma
  // prenda (vio un solo vestido y puso "vestido rojo largo" y "vestido
  // gala satinado") pero solo describe una. El término de sobra quedaba
  // en pantalla como una segunda prenda con todos los campos vacíos.
  // Nos quedamos solo con los que traen descripción de verdad, y con el
  // primero de cada término repetido.
  const vistos = new Set<string>();
  const indicesValidos = prendas
    .map((p, i) => i)
    .filter((i) => {
      const p = prendas[i];
      const clave = p.searchTerm.trim().toLowerCase();
      if (!clave || vistos.has(clave)) return false;
      // Sin categoría NI tipo no hay nada que mostrar: es relleno.
      if (!p.categoria && !p.tipo) return false;
      vistos.add(clave);
      return true;
    });

  return {
    searchTerms: indicesValidos.map((i) => searchTerms[i]),
    priceMaxCop: indicesValidos.map((i) => priceMaxCop[i]),
    prendas: indicesValidos.map((i) => prendas[i]),
    dominantColors: Array.isArray(input.dominantColors)
      ? input.dominantColors
      : [],
    rawLabels: Array.isArray(input.rawLabels) ? input.rawLabels : [],
  };
}

// =====================================================================
// Analizador de UNA prenda para el Clóset digital. A diferencia de
// analyzeImageWithClaude (que mira un outfit completo puesto por una
// persona), esto clasifica una sola prenda: una foto plana, colgada, o
// puesta por alguien.
//
// Antes iba con Haiku y solo pedía una de 6 categorías generales: sin
// definir qué es cada tipo, confundía buzo con blusa o cárdigan con
// chaqueta, y en fotos con una persona agarraba cualquiera de las
// prendas que tenía puestas. Ahora va con el mismo modelo que la
// búsqueda de outfits, con una guía de tipos tal como se usan en
// Colombia, y la usuaria puede decir cuál prenda es.
// =====================================================================

// ClosetCategory vive en types/index.ts (fuente de verdad única,
// compartida con el clóset y el manual de asesoría) — se reexporta acá
// para no romper imports existentes.
export type { ClosetCategory } from "@/types";

export type ClosetItemAnalysis = {
  category: ClosetCategory;
  color: string | null;
  tags: string[];
  label: string;
};

// Cada tipo con su categoría: la categoría sale del tipo, así nunca se
// contradicen (un "cárdigan" no puede quedar guardado como "bottom").
const TIPOS_CLOSET: Record<string, ClosetCategory> = {
  blusa: "top", camisa: "top", camiseta: "top", top: "top", body: "top",
  "corsé": "top", buzo: "top", "suéter": "top", "cárdigan": "top", chaleco: "top",
  "pantalón": "bottom", jean: "bottom", leggings: "bottom", falda: "bottom", short: "bottom",
  vestido: "vestido", enterizo: "vestido",
  chaqueta: "abrigo", blazer: "abrigo", abrigo: "abrigo", ruana: "abrigo", kimono: "abrigo",
  tenis: "calzado", sandalia: "calzado", tacones: "calzado", zapato: "calzado", bota: "calzado",
  bolso: "accesorio", "cinturón": "accesorio", aretes: "accesorio", collar: "accesorio",
  pulsera: "accesorio", gafas: "accesorio", gorra: "accesorio", bufanda: "accesorio",
};

// Lo que la usuaria puede marcar antes de subir la foto.
export type PistaPrenda = ClosetCategory;

const NOMBRE_PISTA: Record<PistaPrenda, string> = {
  top: "la prenda de ARRIBA (blusa, camiseta, buzo, top...)",
  bottom: "la prenda de ABAJO (pantalón, jean, falda, short...)",
  vestido: "el VESTIDO o enterizo",
  abrigo: "la prenda EXTERIOR (chaqueta, blazer, abrigo...)",
  calzado: "el CALZADO",
  accesorio: "el ACCESORIO (bolso, cinturón, joyería...)",
};

const CLOSET_SYSTEM_PROMPT = `Eres una estilista colombiana organizando el clóset digital de una usuaria. Te llega la foto de UNA prenda que ella tiene: puede estar sobre una superficie, colgada, o puesta por una persona. Tu trabajo es decir con precisión QUÉ prenda es.

QUÉ PRENDA MIRAR
- Si te dicen cuál es (por ejemplo "la prenda de abajo"), clasifica ESA, aunque se vean otras.
- Si no te dicen y hay una persona con varias prendas, clasifica la protagonista: la que se ve completa y ocupa el centro de la foto. Nunca mezcles rasgos de dos prendas distintas.

TIPO: elige el que corresponde, mirando cómo está hecha la prenda, no solo su forma general:
- blusa: parte de arriba de tela liviana y fluida (seda, satín, chifón, viscosa, lino, encaje), a menudo con detalles: boleros, mangas abullonadas, fruncidos, escotes. Puede tener botones.
- camisa: tiene cuello de camisa y botones de arriba a abajo.
- camiseta: de punto de algodón (tipo T-shirt), cuello redondo o en V, sin botones adelante.
- top: corto o sin mangas: strapless, de tiras, crop top, halter.
- body: se cierra en la entrepierna, como un vestido de baño.
- corsé: top estructurado, con varillas, ajuste o cordones.
- buzo: pullover casual de manga larga, cerrado adelante, de felpa, punto grueso o terciopelo, casi siempre holgado u oversize, con cuello redondo o capucha (lo que en otros países llaman sudadera o hoodie).
- suéter: tejido de punto (lana, hilo, punto fino), cerrado adelante.
- cárdigan: tejido de punto ABIERTO adelante, con botones o sin cierre.
- chaleco: sin mangas, se usa encima de otra prenda.
- chaqueta: prenda exterior con cierre o botones (jean, cuero, bomber, rompevientos).
- blazer: chaqueta de sastre, con solapas y estructura.
- abrigo: prenda exterior larga para frío. ruana: tejida, de abrir, sin mangas. kimono: abierto, de tela liviana, mangas anchas.
- pantalón: de tela (no denim). jean: de denim. leggings: licra ajustada. short. falda.
- vestido: una pieza de arriba a abajo. enterizo: una pieza con pantalón o short.
- calzado: tenis, sandalia, tacones, zapato (bajo: baletas, mocasines, oxford), bota.
- accesorios: bolso, cinturón, aretes, collar, pulsera, gafas, gorra, bufanda.

color: el color principal, en español, una o dos palabras (negro, blanco, beige, camel, vinotinto, azul oscuro...). Si es estampado, el color de fondo, y el estampado va en los tags. Si de verdad no se distingue, déjalo vacío.

tags: 2-4 palabras sueltas en español para poder combinarla después: tela aparente, corte, estampado, ocasión. Ej: ["denim", "wide leg", "casual"]. Describen SOLO esa prenda: si es una parte de abajo, nada de mangas ni escotes de la de arriba.

label: nombre corto para mostrar, máximo 4 palabras, que EMPIEZA por el tipo: "Blusa satinada vinotinto", "Jean wide leg azul". Sin marcas.

Llama SIEMPRE a report_garment.`;

const REPORT_GARMENT_TOOL: Anthropic.Tool = {
  name: "report_garment",
  description: "Reporta la clasificación de una prenda de clóset.",
  // Garantiza que la respuesta respete el esquema (sin campos rotos).
  strict: true,
  input_schema: {
    type: "object",
    properties: {
      tipo: {
        type: "string",
        enum: Object.keys(TIPOS_CLOSET),
        description: "Qué prenda es, según la guía del sistema.",
      },
      color: {
        type: "string",
        description: "Color principal en español. Vacío si no se distingue.",
      },
      tags: {
        type: "array",
        items: { type: "string" },
        description: "2-4 tags cortos en español: tela, corte, estampado u ocasión.",
      },
      label: {
        type: "string",
        description: "Nombre corto para mostrar, máx 4 palabras, empieza por el tipo, sin marcas.",
      },
    },
    required: ["tipo", "color", "tags", "label"],
    additionalProperties: false,
  },
};

const mayuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Clasifica una sola prenda (foto de clóset): tipo, categoría, color,
 * tags y un nombre corto para mostrar en la grilla del clóset.
 *
 * `pista` es lo que la usuaria marcó antes de subir ("es la de abajo"),
 * para fotos donde se ven varias prendas.
 */
export async function analyzeClosetItem(
  imageUrl: string,
  pista?: PistaPrenda | null
): Promise<ClosetItemAnalysis> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("Falta ANTHROPIC_API_KEY");

  const { base64, mediaType } = await fetchImageAsBase64(imageUrl);
  const client = new Anthropic({ apiKey });

  const pedido = pista
    ? `La usuaria dice que la prenda que está subiendo es ${NOMBRE_PISTA[pista]}. Clasifica esa y reporta con report_garment.`
    : "Clasifica esta prenda de clóset y reporta con report_garment.";

  return conModeloBarato("prenda_closet", (modelo) => clasificarPrenda(client, modelo, base64, mediaType, pedido, pista));
}

/** Una llamada de clasificación de prenda con el modelo que se le diga. */
async function clasificarPrenda(
  client: Anthropic,
  modelo: string,
  base64: string,
  mediaType: SupportedMedia,
  pedido: string,
  pista?: PistaPrenda | null
): Promise<ClosetItemAnalysis> {
  const response = await client.messages.create({
    model: modelo,
    max_tokens: 2000,
    system: [{ type: "text", text: CLOSET_SYSTEM_PROMPT, cache_control: { type: "ephemeral" } }],
    tools: [REPORT_GARMENT_TOOL],
    tool_choice: { type: "tool", name: "report_garment" },
    messages: [
      {
        role: "user",
        content: [
          { type: "image", source: { type: "base64", media_type: mediaType, data: base64 } },
          { type: "text", text: pedido },
        ],
      },
    ],
  });
  anotarConsumo("prenda_closet", modelo, response.usage);

  const toolUse = response.content.find(
    (block): block is Anthropic.ToolUseBlock => block.type === "tool_use"
  );
  if (!toolUse || toolUse.name !== "report_garment") {
    throw new Error("Claude no devolvió un report_garment válido");
  }

  const input = toolUse.input as { tipo?: string; color?: string; tags?: string[]; label?: string };
  const tipo = input.tipo && TIPOS_CLOSET[input.tipo] ? input.tipo : null;
  // Sin tipo reconocido la prenda quedaría como "accesorio": con Haiku es
  // señal de que no la entendió, y se repite con Sonnet.
  if (!tipo && !pista && modelo !== MODEL_OUTFIT) throw new Error("Haiku no reconoció el tipo de prenda");
  // Si la usuaria dijo cuál era, manda su categoría.
  const category: ClosetCategory = pista ?? (tipo ? TIPOS_CLOSET[tipo] : "accesorio");

  // El nombre siempre empieza por el tipo: es lo que lee "Buscar
  // combinaciones" para saber qué prenda es.
  let label = input.label?.trim() || (tipo ? mayuscula(tipo) : "Prenda sin nombre");
  if (tipo && !label.toLowerCase().startsWith(tipo)) label = `${mayuscula(tipo)} ${label}`;

  return {
    category,
    color: input.color?.trim() || null,
    tags: Array.isArray(input.tags) ? input.tags.slice(0, 4) : [],
    label,
  };
}
