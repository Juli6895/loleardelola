import { NextResponse } from "next/server";
import { usuarioActual } from "@/lib/sesion";
import { contextoDe, registrar } from "@/lib/eventos";
import { resumenEstilo, votosDe } from "@/lib/estilo-propio";

// POST /api/estilo-propio  { voto: "si"|"no", url, titulo, tienda, imagen?, precioCop?, tipo, color }
//   → me gusta / no me gusta de una prenda sugerida en las combinaciones
//   del clóset. Queda como evento "prenda_voto" (ver lib/estilo-propio.ts).
// GET /api/estilo-propio
//   → { resumen }: lo que se ve en "Tu estilo propio" de Mi perfil.

const texto = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export async function POST(req: Request) {
  const usuario = await usuarioActual(req);
  if (!usuario) return NextResponse.json({ error: "No pudimos identificarte." }, { status: 400 });

  const body = await req.json().catch(() => null);
  const voto = body?.voto === "si" || body?.voto === "no" ? body.voto : null;
  const url = texto(body?.url, 600);
  if (!voto || !/^https:\/\//.test(url)) {
    return NextResponse.json({ error: "Voto inválido." }, { status: 400 });
  }
  const imagen = texto(body?.imagen, 600);
  await registrar("prenda_voto", contextoDe(req, usuario.id), {
    voto,
    url,
    titulo: texto(body?.titulo, 160),
    tienda: texto(body?.tienda, 60),
    imagen: /^https?:\/\//.test(imagen) ? imagen : null,
    precioCop: typeof body?.precioCop === "number" && body.precioCop > 0 ? Math.round(body.precioCop) : null,
    tipo: texto(body?.tipo, 40),
    color: texto(body?.color, 40),
    origen: texto(body?.origen, 20) || "closet",
  });
  return NextResponse.json({ ok: true });
}

export async function GET(req: Request) {
  const usuario = await usuarioActual(req);
  if (!usuario) return NextResponse.json({ resumen: resumenEstilo([]) });
  return NextResponse.json(
    { resumen: resumenEstilo(await votosDe(usuario.id)) },
    { headers: { "Cache-Control": "no-store" } }
  );
}
