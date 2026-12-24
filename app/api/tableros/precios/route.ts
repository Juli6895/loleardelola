import { NextResponse } from "next/server";
import { TABLEROS } from "@/lib/tableros";
import { precioActual } from "@/lib/precios";
import { cargarComerciosAdmin } from "@/lib/comercios-admin";

// GET /api/tableros/precios → { precios: { [url]: precioCop } }
//
// El precio de hoy de cada prenda de los tableros, leído en su tienda.
// Los de lib/tableros.ts se escriben a mano al armar el look y se quedan
// viejos (diciembre de 2026: unas botas en $890.000 que ya estaban en
// $712.000). Las prendas que no se pudieron leer, o cuyo enlace es una
// búsqueda, no vienen, y la página deja el precio escrito.
//
// Van todos los tableros juntos porque la respuesta es la misma para
// todas: queda media hora en la caché de Vercel.
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const CACHE = "public, s-maxage=1800, stale-while-revalidate=3600";
const A_LA_VEZ = 8;

export async function GET() {
  await cargarComerciosAdmin();
  const urls = Array.from(new Set(TABLEROS.flatMap((t) => t.prendas.map((p) => p.url))));
  const precios: Record<string, number> = {};
  for (let i = 0; i < urls.length; i += A_LA_VEZ) {
    await Promise.all(
      urls.slice(i, i + A_LA_VEZ).map(async (url) => {
        const hoy = await precioActual(url);
        if (hoy) precios[url] = hoy.precioCop;
      })
    );
  }
  // Si no respondió ninguna tienda, no se guarda: se intenta en la próxima visita.
  const vacio = Object.keys(precios).length === 0;
  return NextResponse.json({ precios }, { headers: { "Cache-Control": vacio ? "no-store" : CACHE } });
}
