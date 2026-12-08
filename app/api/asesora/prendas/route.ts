import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { resolverUserId } from "@/lib/sesion";
import { buscarConFavoritasPrimero, esAccesorio } from "@/lib/catalogo-tiendas";

// GET /api/asesora/prendas?tipo=blazer&color=beige
//   → { productos }: hasta 2 prendas reales de las tiendas (foto, tienda,
//     precio) para una prenda que propuso Lola. Va aparte de
//     /api/asesora para que Lola conteste de una vez y las fotos lleguen
//     después: buscar en las tiendas puede tardar.
// Sus marcas favoritas salen primero. Si no hay, se va buscando más
// general (ver abajo).

export const maxDuration = 30;
const MAXIMO = 2;

export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const tipo = (params.get("tipo") ?? "").trim().slice(0, 60);
  const color = (params.get("color") ?? "").trim().slice(0, 40) || null;
  if (!tipo || esAccesorio(tipo)) return NextResponse.json({ productos: [] });

  const userId = await resolverUserId(req).catch(() => null);
  let favoritas: string[] = [];
  if (userId) {
    const { data } = await supabaseAdmin().from("users").select("marcas_favoritas").eq("id", userId).single();
    if (Array.isArray(data?.marcas_favoritas)) {
      favoritas = (data.marcas_favoritas as unknown[]).filter((d): d is string => typeof d === "string");
    }
  }

  const buscar = (t: string, c: string | null) =>
    buscarConFavoritasPrimero({ tipo: t, color: c, rasgos: [] }, MAXIMO * 3, favoritas)
      .then((l) => {
        // Con foto y precio, y sin repetir la misma prenda en otra variante.
        const vistas = new Set<string>();
        return l.filter((x) => {
          const k = `${x.tienda}|${x.titulo}`.toLowerCase();
          if (!x.imagen || !x.precioCop || vistas.has(k)) return false;
          vistas.add(k);
          return true;
        });
      })
      .catch(() => []);
  // De lo más exacto a lo más general: "vestido midi de lino" verde →
  // "vestido midi" verde → "vestido" verde → "vestido midi" de cualquier color.
  const palabras = tipo.split(/\s+/).filter((p) => !["de", "en", "con", "y"].includes(p.toLowerCase()));
  const tipos = Array.from(new Set([tipo, palabras.slice(0, 2).join(" "), palabras[0]].filter(Boolean)));
  const intentos: Array<[string, string | null]> = [
    ...tipos.map((t): [string, string | null] => [t, color]),
    ...(color ? [[tipos[Math.min(1, tipos.length - 1)], null] as [string, null]] : []),
  ];
  let productos: Awaited<ReturnType<typeof buscar>> = [];
  for (const [t, c] of intentos) {
    productos = await buscar(t, c);
    if (productos.length > 0) break;
  }
  return NextResponse.json({ productos: productos.slice(0, MAXIMO) });
}
