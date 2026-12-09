import { NextResponse } from "next/server";
import { usuarioActual } from "@/lib/sesion";
import { contextoDe, registrar } from "@/lib/eventos";
import { cambiarTablero, leerTablero, piezaLimpia } from "@/lib/tablero-lola";

// GET  /api/asesora/tablero → { tablero }: lo que aceptó con Lola.
// POST /api/asesora/tablero  { accion: "si" | "quitar", pieza }
// El tablero que se pega en su manual de estilo (diciembre de 2026).

export async function GET(req: Request) {
  const usuario = await usuarioActual(req);
  if (!usuario) return NextResponse.json({ tablero: [] });
  return NextResponse.json({ tablero: await leerTablero(usuario.id) });
}

export async function POST(req: Request) {
  const usuario = await usuarioActual(req);
  if (!usuario) return NextResponse.json({ error: "No pudimos identificarte." }, { status: 400 });
  const body = await req.json().catch(() => null);
  const pieza = piezaLimpia(body?.pieza);
  const accion = body?.accion === "quitar" ? "quitar" : "si";
  if (!pieza) return NextResponse.json({ error: "Falta la prenda." }, { status: 400 });
  const tablero = await cambiarTablero(usuario.id, pieza, accion);
  if (accion === "si") await registrar("lola_tablero_guardado", contextoDe(req, usuario.id), { tipo: pieza.tipo });
  return NextResponse.json({ tablero });
}
