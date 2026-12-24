import { NextResponse } from "next/server";
import { deLosTipos, facetas, filtrar, porMarca, todasLasPromos, type Promo } from "@/lib/promos-guardadas";
import { estilosValidos } from "@/lib/estilo-prenda";
import { cumplePrecio, rangosValidos } from "@/lib/precio-filtro";
import { seccionDe, tallaDeSeccion, vaEnSeccion } from "@/lib/calzado";
import { cumpleBusqueda, palabrasDeBusqueda } from "@/lib/buscar-texto";
import { cargarComerciosAdmin } from "@/lib/comercios-admin";

// GET /api/promos
//   ?tipos=vestido|blusa  → { relacionadas, marcas }: las de esas prendas
//                           y todas, agrupadas por marca (4 de cada una).
//   ?marca=dominio&desde=0[&tipos=...] → { promos, total }: todas las de
//                           esa marca, de a POR_PAGINA ("Ver más promos
//                           de esta marca").
//   ?muestra=1            → { promos }: unas pocas, para la vista borrosa
//                           cuando se acabó la prueba.
//   &marcas=a.com,b.co    → solo esas marcas ("Mis marcas" del menú).
//   &prendas=vestido,jean → filtro de tipo de prenda de la página.
//   &estilos=noche,fiesta → clima, momento y ocasión (lib/estilo-prenda.ts).
//   &seccion=zapatos      → el calzado (sección Zapatos); sin esto, la
//                           ropa (lib/calzado.ts).
//   ?soloMarcas=1         → { marcas }: las marcas que tienen promos de
//                           esa sección (con &seccion=zapatos, las que
//                           venden zapatos).
//   &q=blusa lino         → el buscador: el nombre de la prenda o la
//                           tienda tiene esas palabras (lib/buscar-texto.ts).
//   &tallas=S,M           → solo las que tienen esa talla disponible y
//                           rebajada, con el precio de esa talla.
// La respuesta principal trae además { facetas }: cuántas hay de cada
// tipo y de cada talla, para los botones del filtro.
//
// Salen de la revisión diaria (lib/promos-diarias.ts): más de 10% de
// descuento y con una talla disponible. Quién puede verlas lo decide
// /api/promos/acceso. La respuesta es la misma para todas, así que se
// guarda en la caché de Vercel 10 minutos (con la media hora de la
// memoria, lib/promos-guardadas.ts, lo nuevo sale en unos 40 minutos).
export const maxDuration = 60;

// De cada marca se mandan las 12 más rebajadas, y la página escoge al azar
// cuáles mostrar en cada visita (ver lib/rotar.ts): así no se ven siempre
// las mismas de primeras.
const VISTA_PREVIA = 12;
const POR_PAGINA = 40;
const CACHE = "public, s-maxage=600, stale-while-revalidate=60";

export async function GET(req: Request) {
  await cargarComerciosAdmin();
  const params = new URL(req.url).searchParams;
  const tipos = (params.get("tipos") ?? "")
    .split("|")
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 8);
  const marca = params.get("marca");
  const lista = (nombre: string) =>
    (params.get(nombre) ?? "")
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean)
      .slice(0, 30);
  const prendas = lista("prendas");
  // Solo las tallas de la sección (en Zapatos, 35 a 42; ver lib/calzado.ts).
  const tallas = lista("tallas").filter((t) => tallaDeSeccion(t, seccionDe(params.get("seccion"))));
  const estilos = estilosValidos(lista("estilos"));
  // &precios=hasta-100,mas-300 → rangos de lib/precio-filtro.ts.
  const precios = rangosValidos(lista("precios"));
  const palabras = palabrasDeBusqueda(params.get("q"));
  const marcas = new Set(
    (params.get("marcas") ?? "")
      .split(",")
      .map((d) => d.trim().toLowerCase())
      .filter(Boolean)
  );

  try {
    const seccion = seccionDe(params.get("seccion"));
    const guardadas = (await todasLasPromos()).filter((p) => vaEnSeccion(p.tipo, seccion));
    // La marquita de zapato de la lista de marcas (components/MarcaZapato).
    if (params.get("soloMarcas") === "1") {
      return NextResponse.json({ marcas: Array.from(new Set(guardadas.map((p) => p.dominio))) }, { headers: { "Cache-Control": CACHE } });
    }
    const deMisMarcas = (marcas.size > 0 ? guardadas.filter((p) => marcas.has(p.dominio)) : guardadas).filter((p) =>
      cumpleBusqueda(palabras, p.titulo, p.tienda)
    );
    // El precio se mira después de la talla: con talla, el precio es el de esa talla.
    const todas = filtrar(deMisMarcas, prendas, tallas, estilos).filter((p) => cumplePrecio(p.precioCop, precios));
    // Las tallas no viajan al navegador: ya se usaron para el precio.
    const sinTallas = (p: Promo) => {
      const { tallas: _t, ...resto } = p;
      return resto;
    };
    const json = (cuerpo: unknown) => NextResponse.json(cuerpo, { headers: { "Cache-Control": CACHE } });

    if (params.get("muestra") === "1") return json({ promos: guardadas.slice(0, 8).map(sinTallas) });

    if (marca) {
      const deLaMarca = deLosTipos(todas, tipos).filter((p) => p.dominio === marca);
      const desde = Math.max(0, Number(params.get("desde")) || 0);
      return json({ promos: deLaMarca.slice(desde, desde + POR_PAGINA).map(sinTallas), total: deLaMarca.length });
    }

    const grupos = (lista: Promo[]) =>
      porMarca(lista, VISTA_PREVIA).map((g) => ({ ...g, promos: g.promos.map(sinTallas) }));
    return json({
      relacionadas: tipos.length > 0 ? grupos(deLosTipos(todas, tipos)) : [],
      marcas: grupos(todas),
      facetas: facetas(deMisMarcas.filter((p) => cumplePrecio(p.precioCop, precios)), prendas, tallas, estilos),
    });
  } catch (e) {
    console.error("[api/promos] falló:", e);
    return NextResponse.json({ relacionadas: [], marcas: [], promos: [], total: 0 });
  }
}
