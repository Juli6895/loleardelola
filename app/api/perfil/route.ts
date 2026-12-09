import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { resolverUserId } from "@/lib/sesion";
import { contextoDe, registrar } from "@/lib/eventos";
import { inferirSiluetaPorMedidas } from "@/lib/image-consulting/morfologia";
import {
  inferirContraste,
  inferirEstacion,
} from "@/lib/image-consulting/colorimetria";
import type { RangoEdad, Subtono, TonoPiel } from "@/types";
import { PROYECCIONES, type Proyeccion } from "@/lib/image-consulting/proyeccion";

// GET /api/perfil → medidas y silueta guardadas de este dispositivo
export async function GET(req: Request) {
  const userId = await resolverUserId(req);
  if (!userId) {
    return NextResponse.json({ error: "Falta el id de dispositivo" }, { status: 400 });
  }

  const sb = supabaseAdmin();
  const { data, error } = await sb
    .from("users")
    .select(
      "bust_cm, waist_cm, hip_cm, height_cm, peso_kg, silueta, tono_piel, color_cabello, largo_cabello, subtono, contraste, estacion, proyeccion, personalidad, personalidad_secundaria, personalidad_fuente, rango_edad"
    )
    .eq("id", userId)
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ perfil: data });
}

// POST /api/perfil → guarda medidas (cm) y calcula la silueta
// Body: { bustCm, waistCm, hipCm, heightCm? }
export async function POST(req: Request) {
  try {
    return await guardarPerfil(req);
  } catch (e) {
    // Sin este catch, un error inesperado sale como 500 con cuerpo
    // vacío y el navegador muestra "Unexpected end of JSON input", que
    // no le dice nada a nadie. Mejor un JSON con el motivo.
    console.error("[api/perfil] POST falló:", e);
    return NextResponse.json(
      { error: "No pudimos guardar tu perfil. Intenta de nuevo." },
      { status: 500 }
    );
  }
}

async function guardarPerfil(req: Request) {
  const userId = await resolverUserId(req);
  if (!userId) {
    return NextResponse.json({ error: "Falta el id de dispositivo" }, { status: 400 });
  }

  const body = await req.json();
  const bustCm = Number(body.bustCm);
  const waistCm = Number(body.waistCm);
  const hipCm = Number(body.hipCm);
  const heightCm =
    body.heightCm != null && body.heightCm !== "" ? Number(body.heightCm) : null;

  const medidasValidas = [bustCm, waistCm, hipCm].every(
    (n) => Number.isFinite(n) && n > 30 && n < 200
  );
  if (!medidasValidas) {
    return NextResponse.json(
      { error: "Revisa las medidas de busto, cintura y cadera (en cm)." },
      { status: 400 }
    );
  }

  const silueta = inferirSiluetaPorMedidas(bustCm, waistCm, hipCm);

  // Colorimetría (Pilar 1 del manual). El contraste no se pregunta: se
  // deduce del tono de piel + el color de cabello.
  const TONOS_VALIDOS: TonoPiel[] = ["blanca", "canela", "morena", "negra"];
  const tonoPiel = TONOS_VALIDOS.includes(body.tonoPiel)
    ? (body.tonoPiel as TonoPiel)
    : null;
  const colorCabello =
    typeof body.colorCabello === "string" && body.colorCabello.trim()
      ? body.colorCabello.trim()
      : null;

  const contraste = inferirContraste(tonoPiel, colorCabello);

  // El subtono (frío/cálido) quedó fuera del cuestionario — ver
  // types/index.ts. Se sigue aceptando si llega, para no romper nada y
  // para cuando lo volvamos a preguntar de otra forma. Sin él no hay
  // estación, y eso está bien: el consejo de contraste no la necesita.
  const SUBTONOS_VALIDOS: Subtono[] = ["frio", "calido", "neutro"];
  // Si no llega, se queda el que ya tenía (se lo pudo haber contado a
  // Lola): guardar el formulario no lo borra.
  let subtono: Subtono | null = SUBTONOS_VALIDOS.includes(body.subtono) ? (body.subtono as Subtono) : null;
  if (!subtono) {
    const { data: antes } = await supabaseAdmin().from("users").select("subtono").eq("id", userId).single();
    subtono = SUBTONOS_VALIDOS.includes(antes?.subtono) ? (antes!.subtono as Subtono) : null;
  }
  const estacion =
    subtono && contraste ? inferirEstacion(subtono, contraste) : null;

  // Pilar 4: lo que quiere proyectar. Manda sobre el gusto cuando
  // los pilares se contradicen — ver lib/manual-estilo.ts.
  const proyeccion = Object.keys(PROYECCIONES).includes(body.proyeccion)
    ? (body.proyeccion as Proyeccion)
    : null;

  const RANGOS_EDAD_VALIDOS: RangoEdad[] = ["18-24", "25-34", "35-44", "45-54", "55-64", "65+"];
  const rangoEdad = RANGOS_EDAD_VALIDOS.includes(body.rangoEdad)
    ? (body.rangoEdad as RangoEdad)
    : null;

  const pesoKg =
    body.pesoKg != null && body.pesoKg !== "" && Number.isFinite(Number(body.pesoKg))
      ? Number(body.pesoKg)
      : null;

  const texto = (v: unknown) =>
    typeof v === "string" && v.trim() ? v.trim() : null;

  const sb = supabaseAdmin();
  const { data, error } = await sb
    .from("users")
    .update({
      bust_cm: bustCm,
      waist_cm: waistCm,
      hip_cm: hipCm,
      height_cm: heightCm,
      peso_kg: pesoKg,
      silueta,
      tono_piel: tonoPiel,
      color_cabello: colorCabello,
      largo_cabello: texto(body.largoCabello),
      proyeccion,
      subtono,
      contraste,
      estacion,
      rango_edad: rangoEdad,
    })
    .eq("id", userId)
    .select(
      "bust_cm, waist_cm, hip_cm, height_cm, peso_kg, silueta, tono_piel, color_cabello, largo_cabello, subtono, contraste, estacion, proyeccion, personalidad, personalidad_secundaria, personalidad_fuente, rango_edad"
    )
    .single();

  if (error) {
    registrar("perfil_error", contextoDe(req, userId), { motivo: error.message.slice(0, 120) });
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  registrar("perfil_guardado", contextoDe(req, userId));
  return NextResponse.json({ perfil: data });
}

// PATCH /api/perfil  { tonoPiel?, colorCabello?, subtono }
// Lo que responde en las preguntas de colorimetría de Mi perfil
// (components/ColorimetriaGratis) se guarda en su cuenta de una vez, con
// su estación: sin eso Lola no conoce su paleta (diciembre de 2026).
export async function PATCH(req: Request) {
  const userId = await resolverUserId(req);
  if (!userId) return NextResponse.json({ error: "Falta el id de dispositivo" }, { status: 400 });
  const body = await req.json().catch(() => ({}));
  const SUBTONOS_VALIDOS: Subtono[] = ["frio", "calido", "neutro"];
  const TONOS_VALIDOS: TonoPiel[] = ["blanca", "canela", "morena", "negra"];
  if (!SUBTONOS_VALIDOS.includes(body.subtono)) {
    return NextResponse.json({ error: "Falta el subtono." }, { status: 400 });
  }
  const sb = supabaseAdmin();
  const { data: antes } = await sb.from("users").select("tono_piel, color_cabello").eq("id", userId).single();
  const tonoPiel = TONOS_VALIDOS.includes(body.tonoPiel) ? (body.tonoPiel as TonoPiel) : (antes?.tono_piel ?? null);
  const colorCabello =
    typeof body.colorCabello === "string" && body.colorCabello.trim()
      ? body.colorCabello.trim().slice(0, 40)
      : (antes?.color_cabello ?? null);
  const subtono = body.subtono as Subtono;
  const contraste = inferirContraste(tonoPiel, colorCabello);
  const { error } = await sb
    .from("users")
    .update({
      tono_piel: tonoPiel,
      color_cabello: colorCabello,
      subtono,
      contraste,
      estacion: contraste ? inferirEstacion(subtono, contraste) : null,
    })
    .eq("id", userId);
  if (error) return NextResponse.json({ error: "No pudimos guardar tu colorimetría." }, { status: 500 });
  return NextResponse.json({ ok: true });
}
