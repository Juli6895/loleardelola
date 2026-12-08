import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { usuarioActual } from "@/lib/sesion";
import { esAdmin } from "@/lib/admin-correos";
import { contextoDe, registrar } from "@/lib/eventos";
import { inferirSiluetaPorMedidas } from "@/lib/image-consulting/morfologia";
import { inferirContraste, inferirEstacion } from "@/lib/image-consulting/colorimetria";
import {
  conversarConLola,
  MAX_MENSAJES,
  MAX_RESPUESTAS_DIA,
  MAX_RESPUESTAS_DIA_GRATIS,
  type DatosPerfil,
  type Mensaje,
} from "@/lib/asesora";

// POST /api/asesora  { mensajes: [{ rol: "lola" | "clienta", texto }] }
//   → { mensaje, opciones, prendas, perfil? } — la siguiente respuesta de
//     Lola (lib/asesora.ts). La conversación la guarda el navegador y la
//     manda completa cada vez. Lo que Lola aprende del perfil en la
//     conversación se guarda en la cuenta (perfil va en la respuesta).
//
// Con membresía conversa todo lo que quiera (hasta MAX_RESPUESTAS_DIA);
// sin ella, unas pocas respuestas al día para que la conozca.

/** Cuántas respuestas le ha dado Lola hoy (las anota costos.ts). */
async function respuestasDeHoy(userId: string): Promise<number> {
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

/** Guarda en su perfil lo nuevo que le contó a Lola. */
async function guardarLoNuevo(userId: string, d: DatosPerfil) {
  if (Object.keys(d).length === 0) return null;
  const sb = supabaseAdmin();
  const { data: f } = await sb
    .from("users")
    .select("bust_cm, waist_cm, hip_cm, tono_piel, color_cabello, subtono, contraste")
    .eq("id", userId)
    .single();
  const cambios: Record<string, unknown> = {};
  if (d.rangoEdad) cambios.rango_edad = d.rangoEdad;
  if (d.heightCm) cambios.height_cm = d.heightCm;
  if (d.largoCabello) cambios.largo_cabello = d.largoCabello;
  if (d.proyeccion) cambios.proyeccion = d.proyeccion;
  if (d.personalidad) {
    cambios.personalidad = d.personalidad;
    cambios.personalidad_secundaria = d.personalidadSecundaria ?? null;
    cambios.personalidad_fuente = "conversación con Lola";
  }
  // Medidas: las tres juntas, para calcular la silueta.
  const busto = d.bustCm ?? f?.bust_cm;
  const cintura = d.waistCm ?? f?.waist_cm;
  const cadera = d.hipCm ?? f?.hip_cm;
  if ((d.bustCm || d.waistCm || d.hipCm) && busto && cintura && cadera) {
    Object.assign(cambios, {
      bust_cm: busto,
      waist_cm: cintura,
      hip_cm: cadera,
      silueta: inferirSiluetaPorMedidas(busto, cintura, cadera),
    });
  }
  // Color: el contraste sale de piel + cabello; la estación, del subtono.
  if (d.tonoPiel || d.colorCabello || d.subtono) {
    const piel = d.tonoPiel ?? f?.tono_piel ?? null;
    const cabello = d.colorCabello ?? f?.color_cabello ?? null;
    const subtono = d.subtono ?? f?.subtono ?? null;
    const contraste = inferirContraste(piel, cabello);
    Object.assign(cambios, {
      tono_piel: piel,
      color_cabello: cabello,
      subtono,
      contraste,
      estacion: subtono && contraste ? inferirEstacion(subtono, contraste) : null,
    });
  }
  if (Object.keys(cambios).length === 0) return null;
  const { data } = await sb
    .from("users")
    .update(cambios)
    .eq("id", userId)
    .select(
      "bust_cm, waist_cm, hip_cm, height_cm, peso_kg, silueta, tono_piel, color_cabello, largo_cabello, subtono, contraste, estacion, proyeccion, personalidad, personalidad_secundaria, personalidad_fuente, rango_edad"
    )
    .single();
  return data;
}

export async function POST(req: Request) {
  const usuario = await usuarioActual(req);
  if (!usuario) return NextResponse.json({ error: "No pudimos identificarte." }, { status: 400 });

  const body = await req.json().catch(() => null);
  const mensajes: Mensaje[] = (Array.isArray(body?.mensajes) ? body.mensajes : [])
    .filter((m: any) => (m?.rol === "lola" || m?.rol === "clienta") && typeof m?.texto === "string" && m.texto.trim())
    .map((m: any) => ({ rol: m.rol, texto: m.texto.trim().slice(0, m.rol === "clienta" ? 500 : 1200) }));
  if (mensajes.length > MAX_MENSAJES) {
    return NextResponse.json(
      { error: "Esta conversación ya es muy larga. Empieza una nueva y seguimos." },
      { status: 400 }
    );
  }

  const conMembresia = usuario.plan === "membresia" || esAdmin(usuario.email);
  const tope = conMembresia ? MAX_RESPUESTAS_DIA : MAX_RESPUESTAS_DIA_GRATIS;
  if (!esAdmin(usuario.email) && (await respuestasDeHoy(usuario.id)) >= tope) {
    return NextResponse.json(
      conMembresia
        ? { error: "Por hoy ya conversamos bastante. Vuelve mañana y seguimos." }
        : {
            error: "Por hoy llegaste a las respuestas gratis de Lola. Con la membresía conversas con ella todo lo que quieras.",
            destrabaCon: "membresia",
          },
      { status: 429 }
    );
  }
  if (mensajes.length === 0) registrar("asesora_inicio", contextoDe(req, usuario.id), { conMembresia });

  try {
    const r = await conversarConLola(mensajes, usuario.id);
    const perfil = await guardarLoNuevo(usuario.id, r.datos).catch(() => null);
    return NextResponse.json({ mensaje: r.mensaje, opciones: r.opciones, prendas: r.prendas, perfil, conMembresia });
  } catch (e) {
    console.error("[api/asesora]", e);
    registrar("asesora_error", contextoDe(req, usuario.id), { motivo: String((e as Error)?.message ?? e).slice(0, 120) });
    return NextResponse.json({ error: "Lola no pudo responder. Intenta de nuevo." }, { status: 500 });
  }
}
