import { NextResponse } from "next/server";
import { resolverUserId } from "@/lib/sesion";
import { supabaseAdmin } from "@/lib/supabase";
import { huellaDe } from "@/lib/eventos";

// GET /api/avisos-solucionados
//   → { aviso: { clave, servicio, ruta } | null }: el último "ya está
//     solucionado" (app/api/admin/errores) que esta persona no ha visto.
// POST /api/avisos-solucionados  { clave }
//   → lo marca como visto (evento "error_solucionado_visto").
//
// Se busca por la cuenta y por el navegador: a quien le falló sin
// cuenta le sale igual en ese navegador.

const DIAS = 30;

async function quienEs(req: Request) {
  const userId = await resolverUserId(req).catch(() => null);
  // Solo letras, números y guiones: va dentro del filtro de la consulta.
  const d = req.headers.get("x-device-id") ?? "";
  const deviceId = /^[A-Za-z0-9_-]{8,128}$/.test(d) ? d : null;
  return { userId, deviceId };
}

export async function GET(req: Request) {
  const { userId, deviceId } = await quienEs(req);
  if (!userId && !deviceId) return NextResponse.json({ aviso: null });

  const filtro = [userId ? `user_id.eq.${userId}` : null, deviceId ? `device_id.eq.${deviceId}` : null]
    .filter(Boolean)
    .join(",");
  const desde = new Date(Date.now() - DIAS * 24 * 3600_000).toISOString();
  const { data } = await supabaseAdmin()
    .from("eventos")
    .select("nombre, props, created_at")
    .in("nombre", ["error_solucionado", "error_solucionado_visto"])
    .or(filtro)
    .gte("created_at", desde)
    .order("created_at", { ascending: false })
    .limit(50);

  const vistos = new Set(
    (data ?? []).filter((e) => e.nombre === "error_solucionado_visto").map((e) => String(e.props?.clave ?? ""))
  );
  const pendiente = (data ?? []).find(
    (e) => e.nombre === "error_solucionado" && !vistos.has(String(e.props?.clave ?? ""))
  );
  if (!pendiente) return NextResponse.json({ aviso: null });
  const ruta = String(pendiente.props?.ruta ?? "/");
  return NextResponse.json({
    aviso: {
      clave: String(pendiente.props?.clave ?? ""),
      servicio: String(pendiente.props?.servicio ?? "LoleardLola"),
      ruta: ruta.startsWith("/") && !ruta.startsWith("//") ? ruta : "/",
    },
  });
}

export async function POST(req: Request) {
  const { userId, deviceId } = await quienEs(req);
  const body = await req.json().catch(() => null);
  const clave = typeof body?.clave === "string" ? body.clave.slice(0, 400) : "";
  if (!clave || (!userId && !deviceId)) return NextResponse.json({ ok: false }, { status: 400 });
  // Directo (no con registrar): si no queda anotado, el aviso volvería a salir.
  const huella = huellaDe(req);
  await supabaseAdmin()
    .from("eventos")
    .insert({
      nombre: "error_solucionado_visto",
      user_id: userId,
      device_id: deviceId,
      sesion_id: req.headers.get("x-sesion-id"),
      props: huella ? { clave, huella } : { clave },
    });
  return NextResponse.json({ ok: true });
}
