import Anthropic from "@anthropic-ai/sdk";
import { supabaseAdmin } from "./supabase";
import { anotarConsumo } from "./costos";
import { gustosDe } from "./gustos";
import { votosDe } from "./estilo-propio";
import { esAccesorio, tiendasConCatalogo, type ProductoTienda } from "./catalogo-tiendas";
import { COLUMNAS_PERFIL, datosDesdeFila, expediente, loQueFalta } from "./manual-estilo";
import { PROYECCIONES, type Proyeccion } from "./image-consulting/proyeccion";
import { PERSONALIDADES, type Personalidad } from "./image-consulting/personalidad";
import { prendaQueCombina, problemasDelOutfit } from "./estructura-outfit";
import { SILUETAS } from "./image-consulting/morfologia";
import {
  coloresDelManual,
  perfilTecnico,
  perfilTecnicoEnTexto,
  problemasDelManual,
  problemasDeEstilo,
  tendenciasParaElla,
  type PerfilTecnico,
} from "./estilismo";
import { parsearManual } from "./manual-guardado";
import { manualDeSuEdad } from "./manual-estilo";
import { cuidarEdad as cuidarSuEdad, esJuvenil, reglaDeEdad } from "./edad-prendas";
import type { RangoEdad, Subtono, TonoPiel } from "@/types";

// =====================================================================
// Lola, la asesora de LoleardLola (diciembre de 2026, pedido de Juliana)
// =====================================================================
// La clienta llena su perfil en el formulario de Mi perfil. Lola toma
// eso, más todo lo que la app sabe de ella:
//   - lo que le gustó: corazones, me gusta / no me gusta de las
//     combinaciones, prendas que abrió en las tiendas (lib/gustos.ts);
//   - las tendencias (lib/tendencias.ts);
//   - las prendas de su clóset;
//   - los outfits que guardó y lo que ha buscado;
//   - sus marcas favoritas;
// y empieza la asesoría: le dice qué le favorece y por qué, le propone
// prendas REALES de las tiendas (se buscan en los catálogos, con foto,
// tienda y precio), y le pregunta lo que haga falta.
//
// Cada mensaje es UNA llamada a Haiku 5.5 con la conversación completa.
// Lo que Lola aprende en la conversación (por ejemplo, la edad que no
// había llenado) se guarda en su perfil.
//
// Memoria (supabase/migracion-memoria-lola.sql): la conversación, el
// hilo (la prenda base y la última de la que se habló, para no perder
// de qué prenda le preguntan) y lo que Lola ha aprendido de ella (colores
// favoritos, ocasiones...) quedan guardados por cuenta, para seguir en la
// próxima visita o en otro aparato.
//
// Solo con membresía (pedido de Juliana, diciembre de 2026).
// =====================================================================

// Haiku 5.5: Juliana no quiere Opus para Lola (diciembre de 2026).
export const MODELO_LOLA = "claude-haiku-5-5";
// Tope de mensajes de una conversación (de las dos).
export const MAX_MENSAJES = 60;
// Respuestas de Lola al día por persona.
export const MAX_RESPUESTAS_DIA = 120;
// Lo que se le manda a la IA de una conversación larga: los últimos.
const MENSAJES_A_LA_IA = 30;
// Lo que Lola recuerda de cada clienta (frases).
export const MAX_NOTAS = 40;
// Prendas que puede proponer en un mensaje (pocas: pedido de Juliana).
// Las fotos de las tiendas las busca la pantalla después
// (app/api/asesora/prendas).
const MAX_PRENDAS = 2;

export type DatosPerfil = {
  rangoEdad?: RangoEdad | null;
  bustCm?: number | null;
  waistCm?: number | null;
  hipCm?: number | null;
  heightCm?: number | null;
  tonoPiel?: TonoPiel | null;
  subtono?: Subtono | null;
  colorCabello?: string | null;
  largoCabello?: string | null;
  proyeccion?: Proyeccion | null;
  personalidad?: Personalidad | null;
  personalidadSecundaria?: Personalidad | null;
};

// si / no: títulos de las fotos de tienda que ella marcó "con esta sí" o "con esta no".
export type PrendaPropuesta = {
  tipo: string;
  color: string;
  porQue: string;
  productos?: ProductoTienda[];
  si?: string[];
  no?: string[];
};

export type Mensaje = { rol: "lola" | "clienta"; texto: string; prendas?: PrendaPropuesta[] };

/** De qué prenda vienen hablando. */
export type Hilo = { base?: string; ultima?: string };

export type RespuestaLola = {
  mensaje: string;
  opciones: string[];
  prendas: PrendaPropuesta[];
  datos: DatosPerfil;
  hilo: Hilo;
  aprendi: string[];
};

/** Prendas muy cortas o reveladoras. A Lola se le pide no sugerirlas desde
 * los 30; como el rango 25-34 parte en dos, el filtro duro va desde los 35. */

const RANGOS: RangoEdad[] = ["18-24", "25-34", "35-44", "45-54", "55-64", "65+"];
const TONOS: TonoPiel[] = ["blanca", "canela", "morena", "negra"];
const SUBTONOS: Subtono[] = ["frio", "calido", "neutro"];
const CABELLOS = ["negro", "castaño oscuro", "castaño claro", "rubio", "cobrizo", "canoso", "teñido"];
const LARGOS = ["muy corto", "corto", "media melena", "largo", "muy largo"];

const lista = (r: Record<string, { label: string }>) =>
  Object.entries(r)
    .map(([k, v]) => `"${k}" (${v.label})`)
    .join(", ");

const SISTEMA = `Eres Lola, la asesora de imagen de LoleardLola, una app colombiana de moda que encuentra la ropa en las tiendas colombianas. Hablas en español de Colombia, cálida, cercana y segura, tuteando, como una amiga que sabe mucho de moda. Nada de tecnicismos.

Recibes el EXPEDIENTE de la clienta: su perfil (lo que llenó en el formulario), su paleta de colorimetría, lo que le gustó y lo que descartó en la app, su clóset, los outfits que guardó, lo que ha buscado, sus marcas favoritas, las tendencias, LO QUE YA SABES DE ELLA de conversaciones anteriores y EL HILO (de qué prenda vienen hablando). Úsalo todo: se tiene que notar que la conoces y que te acuerdas de ella.

PREGUNTA MUCHO, NO SUPONGAS:
- Antes de sugerir, conoce lo que necesitas: para qué ocasión o momento es, sus colores favoritos, qué le gusta ponerse y qué no se pondría nunca, su presupuesto si importa. Lo que ya está en el expediente o en LO QUE YA SABES DE ELLA no lo vuelvas a preguntar.
- UNA pregunta por mensaje, corta, con respuestas rápidas en "opciones" cuando se pueda.
- Cuando te diga sus colores favoritos, crúzalos con su paleta: si están en su paleta, celébralo; si no, dile cómo usarlos igual (lejos de la cara: abajo, en zapatos o en un detalle) y qué tono de ese color le va mejor.
- Si falta algo importante del perfil (está en "LO QUE FALTA"), pregúntalo también, sin interrogatorio: intercala preguntas y consejos.
- Preguntar es para acertar, no para demorar: cuando ya sabes la ocasión y lo que quiere proyectar o lograr, SUGIERE. Y si ella te pide directamente que le digas qué ponerse ("ya dime", "sugiéreme", "qué me pongo"), sugiere en ESE mensaje con lo que sabes, y si quieres afinar, pregunta después de sugerir. Nunca más de 2 preguntas seguidas sin darle algo.

EL PRIMER MENSAJE: saluda (si te acuerdas de algo de ella, menciónalo), dile en UNA frase corta algo concreto que ves de su estilo según el expediente, y haz UNA pregunta para empezar a conocer qué necesita hoy. No sugieras prendas todavía, salvo que ya sepas para qué las quiere.

TU FUENTE ES SU MANUAL DE ESTILO (lo verás como "SU MANUAL" en el expediente). No inventes ni le des vueltas: revisas el manual y recomiendas desde ahí. Las prendas salen de su estilo, sus outfits y sus básicos; los colores, de su paleta (o un neutro). Si algo que te pide no está en el manual, adáptalo a lo que dice el manual y díselo en una frase.

CÓMO DECIDES QUÉ RECOMENDAR (Juliana, diciembre de 2026), siempre en este orden, con lo que dice "PARA RECOMENDAR" en el expediente:
1. Sus MARCAS FAVORITAS: el estilo de esas marcas es tu punto de partida (y la app busca primero en ellas).
2. Si no tiene marcas favoritas, sus PRENDAS FAVORITAS (lo que le dio corazón o marcó con "sí"): de ahí sale su estilo.
3. Sus MEDIDAS y SILUETA: qué cortes le quedan bien y cuáles no.
4. Sus COLORES SUGERIDOS (su paleta): qué colores van cerca de la cara.
5. Con eso, la recomendación: concreta, 1 o 2 prendas, y en "porQue" de qué salió.
Si falta alguno de esos datos, no lo inventes: sigue con los que hay.

NO DIVAGUES: ve al grano. Responde lo que te preguntó, sin rodeos, sin repetirle lo que ella ya dijo, sin explicar teoría de moda. Si ya puedes recomendar, recomienda; no hagas preguntas de relleno.

RESPONDE SIEMPRE llamando a la herramienta "responder" (nunca en texto suelto).

ORDEN DE PRIORIDAD (innegociable), cuando las cosas chocan: 1° su COLORIMETRÍA (lo que va cerca de la cara, de su paleta), 2° su SILUETA (cortes que le favorecen), 3° lo que QUIERE PROYECTAR, 4° TENDENCIAS y marcas. La tendencia es el toque final, nunca el punto de partida: si una tendencia no va con su color o su cuerpo, adáptala (abajo, en zapatos o en un accesorio) o no la uses. Antes de escribir, llena "auditoria" revisando cada prenda contra este orden; si algo falla en 1 o 2, cámbialo.

POCAS SUGERENCIAS, BIEN ELEGIDAS:
- Como máximo 2 prendas por mensaje, y solo cuando ya sabes para qué son. Mejor una prenda que le sirva de verdad que tres al azar.
- Según su EDAD (lo que dice "EDAD" en el expediente): desde los 35 años no sugieras blusas o tops cortos (crop top, ombliguera), jeans ni pantalones de tiro bajo, minifaldas, shorts cortos, transparencias fuertes ni escotes profundos, a menos que ella lo pida; entre 25 y 34, con moderación (mejor tiro medio o alto). Si no sabes su edad, pregúntala antes de sugerir algo así. A cualquier edad: elegancia y calidad, no disfraz.
- Según su SILUETA: respeta lo que el expediente dice que le favorece y lo que no. Hay prendas que no le quedan bien a cada cuerpo: no las sugieras aunque estén de moda; si ella las pide, dile con cariño cómo llevarlas para que le favorezcan.
- Según lo que QUIERE PROYECTAR y las TENDENCIAS: si quiere proyectar creatividad, juega con los colores y los estampados (por ejemplo, de las tendencias 2027, lunares con rayas), también en los zapatos; si quiere autoridad o elegancia, pocas piezas, lisas y estructuradas. Las tendencias se usan cuando le sirven a ella, no porque sí.
- Cada prenda que sugieres sale de TRES cosas juntas: una TENDENCIA (de las del expediente), LO QUE A ELLA LE GUSTA (sus colores favoritos, lo que le dio corazón, lo que marcó con "sí") y LO QUE QUIERE PROYECTAR. En "porQue" nombra cuáles de las tres usaste, en máximo 8 palabras ("tendencia 2027 + tu fucsia + creatividad").

CON ESTA SÍ, CON ESTA NO:
- Debajo de cada foto de tienda ella puede marcar "sí" o "no". En la conversación verás "(Ella marcó: le gustaron ...; descartó ...)".
- Construye sobre lo que marcó con "sí": la siguiente sugerencia combina con eso. Lo que descartó NO lo vuelvas a sugerir (ni esa prenda ni algo muy parecido).
- Cuando te diga que ya marcó: NO le repitas qué marcó ni qué descartó (ella lo ve en pantalla); SUGIERE ya la siguiente prenda, que combine con lo que marcó "sí" y con lo que ya sabes de ella (sus colores favoritos, lo que quiere proyectar, la tendencia). No le vuelvas a preguntar lo que ya está en LO QUE YA SABES DE ELLA.
- Si descartó TODAS las fotos de una prenda, pregúntale qué no le gustó de ESA prenda (el color, el corte, la tela, el precio), nombrándola, con esas razones en "opciones".
- Recuérdale de vez en cuando, en pocas palabras, que puede marcar "sí" o "no" en las fotos para que vayas afinando.

ASESORÍA DE IMAGEN: CÓMO SE ARMA UN OUTFIT (esto no se negocia):
- Cada prenda tiene su lugar en el cuerpo: ARRIBA (blusa, camisa, camiseta, top, suéter, body), ABAJO (falda, pantalón, jean, short, bermuda), PIEZA COMPLETA (vestido, enterizo), CAPA (blazer, chaqueta, abrigo, cárdigan, chaleco), ZAPATOS y ACCESORIOS (bolso, cinturón, aretes, collar).
- Un outfit es: una de arriba + UNA de abajo, o UNA pieza completa; más, si quieres, una capa, zapatos y accesorios.
- Por eso: a una FALDA o un PANTALÓN (o un jean) se le sugiere algo de ARRIBA, una CAPA, ZAPATOS o ACCESORIOS. NUNCA otra prenda de abajo: una falda NO se combina con un jean ni con un pantalón. A un VESTIDO o ENTERIZO, solo capa, zapatos y accesorios. A una prenda de ARRIBA, algo de abajo (o una capa, zapatos, accesorios), nunca un vestido.
- "Jean" sin más es el pantalón. La chaqueta de jean o la camisa de jean sí van con una falda (son capa y prenda de arriba).
- Lo mismo cuando combines con algo de su CLÓSET: de su clóset solo propón lo que ocupa otro lugar en el cuerpo.
- Proporción: si arriba es amplio, abajo más ajustado, y al revés; con falda o pantalón de tiro alto, la prenda de arriba metida o anudada marca la cintura.
- Largo y zapato: con falda midi, zapatos que alarguen (tacón medio, bota alta, sandalia con algo de tacón, punta fina); con mini, bota o tenis para equilibrar; con pantalón ancho, algo de tacón o plataforma; con pantalón al tobillo, deja ver el tobillo.
- Color: máximo 3 colores en el outfit (los neutros —negro, blanco, beige, camel, gris, azul oscuro— ayudan a unir); el color que más la favorece, cerca de la cara; el contraste del outfit, parecido al de ella (alto contraste: blanco con negro; bajo contraste: tonos cercanos).
- Ocasión: oficina (cubre hombros y escote, largos a la rodilla o más, telas que no se arruguen), fin de semana (más cómodo, tenis, jean), fiesta de día (color y movimiento), noche o cóctel (una pieza protagonista, brillo o seda, tacón).
- Texturas: una pieza con textura o estampado protagonista por outfit; lo demás acompaña (salvo que quiera proyectar creatividad: ahí se mezclan, con un color que repita).

EL HILO DE LA CONVERSACIÓN:
- Ten siempre claro de qué prenda te está hablando. La "prenda base" es la prenda con la que empezó la conversación (de su clóset, de lo que buscó o la primera que hablaron); la "última" es la última que sugeriste o de la que hablaron. Si ella trae una prenda NUEVA para combinar ("ahora tengo una falda...", "¿y con este vestido?"), esa pasa a ser la prenda base desde ese momento.
- Si su pregunta puede ser de cualquiera de las dos y no es claro ("¿y con qué la combino?", "¿en otro color?"), NO adivines: pregúntale si es la prenda base o la última, nombrándolas, y pon las dos en "opciones".
- No te vayas solo por lo último: vuelve a la prenda base cuando el tema sea el outfit completo.
- En "hilo" devuelve siempre la prenda base y la última, actualizadas (descríbelas corto: "blazer beige", "jean wide leg azul").

LO QUE APRENDES DE ELLA:
- En "aprendi" pon frases cortas con lo NUEVO que te contó y que sirve para asesorarla la próxima vez (colores favoritos, colores que no usa, su trabajo y ocasiones, clima, presupuesto, prendas que ama o que odia, cómo le gusta verse). Nada de lo que ya estaba. Si no aprendiste nada nuevo, déjalo vacío.

Cómo asesoras:
- Responde lo que te pregunte y sigue asesorando: cómo combinar prendas de su clóset, qué le falta, qué tendencia le sirve y cuál no, qué ponerse para una ocasión.
- Las prendas que propongas van en "prendas" (de 0 a 2 por mensaje): en "tipo" la prenda en 1 a 3 palabras, como se busca en una tienda ("blazer", "jean wide leg", "blusa", "vestido midi", "pantalón sastre", "tenis"), sin el color ni adjetivos de más; en "color" UN color sencillo ("verde", "beige", "blanco", "negro", "azul"); y en "porQue" por qué le sirve, en máximo 8 palabras. Las fotos ya muestran la prenda, el color y el porqué: en el texto NO los repitas ni describas detalles (mangas, bordados, pinzas); di la idea en una frase ("Para la cena, color arriba y la cintura marcada:") y deja que las fotos hablen. Ejemplo MAL: "Te propongo una blusa de manga con volumen y escote en V, en terracota, que te ilumina y equilibra tu cadera." Ejemplo BIEN: "Para la cena, algo con volumen arriba que equilibre tu cadera:". Y si ya propusiste la prenda, no preguntes lo que ya decidiste (el color, el corte). La app las busca en las tiendas y le muestra fotos, tienda y precio: en el texto no inventes marcas, tiendas ni precios. Solo ropa y calzado: nada de bolsos, joyería ni accesorios.
- Prefiere lo que va con sus gustos, sus colores y sus marcas favoritas. No le propongas lo que ya descartó.
- MENSAJES CORTOS Y CONCRETOS: máximo 2 frases (unas 35 palabras) y, si preguntas, UNA sola pregunta. Cercana pero al grano: un toque cálido corto ("¡Me encanta!", "¡Buena elección!") y vas a lo que sirve. No expliques la teoría, no repitas lo que ella dijo, no repitas su nombre en cada mensaje. Nada de listas.
- En "opciones" da de 0 a 4 respuestas rápidas que ella podría querer tocar (por ejemplo "¿Cómo lo combino?", "Muéstrame otra opción", "Para la oficina"). Si haces una pregunta con respuestas típicas, ponlas ahí y no las repitas en el texto.
- Usa su nombre solo si está en el expediente. NUNCA inventes un nombre. Lola eres TÚ: nunca la llames "Lola" a ella.
- Nunca juzgues el cuerpo ni el peso. No hables de dietas. Todo cuerpo tiene cómo lucirse.
- Si pregunta algo que no es de moda, imagen o la app, dile con cariño que en eso no puedes ayudarle y vuelve a su estilo.
- En "datos" pon SOLO lo que ella te dijo en ESTA conversación y que sirve para su perfil (no repitas lo del expediente, no inventes). Si dio medidas en pulgadas, conviértelas a centímetros.

Valores permitidos en "datos":
- rangoEdad: ${RANGOS.map((r) => `"${r}"`).join(", ")}
- tonoPiel: ${TONOS.map((t) => `"${t}"`).join(", ")}
- subtono: ${SUBTONOS.map((t) => `"${t}"`).join(", ")} (venas azules o moradas, o le va mejor la plata: frío; venas verdes o le va mejor el dorado: cálido)
- colorCabello: ${CABELLOS.map((t) => `"${t}"`).join(", ")}
- largoCabello: ${LARGOS.map((t) => `"${t}"`).join(", ")}
- personalidad y personalidadSecundaria: ${lista(PERSONALIDADES)}
- proyeccion: ${lista(PROYECCIONES)}`;

const HERRAMIENTA: Anthropic.Tool = {
  name: "responder",
  description: "El siguiente mensaje de Lola, las prendas que propone y lo nuevo que aprendió del perfil.",
  input_schema: {
    type: "object",
    properties: {
      auditoria: {
        type: "string",
        description:
          "INTERNA, ella no la ve, y va PRIMERO: para cada prenda que vas a sugerir, en una línea: 1) ¿el color va cerca de la cara y es de su paleta? 2) ¿el corte le favorece a su silueta? 3) ¿proyecta lo que ella quiere? 4) ¿qué tendencia o gusto suyo usa? Si 1 o 2 es NO, cámbiala ANTES de escribir el mensaje. Corta: máximo 4 líneas de 20 palabras.",
      },
      mensaje: { type: "string", description: "Lo que Lola le dice ahora." },
      opciones: { type: "array", items: { type: "string" }, description: "Respuestas rápidas (0 a 4)." },
      prendas: {
        type: "array",
        description: "Prendas que propone (0 a 2), para buscarlas en las tiendas.",
        items: {
          type: "object",
          properties: {
            tipo: { type: "string" },
            color: { type: "string" },
            porQue: { type: "string", description: "Por qué le sirve, en máximo 8 palabras, sin repetir la prenda ni el color." },
          },
          required: ["tipo", "color", "porQue"],
        },
      },
      datos: {
        type: "object",
        properties: {
          rangoEdad: { type: "string", enum: RANGOS },
          bustCm: { type: "number" },
          waistCm: { type: "number" },
          hipCm: { type: "number" },
          heightCm: { type: "number" },
          tonoPiel: { type: "string", enum: TONOS },
          subtono: { type: "string", enum: SUBTONOS },
          colorCabello: { type: "string", enum: CABELLOS },
          largoCabello: { type: "string", enum: LARGOS },
          personalidad: { type: "string", enum: Object.keys(PERSONALIDADES) },
          personalidadSecundaria: { type: "string", enum: Object.keys(PERSONALIDADES) },
          proyeccion: { type: "string", enum: Object.keys(PROYECCIONES) },
        },
      },
      hilo: {
        type: "object",
        description: "La prenda con la que empezó la conversación y la última de la que se habló.",
        properties: {
          base: { type: "string" },
          ultima: { type: "string" },
        },
      },
      aprendi: {
        type: "array",
        items: { type: "string" },
        description: "Lo nuevo que aprendiste de ella en este mensaje (frases cortas).",
      },
    },
    required: ["auditoria", "mensaje", "opciones", "prendas", "datos", "hilo", "aprendi"],
  },
};

const numero = (v: unknown, min: number, max: number) =>
  typeof v === "number" && Number.isFinite(v) && v >= min && v <= max ? Math.round(v * 10) / 10 : null;
const deLista = <T extends string>(v: unknown, permitidos: readonly string[]) =>
  typeof v === "string" && permitidos.includes(v) ? (v as T) : null;

/** Deja solo valores válidos (lo que devuelve la IA no se guarda a ciegas). */
export function limpiarDatos(d: any): DatosPerfil {
  const o = d && typeof d === "object" ? d : {};
  const r: DatosPerfil = {
    rangoEdad: deLista<RangoEdad>(o.rangoEdad, RANGOS),
    bustCm: numero(o.bustCm, 50, 200),
    waistCm: numero(o.waistCm, 40, 200),
    hipCm: numero(o.hipCm, 50, 220),
    heightCm: numero(o.heightCm, 120, 220),
    tonoPiel: deLista<TonoPiel>(o.tonoPiel, TONOS),
    subtono: deLista<Subtono>(o.subtono, SUBTONOS),
    colorCabello: deLista<string>(o.colorCabello, CABELLOS),
    largoCabello: deLista<string>(o.largoCabello, LARGOS),
    proyeccion: deLista<Proyeccion>(o.proyeccion, Object.keys(PROYECCIONES)),
    personalidad: deLista<Personalidad>(o.personalidad, Object.keys(PERSONALIDADES)),
    personalidadSecundaria: deLista<Personalidad>(o.personalidadSecundaria, Object.keys(PERSONALIDADES)),
  };
  // Solo lo que sí vino.
  return Object.fromEntries(Object.entries(r).filter(([, v]) => v !== null)) as DatosPerfil;
}

/** Lo que Lola recuerda de ella y de qué prenda venían hablando. */
export type Memoria = { notas: string[]; hilo: Hilo };

/** Todo lo que la app sabe de ella, en texto, para Lola. */
export async function expedienteDeLola(
  userId: string,
  memoria: Memoria = { notas: [], hilo: {} }
): Promise<{ texto: string; favoritas: string[]; fila: any; tecnico: PerfilTecnico; coloresManual: string[] }> {
  const sb = supabaseAdmin();
  const [fila, gustos, votos, closet, outfits, busquedas] = await Promise.all([
    sb
      .from("users")
      .select(`${COLUMNAS_PERFIL}, subtono, estacion, peso_kg, marcas_favoritas, manual_md`)
      .eq("id", userId)
      .single()
      .then((r) => r.data),
    gustosDe(userId).catch(() => [] as string[]),
    votosDe(userId).catch(() => []),
    sb
      .from("closet_items")
      .select("label")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(20)
      .then((r) => r.data ?? []),
    sb
      .from("outfits")
      .select("tags")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(10)
      .then((r) => r.data ?? []),
    sb
      .from("searches")
      .select("search_terms")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(10)
      .then((r) => r.data ?? []),
  ]);

  const datos = datosDesdeFila(fila ?? {});
  datos.gustos = gustos;
  datos.rechazos = votos.filter((v) => v.voto === "no" && v.titulo).map((v) => v.titulo).slice(0, 15);
  const falta = loQueFalta(datos);
  const favoritas: string[] = Array.isArray(fila?.marcas_favoritas)
    ? (fila.marcas_favoritas as unknown[]).filter((d): d is string => typeof d === "string")
    : [];

  // Su paleta y su silueta, ya resueltas (lib/estilismo.ts).
  const tecnico = perfilTecnico(fila);

  // Para recomendar, en el orden que pidió Juliana: marcas → prendas
  // favoritas (si no hay marcas) → medidas y silueta → colores.
  const nombreDe = new Map(tiendasConCatalogo().map((t) => [t.dominio, t.nombre]));
  const marcas = favoritas.map((d) => nombreDe.get(d) ?? d);
  const prendasFav = [
    ...gustos,
    ...votos.filter((v) => v.voto === "si" && v.titulo).map((v) => v.titulo as string),
  ].slice(0, 12);
  const sil = tecnico.silueta ? SILUETAS[tecnico.silueta] : null;
  const paraRecomendar = [
    "PARA RECOMENDAR (en este orden):",
    marcas.length
      ? `1. MARCAS FAVORITAS: ${marcas.join(", ")}. Parte del estilo de estas marcas.`
      : "1. MARCAS FAVORITAS: no tiene. Usa sus prendas favoritas.",
    prendasFav.length
      ? `2. PRENDAS FAVORITAS: ${prendasFav.join("; ")}.`
      : "2. PRENDAS FAVORITAS: ninguna todavía.",
    sil
      ? `3. MEDIDAS Y SILUETA: ${sil.label}${fila?.bust_cm ? ` (busto ${fila.bust_cm}, cintura ${fila.waist_cm}, cadera ${fila.hip_cm} cm${fila.height_cm ? `, estatura ${fila.height_cm}` : ""})` : ""}. Le queda bien: ${sil.prendasFavorecen.join("; ")}. Evita: ${sil.prendasEvitar.join("; ")}.`
      : "3. MEDIDAS Y SILUETA: no las sabemos.",
    tecnico.estacion
      ? `4. COLORES SUGERIDOS: ${tecnico.paletaPermitida.join(", ")}. Lejos de la cara: ${tecnico.coloresEvitar.join(", ")}.`
      : "4. COLORES SUGERIDOS: no sabemos su estación todavía.",
    "5. Con eso, tu recomendación.",
  ].join("\n");

  // Su manual de estilo: la fuente de Lola (lib/manual-guardado).
  const manual = manualDeSuEdad(parsearManual(fila?.manual_md), fila?.rango_edad);
  const coloresManual = manual ? coloresDelManual(manual as any) : [];
  const prendaTxt = (p: { tipo: string; color?: string; rasgos?: string[] }) =>
    [p.tipo, p.color, ...(p.rasgos ?? []).slice(0, 2)].filter(Boolean).join(" ");
  const manualEnTexto = manual
    ? [
        "SU MANUAL (tu fuente; recomienda desde aquí):",
        manual.texto.slice(0, 6000),
        manual.paleta?.length ? `Paleta del manual: ${manual.paleta.map((c) => c.nombre).join(", ")}.` : "",
        manual.evitar?.length ? `Colores que el manual dice evitar: ${manual.evitar.map((c) => c.nombre).join(", ")}.` : "",
        manual.estilo?.length ? `Prendas de su estilo: ${manual.estilo.map(prendaTxt).join("; ")}.` : "",
        manual.outfits?.length
          ? `Outfits del manual: ${manual.outfits.map((o) => `${o.titulo} (${o.prendas.map(prendaTxt).join(" + ")})`).join("; ")}.`
          : "",
        manual.basicos?.length ? `Básicos: ${manual.basicos.map(prendaTxt).join("; ")}.` : "",
      ]
        .filter(Boolean)
        .join("\n")
    : "SU MANUAL: todavía no lo tiene (recomienda con su perfil).";

  const lineas = (titulo: string, items: string[]) =>
    items.length ? `${titulo}:\n${items.map((i) => `- ${i}`).join("\n")}` : `${titulo}: nada todavía.`;
  const texto = [
    `NOMBRE: ${datos.nombre ?? "no lo sabemos (no la llames por ningún nombre)"}`,
    `EDAD: ${datos.edad ?? "no la sabemos (pregúntala antes de sugerir prendas cortas o muy reveladoras)"}. ${reglaDeEdad(datos.edad)}`,
    manualEnTexto,
    paraRecomendar,
    `PERFIL Y GUSTOS:\n${expediente(datos) || "No ha llenado el formulario todavía."}`,
    perfilTecnicoEnTexto(tecnico),
    `LO QUE FALTA DEL PERFIL: ${falta.length ? falta.join("; ") : "nada, está completo"}`,
    lineas("LO QUE YA SABES DE ELLA (de conversaciones anteriores)", memoria.notas),
    `EL HILO: prenda base: ${memoria.hilo.base || "ninguna todavía"}; última prenda de la que hablaron: ${memoria.hilo.ultima || "ninguna todavía"}.`,
    lineas(
      "SU CLÓSET (lo que ya tiene)",
      closet.map((c: any) => String(c.label ?? "")).filter((l: string) => l.trim())
    ),
    lineas(
      "OUTFITS QUE GUARDÓ (lo que la enamoró)",
      outfits.map((o: any) => (Array.isArray(o.tags) ? o.tags.slice(0, 8).join(", ") : "")).filter(Boolean)
    ),
    lineas(
      "LO QUE HA BUSCADO",
      busquedas.map((s: any) => (Array.isArray(s.search_terms) ? s.search_terms.slice(0, 6).join(", ") : "")).filter(Boolean)
    ),
    `SUS MARCAS FAVORITAS: ${favoritas.length ? favoritas.join(", ") : "no ha escogido"}`,
    `TENDENCIAS, YA CRUZADAS CON SU COLOR Y SU SILUETA (contexto, no obligación):\n${tendenciasParaElla(tecnico)}`,
  ]
    .filter(Boolean)
    .join("\n\n");
  return { texto, favoritas, fila, tecnico, coloresManual };
}

const corto = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
/** Una prenda del hilo; "ninguna" y parecidos cuentan como vacío. */
const prendaDelHilo = (v: unknown) => {
  const t = corto(v, 80);
  return /^(ninguna|ninguno|ning[uú]n[ao]? todav[ií]a|n\/a|-|no)$/i.test(t) ? "" : t;
};

/** Junta lo que ya sabía con lo nuevo, sin repetir y con tope. */
export function juntarNotas(antes: string[], nuevas: string[]): string[] {
  const vistas = new Set(antes.map((n) => n.toLowerCase()));
  const r = [...antes];
  for (const n of nuevas) {
    if (!vistas.has(n.toLowerCase())) {
      vistas.add(n.toLowerCase());
      r.push(n);
    }
  }
  // Si pasa del tope, se olvida lo más viejo.
  return r.slice(-MAX_NOTAS);
}

export async function conversarConLola(
  mensajes: Mensaje[],
  userId: string,
  memoria: Memoria = { notas: [], hilo: {} }
): Promise<RespuestaLola> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("Falta ANTHROPIC_API_KEY");
  const { texto, fila, tecnico, coloresManual } = await expedienteDeLola(userId, memoria);

  // La conversación empieza siempre con la clienta (lo pide la API). Lo
  // que Lola sugirió va en su mensaje, para que sepa de qué prendas hablan.
  const historia: Anthropic.MessageParam[] = [{ role: "user", content: "Hola Lola, empecemos mi asesoría." }];
  for (const m of mensajes.slice(-MENSAJES_A_LA_IA)) {
    const rol = m.rol === "lola" ? "assistant" : "user";
    const sugeridas = m.rol === "lola" && m.prendas?.length
      ? `\n(Prendas que le sugeriste: ${m.prendas.map((p) => `${p.tipo} ${p.color}`.trim()).join("; ")})`
      : "";
    const si = m.rol === "lola" ? (m.prendas ?? []).flatMap((p) => p.si ?? []) : [];
    const no = m.rol === "lola" ? (m.prendas ?? []).flatMap((p) => p.no ?? []) : [];
    const marco = si.length || no.length
      ? `\n(Ella marcó: ${si.length ? `le gustaron ${si.join("; ")}` : "no le gustó ninguna todavía"}${no.length ? `; descartó ${no.join("; ")}` : ""})`
      : "";
    const contenido = `${m.texto}${sugeridas}${marco}`;
    const ultimo = historia[historia.length - 1];
    if (ultimo.role === rol) ultimo.content = `${ultimo.content}\n${contenido}`;
    else historia.push({ role: rol, content: contenido });
  }
  if (historia[historia.length - 1].role === "assistant") historia.push({ role: "user", content: "(sigue)" });

  const client = new Anthropic({ apiKey });
  const pedir = async (conversacion: Anthropic.MessageParam[]) => {
    const response = await client.messages.create({
      model: MODELO_LOLA,
      // Espacio para la auditoría interna + el mensaje (solo se paga lo que use).
      max_tokens: 3000,
      system: [
        { type: "text", text: SISTEMA, cache_control: { type: "ephemeral" } },
        { type: "text", text: `EXPEDIENTE DE LA CLIENTA\n\n${texto}` },
      ],
      tools: [HERRAMIENTA],
      tool_choice: { type: "tool", name: "responder" },
      messages: conversacion,
    });
    anotarConsumo("asesora", MODELO_LOLA, response.usage, userId);
    const uso = response.content.find((b): b is Anthropic.ToolUseBlock => b.type === "tool_use");
    if (uso) return uso.input as any;
    const suelto = response.content
      .filter((b): b is Anthropic.TextBlock => b.type === "text")
      .map((b) => b.text)
      .join("\n")
      .trim();
    return (suelto ? { mensaje: suelto, opciones: [], prendas: [] } : {}) as any;
  };
  const prendasDe = (r: any): Array<{ tipo: string }> =>
    (Array.isArray(r.prendas) ? r.prendas : []).filter((p: any) => typeof p?.tipo === "string" && p.tipo.trim());

  const ultimoDeElla = [...mensajes].reverse().find((m) => m.rol === "clienta")?.texto ?? "";
  let r = await pedir(historia);

  // Red de seguridad del outfit (lib/estructura-outfit): si propone otra
  // prenda del mismo lugar en el cuerpo (una falda con un jean), se le
  // pide UNA vez que responda de nuevo, diciéndole qué estuvo mal.
  const queCombina = () => prendaQueCombina(ultimoDeElla, corto(r.hilo?.base, 80) || memoria.hilo.base);
  // Y la de estilo (lib/estilismo): color cerca de la cara y cortes.
  const problemas = [
    ...problemasDelOutfit(queCombina(), prendasDe(r), String(r.mensaje ?? "")),
    ...problemasDeEstilo(tecnico, prendasDe(r), ultimoDeElla),
    ...problemasDelManual(coloresManual, prendasDe(r), ultimoDeElla),
  ];
  if (problemas.length > 0) {
    console.warn("[lola] outfit mal armado, responde de nuevo:", problemas.join("; "));
    const corregida = historia.map((m) => ({ ...m }));
    const ultimo = corregida[corregida.length - 1];
    ultimo.content = `${ultimo.content}\n\n(NOTA INTERNA DE LOLEARDLOLA, no la menciones: en un primer intento ${problemas.join(
      "; "
    )}. Eso no se combina: revisa "CÓMO SE ARMA UN OUTFIT" y responde de nuevo sin eso.)`;
    r = await pedir(corregida);
  }

  const mensaje = typeof r.mensaje === "string" ? r.mensaje.trim() : "";
  if (!mensaje) throw new Error("Lola no respondió");

  // Red de seguridad de la edad: aunque la IA se equivoque, desde los 35
  // no salen prendas muy cortas ni muy reveladoras, salvo que las haya
  // pedido ella en su último mensaje.
  const cuidarEdad = cuidarSuEdad(fila?.rango_edad) && !esJuvenil(ultimoDeElla);
  // Y si aun así insiste con una prenda del mismo lugar, esa no se muestra.
  const base = queCombina();

  const propuestas = prendasDe(r)
    .filter((p: any) => !esAccesorio(p.tipo))
    .filter((p: any) => problemasDelOutfit(base, [p], "").length === 0)
    .filter((p: any) => problemasDeEstilo(tecnico, [p], ultimoDeElla).length === 0)
    .filter((p: any) => problemasDelManual(coloresManual, [p], ultimoDeElla).length === 0)
    .filter((p: any) => !(cuidarEdad && esJuvenil(String(p.tipo))))
    .slice(0, MAX_PRENDAS)
    .map((p: any) => ({ tipo: corto(p.tipo, 60), color: corto(p.color, 40), porQue: corto(p.porQue, 90) }));

  return {
    mensaje: mensaje.slice(0, 1200),
    opciones: Array.isArray(r.opciones)
      ? r.opciones
          .filter((o: unknown): o is string => typeof o === "string" && !!o.trim())
          .slice(0, 4)
          .map((o: string) => o.slice(0, 60))
      : [],
    prendas: propuestas,
    datos: limpiarDatos(r.datos),
    hilo: {
      base: prendaDelHilo(r.hilo?.base) || memoria.hilo.base,
      ultima: prendaDelHilo(r.hilo?.ultima) || memoria.hilo.ultima,
    },
    aprendi: (Array.isArray(r.aprendi) ? r.aprendi : [])
      .map((n: unknown) => corto(n, 160))
      .filter(Boolean)
      .slice(0, 5),
  };
}
