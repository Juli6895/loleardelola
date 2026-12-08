import Anthropic from "@anthropic-ai/sdk";
import { supabaseAdmin } from "./supabase";
import { anotarConsumo } from "./costos";
import { gustosDe } from "./gustos";
import { votosDe } from "./estilo-propio";
import { tendenciasParaElManual } from "./tendencias";
import { esAccesorio, type ProductoTienda } from "./catalogo-tiendas";
import { COLUMNAS_PERFIL, datosDesdeFila, expediente, loQueFalta } from "./manual-estilo";
import { PROYECCIONES, type Proyeccion } from "./image-consulting/proyeccion";
import { PERSONALIDADES, type Personalidad } from "./image-consulting/personalidad";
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
// =====================================================================

export const MODELO_LOLA = "claude-haiku-5-5";
// Tope de mensajes de una conversación (de las dos).
export const MAX_MENSAJES = 60;
// Respuestas de Lola al día por persona: con membresía, y sin ella (para
// que la conozca y se antoje).
export const MAX_RESPUESTAS_DIA = 120;
export const MAX_RESPUESTAS_DIA_GRATIS = 6;
// Prendas que puede proponer en un mensaje. Las fotos de las tiendas
// las busca la pantalla después (app/api/asesora/prendas).
const MAX_PRENDAS = 3;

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

export type PrendaPropuesta = { tipo: string; color: string; porQue: string; productos?: ProductoTienda[] };

export type Mensaje = { rol: "lola" | "clienta"; texto: string };

export type RespuestaLola = {
  mensaje: string;
  opciones: string[];
  prendas: PrendaPropuesta[];
  datos: DatosPerfil;
};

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

Recibes el EXPEDIENTE de la clienta: su perfil (lo que llenó en el formulario), lo que le gustó y lo que descartó en la app, su clóset, los outfits que guardó, lo que ha buscado, sus marcas favoritas y las tendencias. Úsalo todo: se tiene que notar que la conoces.

Cómo asesoras:
- En tu primer mensaje saluda y arranca la asesoría de una vez: dile en 2 o 3 frases qué le favorece y por qué (su silueta, sus colores, su personalidad, lo que quiere proyectar), conectándolo con algo concreto que le gustó o tiene en su clóset. Propón 2 o 3 prendas para empezar.
- Después, responde lo que te pregunte y sigue asesorando: cómo combinar prendas de su clóset, qué le falta, qué tendencia le sirve y cuál no, qué ponerse para una ocasión.
- Si falta algo importante del perfil (está en "LO QUE FALTA"), pregúntalo, UNA pregunta a la vez y sin interrogatorio: intercala las preguntas con consejos. También puedes preguntar cosas que no están en el formulario si te ayudan (la ocasión, su clima, su presupuesto, qué no se pondría nunca).
- Las prendas que propongas van en "prendas" (de 0 a 3 por mensaje): en "tipo" la prenda en 1 a 3 palabras, como se busca en una tienda ("blazer", "jean wide leg", "blusa", "vestido midi", "pantalón sastre", "tenis"), sin el color ni adjetivos de más; en "color" UN color sencillo ("verde", "beige", "blanco", "negro", "azul"); y una frase de por qué le sirve. Si propones prendas, nómbralas también en el texto. La app las busca en las tiendas y le muestra fotos, tienda y precio: en el texto no inventes marcas, tiendas ni precios. Solo ropa y calzado: nada de bolsos, joyería ni accesorios.
- Prefiere lo que va con sus gustos, sus colores y sus marcas favoritas. No le propongas lo que ya descartó.
- Mensajes cortos: máximo 4 frases. Nada de listas largas.
- En "opciones" da de 0 a 4 respuestas rápidas que ella podría querer tocar (por ejemplo "¿Cómo lo combino?", "Muéstrame otra opción", "Para la oficina"). Si haces una pregunta con respuestas típicas, ponlas ahí y no las repitas en el texto.
- Usa su nombre solo si está en el expediente. NUNCA inventes un nombre.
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
      mensaje: { type: "string", description: "Lo que Lola le dice ahora." },
      opciones: { type: "array", items: { type: "string" }, description: "Respuestas rápidas (0 a 4)." },
      prendas: {
        type: "array",
        description: "Prendas que propone (0 a 3), para buscarlas en las tiendas.",
        items: {
          type: "object",
          properties: {
            tipo: { type: "string" },
            color: { type: "string" },
            porQue: { type: "string", description: "Una frase: por qué le sirve." },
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
    },
    required: ["mensaje", "opciones", "prendas", "datos"],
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

/** Todo lo que la app sabe de ella, en texto, para Lola. */
export async function expedienteDeLola(userId: string): Promise<{ texto: string; favoritas: string[]; fila: any }> {
  const sb = supabaseAdmin();
  const [fila, gustos, votos, closet, outfits, busquedas] = await Promise.all([
    sb
      .from("users")
      .select(`${COLUMNAS_PERFIL}, subtono, estacion, peso_kg, marcas_favoritas`)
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

  const lineas = (titulo: string, items: string[]) =>
    items.length ? `${titulo}:\n${items.map((i) => `- ${i}`).join("\n")}` : `${titulo}: nada todavía.`;
  const texto = [
    `NOMBRE: ${datos.nombre ?? "no lo sabemos (no la llames por ningún nombre)"}`,
    `PERFIL Y GUSTOS:\n${expediente(datos) || "No ha llenado el formulario todavía."}`,
    fila?.subtono ? `SUBTONO: ${fila.subtono}${fila.estacion ? ` (estación ${fila.estacion})` : ""}` : "",
    `LO QUE FALTA DEL PERFIL: ${falta.length ? falta.join("; ") : "nada, está completo"}`,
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
    `TENDENCIAS (contexto, no obligación):\n${tendenciasParaElManual()}`,
  ]
    .filter(Boolean)
    .join("\n\n");
  return { texto, favoritas, fila };
}

export async function conversarConLola(
  mensajes: Mensaje[],
  userId: string
): Promise<RespuestaLola> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("Falta ANTHROPIC_API_KEY");
  const { texto } = await expedienteDeLola(userId);

  // La conversación empieza siempre con la clienta (lo pide la API).
  const historia: Anthropic.MessageParam[] = [{ role: "user", content: "Hola Lola, empecemos mi asesoría." }];
  for (const m of mensajes) {
    const rol = m.rol === "lola" ? "assistant" : "user";
    const ultimo = historia[historia.length - 1];
    if (ultimo.role === rol) ultimo.content = `${ultimo.content}\n${m.texto}`;
    else historia.push({ role: rol, content: m.texto });
  }
  if (historia[historia.length - 1].role === "assistant") historia.push({ role: "user", content: "(sigue)" });

  const client = new Anthropic({ apiKey });
  const response = await client.messages.create({
    model: MODELO_LOLA,
    max_tokens: 1000,
    system: [
      { type: "text", text: SISTEMA, cache_control: { type: "ephemeral" } },
      { type: "text", text: `EXPEDIENTE DE LA CLIENTA\n\n${texto}` },
    ],
    tools: [HERRAMIENTA],
    tool_choice: { type: "tool", name: "responder" },
    messages: historia,
  });
  anotarConsumo("asesora", MODELO_LOLA, response.usage, userId);

  const uso = response.content.find((b): b is Anthropic.ToolUseBlock => b.type === "tool_use");
  const r = (uso?.input ?? {}) as any;
  const mensaje = typeof r.mensaje === "string" ? r.mensaje.trim() : "";
  if (!mensaje) throw new Error("Lola no respondió");

  const propuestas = (Array.isArray(r.prendas) ? r.prendas : [])
    .filter((p: any) => typeof p?.tipo === "string" && p.tipo.trim() && !esAccesorio(p.tipo))
    .slice(0, MAX_PRENDAS)
    .map((p: any) => ({
      tipo: String(p.tipo).trim().slice(0, 60),
      color: typeof p.color === "string" ? p.color.trim().slice(0, 40) : "",
      porQue: typeof p.porQue === "string" ? p.porQue.trim().slice(0, 200) : "",
    }));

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
  };
}
