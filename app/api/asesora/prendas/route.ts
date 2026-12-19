import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { resolverUserId } from "@/lib/sesion";
import { buscarConFavoritasPrimero, esAccesorio } from "@/lib/catalogo-tiendas";
import { coincideColor } from "@/lib/color-swatch";
import { cargarComerciosAdmin } from "@/lib/comercios-admin";

// GET /api/asesora/prendas?tipo=blazer&color=beige
//   → { productos }: todas las prendas reales que se encuentren en las
//     tiendas (foto, tienda, precio; hasta MAXIMO) para una prenda que
//     propuso Lola. Va aparte de
//     /api/asesora para que Lola conteste de una vez y las fotos lleguen
//     después: buscar en las tiendas puede tardar.
// Sus marcas favoritas salen primero. Si no hay, se va buscando más
// general (ver abajo).

export const maxDuration = 30;
const MAXIMO = 60;

/** Reparte la lista para que no salgan seguidas las de una misma tienda. */
function alternarTiendas<T extends { tienda: string }>(lista: T[]): T[] {
  const porTienda = new Map<string, T[]>();
  for (const x of lista) porTienda.set(x.tienda, [...(porTienda.get(x.tienda) ?? []), x]);
  const colas = Array.from(porTienda.values());
  const r: T[] = [];
  for (let i = 0; r.length < lista.length; i++) {
    for (const c of colas) if (c[i]) r.push(c[i]);
  }
  return r;
}

export async function GET(req: Request) {
  await cargarComerciosAdmin();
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
    buscarConFavoritasPrimero({ tipo: t, color: c, rasgos: [] }, MAXIMO, favoritas)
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
  // Todas las que hay (pedido de Juliana): primero las del color que
  // propuso Lola y después las demás de ese tipo de prenda. Si con el
  // nombre exacto no hay ninguna, se va soltando: "vestido midi de lino"
  // → "vestido midi" → "vestido".
  const palabras = tipo.split(/\s+/).filter((p) => !["de", "en", "con", "y"].includes(p.toLowerCase()));
  const tipos = Array.from(new Set([tipo, palabras.slice(0, 2).join(" "), palabras[0]].filter(Boolean)));
  let productos: Awaited<ReturnType<typeof buscar>> = [];
  for (const t of tipos) {
    const [delColor, todas] = await Promise.all([color ? buscar(t, color) : Promise.resolve([]), buscar(t, null)]);
    const vistas = new Set<string>();
    const unicas = [...delColor, ...todas].filter((x) => !vistas.has(x.url) && !!vistas.add(x.url));
    // Que la foto sea del color que propuso Lola (si no, parece que Lola
    // se equivocó): primero las que lo dicen en el nombre, después las que
    // no dicen color, y las que dicen OTRO color no salen (salvo que no
    // haya casi nada más). Dentro de cada grupo, una tienda a la vez (si
    // no, la tienda con más prendas llena todo el principio).
    if (color) {
      const si = unicas.filter((x) => coincideColor(x.titulo, color) === "si");
      const sinColor = unicas.filter((x) => coincideColor(x.titulo, color) === "no_dice");
      const otro = unicas.filter((x) => coincideColor(x.titulo, color) === "no");
      productos = [
        ...alternarTiendas(si),
        ...alternarTiendas(sinColor),
        ...(si.length + sinColor.length < 3 ? alternarTiendas(otro) : []),
      ];
    } else {
      productos = alternarTiendas(unicas);
    }
    if (productos.length > 0) break;
  }
  return NextResponse.json({ productos: productos.slice(0, MAXIMO) });
}
