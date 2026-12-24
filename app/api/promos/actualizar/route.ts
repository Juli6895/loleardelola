import { NextResponse } from "next/server";
import { LOTES, actualizarLote, actualizarTienda } from "@/lib/promos-diarias";
import { cargarComerciosAdmin } from "@/lib/comercios-admin";

// GET /api/promos/actualizar?lote=0..11 — la revisión diaria de promos.
//
// Vercel la llama siete veces al día por cada lote (ver "crons" en
// vercel.json): cada lote es un grupo de tiendas, porque leer el
// catálogo entero de todas no cabe en el minuto que dura una función.
// Ver lib/promos-diarias.ts.
//
// GET /api/promos/actualizar?tienda=esprit.com.co — una sola tienda, para
// las que necesitan el minuto completo (descuentosEnPagina).
//
// Si se configura CRON_SECRET en Vercel, Vercel lo manda solo en cada
// llamada y la ruta rechaza a cualquier otro.
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  await cargarComerciosAdmin();
  const secreto = process.env.CRON_SECRET;
  if (secreto && req.headers.get("authorization") !== `Bearer ${secreto}`) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const params = new URL(req.url).searchParams;
  const tienda = params.get("tienda");
  if (tienda) {
    const resumen = await actualizarTienda(tienda);
    if (!resumen) return NextResponse.json({ error: "Esa tienda no está en la lista" }, { status: 400 });
    return NextResponse.json({ tienda, tiendas: resumen });
  }

  const lote = Number(params.get("lote"));
  if (!Number.isInteger(lote) || lote < 0 || lote >= LOTES) {
    return NextResponse.json({ error: `El lote va de 0 a ${LOTES - 1}` }, { status: 400 });
  }

  const tiendas = await actualizarLote(lote);
  return NextResponse.json({ lote, tiendas });
}
