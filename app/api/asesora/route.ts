import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { usuarioActual } from "@/lib/sesion";
import { esAdmin } from "@/lib/admin-correos";
import { contextoDe, registrar } from "@/lib/eventos";
import { inferirSiluetaPorMedidas } from "@/lib/image-consulting/morfologia";
import { inferirContraste, inferirEstacion } from "@/lib/image-consulting/colorimetria";
import {
  conversarConLola,
  juntarNotas,
  MAX_MENSAJES,
  MAX_RESPUESTAS_DIA,
  type DatosPerfil,
  type Hilo,
  type Memoria,
  type Mensaje,
  type PrendaPropuesta,
} from "@/lib/asesora";
import { COLUMNAS_REQUISITOS, faltaParaLola } from "@/lib/requisitos-lola";
import { parsearManual } from "@/lib/manual-guardado";
import { cargarComerciosAdmin } from "@/lib/comercios-admin";

// Lola lee el expediente con su manual y a veces responde
// dos veces (si la primera choca con las reglas): necesita más tiempo.
export const maxDuration = 120;

// GET  /api/asesora → { mensajes, conMembresia } — la conversación guardada,
//   para seguirla donde quedó (en cualquier dispositivo).
// POST /api/asesora  { mensajes: [{ rol, texto, prendas? }] }
//   → { mensaje, opciones, prendas, perfil? } — la siguiente respuesta de
//     Lola (lib/asesora.ts). Lo que aprende del perfil se guarda en la
//     cuenta; la conversación, el hilo (de qué prenda hablan) y lo que va
//     sabiendo de ella, en lola_memoria (supabase/migracion-memoria-lola.sql).
//     Una lista vacía empieza conversación nueva: lo que sabe de ella sigue.
//
// Lola es solo con membresía (hasta MAX_RESPUESTAS_DIA respuestas al día).

const SIN_TABLA = (e: any) => e?.code === "PGRST205" || e?.code === "42P01";

type MemoriaGuardada = Memoria & { conversacion: Mensaje[] };

async function leerMemoria(userId: string): Promise<MemoriaGuardada> {
  const vacia: MemoriaGuardada = { notas: [], hilo: {}, conversacion: [] };
  const { data, error } = await supabaseAdmin()
    .from("lola_memoria")
    .select("conversacion, hilo, notas")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) {
    if (!SIN_TABLA(error)) console.error("[api/asesora] memoria", error);
    return vacia;
  }
  if (!data) return vacia;
  return {
    conversacion: Array.isArray(data.conversacion) ? data.conversacion : [],
    hilo: (data.hilo ?? {}) as Hilo,
    notas: Array.isArray(data.notas) ? data.notas : [],
  };
}

async function guardarMemoria(userId: string, conversacion: Mensaje[], hilo: Hilo, notas: string[]) {
  const { error } = await supabaseAdmin()
    .from("lola_memoria")
    .upsert({ user_id: userId, conversacion, hilo, notas, updated_at: new Date().toISOString() });
  if (error && !SIN_TABLA(error)) console.error("[api/asesora] guardar memoria", error);
}

/** Los títulos de las fotos que marcó "sí" o "no" (pocos y cortos). */
const titulos = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((t) => typeof t === "string" && t.trim()).slice(0, 6).map((t) => t.trim().slice(0, 100)) : [];

/** Solo lo que hace falta guardar de cada prenda (las fotos se buscan de nuevo). */
function prendasLimpias(v: unknown): PrendaPropuesta[] | undefined {
  if (!Array.isArray(v)) return undefined;
  const r = v
    .filter((p: any) => typeof p?.tipo === "string" && p.tipo.trim())
    .slice(0, 4)
    .map((p: any) => {
      const si = titulos(p.si);
      const no = titulos(p.no);
      return {
        tipo: String(p.tipo).slice(0, 60),
        color: typeof p.color === "string" ? p.color.slice(0, 40) : "",
        porQue: typeof p.porQue === "string" ? p.porQue.slice(0, 300) : "",
        ...(si.length ? { si } : {}),
        ...(no.length ? { no } : {}),
      };
    });
  return r.length ? r : undefined;
}

/**
 * Lo que le falta para hablar con Lola: el formulario (lib/requisitos-lola)
 * y su manual de estilo, que es de donde Lola trabaja (si no lo tiene, la
 * pantalla se lo arma antes de empezar).
 */
async function faltaDe(userId: string) {
  const { data } = await supabaseAdmin()
    .from("users")
    .select(`${COLUMNAS_REQUISITOS}, manual_md`)
    .eq("id", userId)
    .single();
  return { falta: faltaParaLola(data), tieneManual: !!parsearManual((data as any)?.manual_md) };
}

const tieneMembresia = (u: { plan?: string | null; email?: string | null }) =>
  u.plan === "membresia" || esAdmin(u.email ?? "");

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

export async function GET(req: Request) {
  await cargarComerciosAdmin();
  const usuario = await usuarioActual(req);
  if (!usuario) return NextResponse.json({ mensajes: [], conMembresia: false });
  const conMembresia = tieneMembresia(usuario);
  // Sin membresía también va lo que le falta del perfil: el aviso de
  // arriba le dice su siguiente paso (components/BannerNavidad).
  if (!conMembresia) return NextResponse.json({ mensajes: [], conMembresia, ...(await faltaDe(usuario.id)) });
  const [m, { falta, tieneManual }] = await Promise.all([leerMemoria(usuario.id), faltaDe(usuario.id)]);
  return NextResponse.json({ mensajes: m.conversacion, hilo: m.hilo, conMembresia, falta, tieneManual });
}

export async function POST(req: Request) {
  await cargarComerciosAdmin();
  const usuario = await usuarioActual(req);
  if (!usuario) return NextResponse.json({ error: "No pudimos identificarte." }, { status: 400 });

  const conMembresia = tieneMembresia(usuario);
  if (!conMembresia) {
    return NextResponse.json(
      { error: "Para activar a Lola necesitas la membresía.", destrabaCon: "membresia" },
      { status: 402 }
    );
  }

  const body = await req.json().catch(() => null);
  const mensajes: Mensaje[] = (Array.isArray(body?.mensajes) ? body.mensajes : [])
    .filter((m: any) => (m?.rol === "lola" || m?.rol === "clienta") && typeof m?.texto === "string" && m.texto.trim())
    .map((m: any): Mensaje => {
      const prendas = m.rol === "lola" ? prendasLimpias(m.prendas) : undefined;
      return {
        rol: m.rol,
        texto: m.texto.trim().slice(0, m.rol === "clienta" ? 500 : 1200),
        ...(prendas ? { prendas } : {}),
      };
    });
  if (mensajes.length > MAX_MENSAJES) {
    return NextResponse.json(
      { error: "Esta conversación ya es muy larga. Empieza una nueva y seguimos." },
      { status: 400 }
    );
  }

  // Antes de hablar con Lola, el formulario del perfil (Juliana, dic. 2026).
  const { falta, tieneManual } = await faltaDe(usuario.id);
  if (falta.length > 0) {
    return NextResponse.json(
      {
        error: `Antes de hablar con Lola completa tu perfil: falta ${falta.map((f) => f.texto).join(", ")}.`,
        destrabaCon: "perfil",
        falta,
      },
      { status: 409 }
    );
  }
  // Lola trabaja desde su manual: sin manual no empieza.
  if (!tieneManual) {
    return NextResponse.json(
      { error: "Antes de hablar con Lola armamos tu manual de estilo.", destrabaCon: "manual", falta: [] },
      { status: 409 }
    );
  }

  if (!esAdmin(usuario.email) && (await respuestasDeHoy(usuario.id)) >= MAX_RESPUESTAS_DIA) {
    return NextResponse.json({ error: "Por hoy ya conversamos bastante. Vuelve mañana y seguimos." }, { status: 429 });
  }
  if (mensajes.length === 0) registrar("asesora_inicio", contextoDe(req, usuario.id), { conMembresia });

  try {
    // Lo que ya sabe de ella sigue aunque empiece conversación nueva; el
    // hilo de prendas, no.
    const memoria = await leerMemoria(usuario.id);
    if (mensajes.length === 0) memoria.hilo = {};
    const r = await conversarConLola(mensajes, usuario.id, memoria);
    const perfil = await guardarLoNuevo(usuario.id, r.datos).catch(() => null);
    const prendas = prendasLimpias(r.prendas);
    const conversacion: Mensaje[] = [
      ...mensajes,
      { rol: "lola" as const, texto: r.mensaje, ...(prendas ? { prendas } : {}) },
    ].slice(-MAX_MENSAJES);
    await guardarMemoria(usuario.id, conversacion, r.hilo, juntarNotas(memoria.notas, r.aprendi));
    return NextResponse.json({ mensaje: r.mensaje, opciones: r.opciones, prendas: r.prendas, hilo: r.hilo, perfil, conMembresia });
  } catch (e) {
    console.error("[api/asesora]", e);
    registrar("asesora_error", contextoDe(req, usuario.id), { motivo: String((e as Error)?.message ?? e).slice(0, 120) });
    return NextResponse.json({ error: "Lola no pudo responder. Intenta de nuevo." }, { status: 500 });
  }
}
