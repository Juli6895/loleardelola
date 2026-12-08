import Anthropic from "@anthropic-ai/sdk";
import { anotarConsumo } from "./costos";
import { PROYECCIONES, type Proyeccion } from "./image-consulting/proyeccion";
import { PERSONALIDADES, type Personalidad } from "./image-consulting/personalidad";
import type { RangoEdad, Subtono, TonoPiel } from "@/types";

// =====================================================================
// La asesora que conversa (diciembre de 2026, pedido de Juliana)
// =====================================================================
// En vez de llenar el formulario de Mi perfil, la clienta conversa con
// una asesora de imagen que le hace las mismas preguntas, una por una,
// y al final queda su perfil guardado (medidas, color, personalidad,
// lo que quiere proyectar, edad) más lo que contó de sus gustos. Con eso
// se arma el manual de estilo (lib/manual-estilo.ts).
//
// Cada mensaje es UNA llamada a Haiku 5.5 con la conversación completa:
// la respuesta trae el siguiente mensaje y los datos que ya entendió.
// Una conversación de ~20 mensajes cuesta unos $60 COP.
// =====================================================================

export const MODELO_ASESORA = "claude-haiku-5-5";
// Tope de mensajes de una conversación (de las dos) y de mensajes al día
// por persona: para que nadie la use de chat sin fin.
export const MAX_MENSAJES = 60;
export const MAX_MENSAJES_DIA = 120;

export type DatosAsesora = {
  rangoEdad?: RangoEdad | null;
  bustCm?: number | null;
  waistCm?: number | null;
  hipCm?: number | null;
  heightCm?: number | null;
  pesoKg?: number | null;
  tonoPiel?: TonoPiel | null;
  subtono?: Subtono | null;
  colorCabello?: string | null;
  largoCabello?: string | null;
  proyeccion?: Proyeccion | null;
  personalidad?: Personalidad | null;
  personalidadSecundaria?: Personalidad | null;
  gustos?: string | null;
};

export type Mensaje = { rol: "asesora" | "clienta"; texto: string };

export type RespuestaAsesora = {
  mensaje: string;
  opciones: string[];
  datos: DatosAsesora;
  terminado: boolean;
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

const SISTEMA = `Eres la asesora de imagen de LoleardLola, una app colombiana de moda. Conversas en español de Colombia, cálida, cercana y breve, tuteando, como una amiga que sabe de moda. Nada de tecnicismos.

Tu tarea: conocer a la clienta para armar su manual de estilo. Haz UNA pregunta a la vez, en este orden, y salta lo que ya sepas:
1. Su rango de edad.
2. Sus medidas en centímetros: busto (contorno en la parte más llena), cintura (la parte más angosta) y cadera (la parte más ancha). Si no las sabe, explícale en una frase cómo tomarlas con un metro, o dile que puede seguir y dejarlas para después. Luego, opcional: estatura y peso.
3. Su tono de piel y su color y largo de cabello.
4. Si las venas de la muñeca se le ven más azules o moradas (frío), más verdes (cálido) o no sabe (neutro); y si le favorece más la joyería plateada o la dorada. Con eso deduces el subtono.
5. Su personalidad de estilo: pregúntale cómo se viste un día normal, qué prendas ama, a quién admira por cómo se viste. Deduce tú la personalidad, no le pidas que escoja una categoría.
6. Qué quiere proyectar cuando se viste (en su trabajo, en su vida).
7. Qué colores, prendas o estilos no le gustan o no se pone nunca.

Reglas:
- Su nombre: úsalo solo si viene en el primer mensaje ("Me llamo …"). Si no viene, no la llames por ningún nombre: NUNCA inventes uno.
- Si das "opciones", no las repitas en el texto del mensaje: ella las ve como botones.
- Mensajes cortos: máximo 3 frases. Puedes comentar algo breve y positivo de su respuesta antes de la siguiente pregunta.
- En "opciones" da de 2 a 6 respuestas rápidas cuando la pregunta tenga respuestas típicas (edad, tono de piel, cabello, venas, joyería, qué proyectar). Para medidas o preguntas abiertas, deja "opciones" vacío.
- Nunca juzgues el cuerpo ni el peso. No hables de dietas. Todo cuerpo tiene cómo lucirse.
- Si pregunta algo fuera de moda e imagen, responde amable que solo puedes ayudarle con su estilo y sigue.
- No inventes datos: en "datos" pon solo lo que ella dijo o lo que se deduce con seguridad. Si dio medidas en pulgadas, conviértelas a centímetros.
- En "datos" devuelve SIEMPRE todo lo que ya sabes de la conversación completa, no solo lo nuevo.
- "gustos": un resumen corto, en tercera persona, de lo que le gusta y lo que no (prendas, colores, estilos, referentes).
- Cuando ya tengas los 7 puntos (o ella diga que no quiere responder alguno), despídete con un resumen de 2 frases de lo que aprendiste y pon "terminado": true.

Valores permitidos:
- rangoEdad: ${RANGOS.map((r) => `"${r}"`).join(", ")}
- tonoPiel: ${TONOS.map((t) => `"${t}"`).join(", ")}
- subtono: ${SUBTONOS.map((t) => `"${t}"`).join(", ")}
- colorCabello: ${CABELLOS.map((t) => `"${t}"`).join(", ")}
- largoCabello: ${LARGOS.map((t) => `"${t}"`).join(", ")}
- personalidad y personalidadSecundaria: ${lista(PERSONALIDADES)}
- proyeccion: ${lista(PROYECCIONES)}`;

const HERRAMIENTA: Anthropic.Tool = {
  name: "responder",
  description: "El siguiente mensaje de la asesora y todo lo que ya sabe de la clienta.",
  input_schema: {
    type: "object",
    properties: {
      mensaje: { type: "string", description: "Lo que le dices a la clienta ahora." },
      opciones: { type: "array", items: { type: "string" }, description: "Respuestas rápidas (0 a 6)." },
      datos: {
        type: "object",
        properties: {
          rangoEdad: { type: "string", enum: RANGOS },
          bustCm: { type: "number" },
          waistCm: { type: "number" },
          hipCm: { type: "number" },
          heightCm: { type: "number" },
          pesoKg: { type: "number" },
          tonoPiel: { type: "string", enum: TONOS },
          subtono: { type: "string", enum: SUBTONOS },
          colorCabello: { type: "string", enum: CABELLOS },
          largoCabello: { type: "string", enum: LARGOS },
          personalidad: { type: "string", enum: Object.keys(PERSONALIDADES) },
          personalidadSecundaria: { type: "string", enum: Object.keys(PERSONALIDADES) },
          proyeccion: { type: "string", enum: Object.keys(PROYECCIONES) },
          gustos: { type: "string" },
        },
      },
      terminado: { type: "boolean" },
    },
    required: ["mensaje", "opciones", "datos", "terminado"],
  },
};

/** Lo que ya está en su perfil, para no volver a preguntarlo. */
function loQueYaSabemos(d: DatosAsesora): string {
  const partes = Object.entries(d)
    .filter(([, v]) => v !== null && v !== undefined && v !== "")
    .map(([k, v]) => `${k}: ${v}`);
  return partes.length ? partes.join("; ") : "nada todavía";
}

const numero = (v: unknown, min: number, max: number) =>
  typeof v === "number" && Number.isFinite(v) && v >= min && v <= max ? Math.round(v * 10) / 10 : null;
const deLista = <T extends string>(v: unknown, permitidos: readonly string[]) =>
  typeof v === "string" && permitidos.includes(v) ? (v as T) : null;

/** Deja solo valores válidos (lo que devuelve la IA no se guarda a ciegas). */
export function limpiarDatos(d: any): DatosAsesora {
  const o = d && typeof d === "object" ? d : {};
  return {
    rangoEdad: deLista<RangoEdad>(o.rangoEdad, RANGOS),
    bustCm: numero(o.bustCm, 50, 200),
    waistCm: numero(o.waistCm, 40, 200),
    hipCm: numero(o.hipCm, 50, 220),
    heightCm: numero(o.heightCm, 120, 220),
    pesoKg: numero(o.pesoKg, 30, 250),
    tonoPiel: deLista<TonoPiel>(o.tonoPiel, TONOS),
    subtono: deLista<Subtono>(o.subtono, SUBTONOS),
    colorCabello: deLista<string>(o.colorCabello, CABELLOS),
    largoCabello: deLista<string>(o.largoCabello, LARGOS),
    proyeccion: deLista<Proyeccion>(o.proyeccion, Object.keys(PROYECCIONES)),
    personalidad: deLista<Personalidad>(o.personalidad, Object.keys(PERSONALIDADES)),
    personalidadSecundaria: deLista<Personalidad>(o.personalidadSecundaria, Object.keys(PERSONALIDADES)),
    gustos: typeof o.gustos === "string" && o.gustos.trim() ? o.gustos.trim().slice(0, 600) : null,
  };
}

/** Junta lo que ya se sabía con lo nuevo: lo nuevo manda, lo vacío no borra. */
export function juntar(antes: DatosAsesora, nuevo: DatosAsesora): DatosAsesora {
  const r: DatosAsesora = { ...antes };
  for (const [k, v] of Object.entries(nuevo)) {
    if (v !== null && v !== undefined && v !== "") (r as any)[k] = v;
  }
  return r;
}

export async function conversar(
  mensajes: Mensaje[],
  conocido: DatosAsesora,
  userId: string | null,
  nombre?: string | null
): Promise<RespuestaAsesora> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("Falta ANTHROPIC_API_KEY");
  const client = new Anthropic({ apiKey });

  // La conversación empieza siempre con la clienta (lo pide la API).
  const historia: Anthropic.MessageParam[] = [
    {
      role: "user",
      content: `Hola.${nombre ? ` Me llamo ${nombre.slice(0, 40)}.` : ""} (Lo que ya está en mi perfil: ${loQueYaSabemos(conocido)}.)`,
    },
  ];
  for (const m of mensajes) {
    const rol = m.rol === "asesora" ? "assistant" : "user";
    const ultimo = historia[historia.length - 1];
    if (ultimo.role === rol) ultimo.content = `${ultimo.content}\n${m.texto}`;
    else historia.push({ role: rol, content: m.texto });
  }
  if (historia[historia.length - 1].role === "assistant") {
    historia.push({ role: "user", content: "(sigue)" });
  }

  const response = await client.messages.create({
    model: MODELO_ASESORA,
    max_tokens: 900,
    system: [{ type: "text", text: SISTEMA, cache_control: { type: "ephemeral" } }],
    tools: [HERRAMIENTA],
    tool_choice: { type: "tool", name: "responder" },
    messages: historia,
  });
  anotarConsumo("asesora", MODELO_ASESORA, response.usage, userId);

  const uso = response.content.find((b): b is Anthropic.ToolUseBlock => b.type === "tool_use");
  const r = (uso?.input ?? {}) as any;
  const mensaje = typeof r.mensaje === "string" && r.mensaje.trim() ? r.mensaje.trim() : "";
  if (!mensaje) throw new Error("La asesora no respondió");
  return {
    mensaje: mensaje.slice(0, 900),
    opciones: Array.isArray(r.opciones)
      ? r.opciones.filter((o: unknown): o is string => typeof o === "string" && !!o.trim()).slice(0, 6).map((o: string) => o.slice(0, 60))
      : [],
    datos: limpiarDatos(r.datos),
    terminado: r.terminado === true,
  };
}
