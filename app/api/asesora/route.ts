import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { usuarioActual } from "@/lib/sesion";
import { esAdmin } from "@/lib/admin-correos";
import { contextoDe, registrar } from "@/lib/eventos";
import { inferirSiluetaPorMedidas } from "@/lib/image-consulting/morfologia";
import { inferirContraste, inferirEstacion } from "@/lib/image-consulting/colorimetria";
import {
  conversar,
  juntar,
  limpiarDatos,
  MAX_MENSAJES,
  MAX_MENSAJES_DIA,
  type DatosAsesora,
  type Mensaje,
} from "@/lib/asesora";

// POST /api/asesora  { mensajes: [{ rol, texto }], datos }
//   → { mensaje, opciones, datos, terminado, perfil?, conMembresia }
// La asesora que conversa (lib/asesora.ts). La conversación la guarda el
// navegador y la manda completa cada vez; acá no se guarda el chat, solo
// el perfil cuando termina (y lo que contó de sus gustos, para el manual).

const COLUMNAS =
  "bust_cm, waist_cm, hip_cm, height_cm, peso_kg, silueta, tono_piel, color_cabello, largo_cabello, subtono, contraste, estacion, proyeccion, personalidad, personalidad_secundaria, personalidad_fuente, rango_edad";

function desdeFila(f: any): DatosAsesora {
  return limpiarDatos({
    rangoEdad: f?.rango_edad,
    bustCm: f?.bust_cm,
    waistCm: f?.waist_cm,
    hipCm: f?.hip_cm,
    heightCm: f?.height_cm,
    pesoKg: f?.peso_kg,
    tonoPiel: f?.tono_piel,
    subtono: f?.subtono,
    colorCabello: f?.color_cabello,
    largoCabello: f?.largo_cabello,
    proyeccion: f?.proyeccion,
    personalidad: f?.personalidad,
    personalidadSecundaria: f?.personalidad_secundaria,
  });
}

/** Cuántos mensajes le ha contestado la asesora hoy (lo anota costos.ts). */
async function mensajesDeHoy(userId: string): Promise<number> {
  const hoy = new Date();
  hoy.setUTCHours(5, 0, 0, 0); // medianoche en Colombia
  if (hoy.getTime() > Date.now()) hoy.setUTCDate(hoy.getUTCDate() - 1);
  const { count } = await supabaseAdmin()
    .from("eventos")
    .select("id", { count: "exact", head: true })
    .eq("nombre", "consumo_ia")
    .eq("user_id", userId)
    .eq("props->>servicio", "asesora")
    .gte("created_at", hoy.toISOString());
  return count ?? 0;
}

export async function POST(req: Request) {
  const usuario = await usuarioActual(req);
  if (!usuario) return NextResponse.json({ error: "No pudimos identificarte." }, { status: 400 });

  const body = await req.json().catch(() => null);
  const mensajes: Mensaje[] = (Array.isArray(body?.mensajes) ? body.mensajes : [])
    .filter((m: any) => (m?.rol === "asesora" || m?.rol === "clienta") && typeof m?.texto === "string" && m.texto.trim())
    .map((m: any) => ({ rol: m.rol, texto: m.texto.trim().slice(0, m.rol === "clienta" ? 500 : 900) }));
  if (mensajes.length > MAX_MENSAJES) {
    return NextResponse.json(
      { error: "Esta conversación ya es muy larga. Guarda lo que llevas o empieza de nuevo." },
      { status: 400 }
    );
  }
  if (!esAdmin(usuario.email) && (await mensajesDeHoy(usuario.id)) >= MAX_MENSAJES_DIA) {
    return NextResponse.json(
      { error: "Por hoy ya conversamos bastante. Vuelve mañana y seguimos." },
      { status: 429 }
    );
  }

  const sb = supabaseAdmin();
  const { data: fila } = await sb.from("users").select(COLUMNAS).eq("id", usuario.id).single();
  // Lo de su perfil + lo que ya salió en esta conversación.
  const conocido = juntar(desdeFila(fila), limpiarDatos(body?.datos));
  if (mensajes.length === 0) registrar("asesora_inicio", contextoDe(req, usuario.id));

  let r;
  try {
    r = await conversar(mensajes, conocido, usuario.id, usuario.nombre);
  } catch (e) {
    console.error("[api/asesora]", e);
    registrar("asesora_error", contextoDe(req, usuario.id), { motivo: String((e as Error)?.message ?? e).slice(0, 120) });
    return NextResponse.json({ error: "La asesora no pudo responder. Intenta de nuevo." }, { status: 500 });
  }
  const datos = juntar(conocido, r.datos);
  const conMembresia = usuario.plan === "membresia" || esAdmin(usuario.email);

  if (!r.terminado) {
    return NextResponse.json({ mensaje: r.mensaje, opciones: r.opciones, datos, terminado: false, conMembresia });
  }

  // Terminó: se guarda en su perfil, igual que el formulario de Mi perfil.
  const medidas = datos.bustCm && datos.waistCm && datos.hipCm;
  const contraste = inferirContraste(datos.tonoPiel ?? null, datos.colorCabello ?? null);
  const estacion = datos.subtono && contraste ? inferirEstacion(datos.subtono, contraste) : null;
  const cambios: Record<string, unknown> = {
    rango_edad: datos.rangoEdad ?? null,
    bust_cm: datos.bustCm ?? null,
    waist_cm: datos.waistCm ?? null,
    hip_cm: datos.hipCm ?? null,
    height_cm: datos.heightCm ?? null,
    peso_kg: datos.pesoKg ?? null,
    silueta: medidas ? inferirSiluetaPorMedidas(datos.bustCm!, datos.waistCm!, datos.hipCm!) : fila?.silueta ?? null,
    tono_piel: datos.tonoPiel ?? null,
    color_cabello: datos.colorCabello ?? null,
    largo_cabello: datos.largoCabello ?? null,
    subtono: datos.subtono ?? null,
    contraste,
    estacion,
    proyeccion: datos.proyeccion ?? null,
  };
  if (datos.personalidad && datos.personalidad !== fila?.personalidad) {
    cambios.personalidad = datos.personalidad;
    cambios.personalidad_secundaria = datos.personalidadSecundaria ?? null;
    cambios.personalidad_fuente = "conversación con la asesora";
  }
  const { data: perfil, error } = await sb.from("users").update(cambios).eq("id", usuario.id).select(COLUMNAS).single();
  if (error) {
    registrar("perfil_error", contextoDe(req, usuario.id), { motivo: error.message.slice(0, 120), origen: "asesora" });
    return NextResponse.json({ error: "No pudimos guardar tu perfil. Intenta de nuevo." }, { status: 500 });
  }
  registrar("asesora_terminada", contextoDe(req, usuario.id), { mensajes: mensajes.length + 1, gustos: datos.gustos ?? null });
  return NextResponse.json({ mensaje: r.mensaje, opciones: [], datos, terminado: true, perfil, conMembresia });
}
