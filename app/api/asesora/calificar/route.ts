import { NextResponse } from "next/server";
import { usuarioActual } from "@/lib/sesion";
import { contextoDe, registrar } from "@/lib/eventos";

// POST /api/asesora/calificar  { estrellas: 1-5, observacion?, mensajes? }
// La calificación que le da la clienta a su asesoría con Lola (pedido de
// Juliana, diciembre de 2026: "con esto sabremos si lo estamos haciendo
// bien"). Va como evento lola_calificacion; se ve en Administración.

export async function POST(req: Request) {
  const usuario = await usuarioActual(req);
  if (!usuario) return NextResponse.json({ error: "No pudimos identificarte." }, { status: 400 });
  const body = await req.json().catch(() => null);
  const estrellas = Math.round(Number(body?.estrellas));
  if (!(estrellas >= 1 && estrellas <= 5)) {
    return NextResponse.json({ error: "Escoge de 1 a 5 estrellas." }, { status: 400 });
  }
  const observacion = typeof body?.observacion === "string" ? body.observacion.trim().slice(0, 600) : "";
  const mensajes = Number.isFinite(Number(body?.mensajes)) ? Math.min(200, Number(body.mensajes)) : null;
  await registrar("lola_calificacion", contextoDe(req, usuario.id), {
    estrellas,
    ...(observacion ? { observacion } : {}),
    ...(mensajes != null ? { mensajes } : {}),
  });
  return NextResponse.json({ ok: true });
}
