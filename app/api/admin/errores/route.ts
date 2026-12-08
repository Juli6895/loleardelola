import { NextResponse } from "next/server";
import { exigirAdmin } from "@/lib/admin";
import { supabaseAdmin } from "@/lib/supabase";
import { enviarErrorSolucionado } from "@/lib/email";
import { notificar } from "@/lib/push";

// POST /api/admin/errores
//   { clave, servicio, ruta, personas: [{ userId, deviceId }] }
// "Solucionado: avisarles" en Administración → Errores. A cada persona a
// la que le falló ese error:
//   - un correo, si tiene cuenta con correo;
//   - una notificación al celular, si las activó;
//   - y siempre queda el evento "error_solucionado": con él le sale el
//     aviso en la app la próxima vez que entre (components/AvisoSolucionado)
//     y el tablero sabe que ya se le avisó (no se le avisa dos veces).

const SITIO = "https://www.loleardlola.com";
const MAX_PERSONAS = 300;

const texto = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export async function POST(req: Request) {
  const permiso = await exigirAdmin(req);
  if (!permiso.ok) return NextResponse.json({ error: permiso.error }, { status: permiso.status });

  const body = await req.json().catch(() => null);
  const clave = texto(body?.clave, 400);
  const servicio = texto(body?.servicio, 80) || "LoleardLola";
  const ruta = texto(body?.ruta, 200);
  const url = SITIO + (ruta.startsWith("/") && !ruta.startsWith("//") ? ruta : "/");
  const personas: Array<{ userId: string | null; deviceId: string | null }> = (
    Array.isArray(body?.personas) ? body.personas : []
  )
    .slice(0, MAX_PERSONAS)
    .map((p: { userId?: unknown; deviceId?: unknown }) => ({
      userId: texto(p?.userId, 64) || null,
      deviceId: texto(p?.deviceId, 128) || null,
    }))
    .filter((p: { userId: string | null; deviceId: string | null }) => p.userId || p.deviceId);
  if (!clave || personas.length === 0) {
    return NextResponse.json({ error: "No hay a quién avisarle." }, { status: 400 });
  }

  const sb = supabaseAdmin();
  const ids = Array.from(new Set(personas.map((p) => p.userId).filter((x): x is string => !!x)));
  const { data: cuentas } = ids.length
    ? await sb.from("users").select("id, email").in("id", ids)
    : { data: [] as Array<{ id: string; email: string | null }> };
  const correoDe = new Map((cuentas ?? []).map((u) => [u.id as string, u.email as string | null]));

  let porCorreo = 0;
  let alCelular = 0;
  const yaConCorreo = new Set<string>();
  for (const p of personas) {
    const correo = p.userId ? correoDe.get(p.userId) : null;
    let correoOk = false;
    if (correo && !yaConCorreo.has(correo)) {
      yaConCorreo.add(correo);
      const r = await enviarErrorSolucionado(correo, { servicio, url }).catch(() => ({ enviado: false }));
      correoOk = !!r.enviado;
      if (correoOk) porCorreo++;
    }
    const push = p.userId
      ? await notificar(p.userId, {
          titulo: "Ya está solucionado",
          cuerpo: `Lo que te falló en ${servicio} ya funciona. Puedes continuar.`,
          url,
        }).catch(() => 0)
      : 0;
    if (push > 0) alCelular++;
    await sb.from("eventos").insert({
      nombre: "error_solucionado",
      user_id: p.userId,
      device_id: p.deviceId,
      props: { clave, servicio, ruta: url.slice(SITIO.length), correo: correoOk, celular: push > 0 },
    });
  }

  return NextResponse.json({ ok: true, personas: personas.length, porCorreo, alCelular });
}
