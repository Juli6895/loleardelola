import { tallasQueAplican, vaEnSeccion, type SeccionPromos } from "./calzado";
import {
  enColombia,
  POR_PAGINA_STOREFRONT,
  PRECIOS_DE_COLOMBIA,
  tiendasParaPromos,
  tipoNormalizado,
  urlCatalogoStorefront,
  type ProductoStorefront,
  type ProductoWoo,
} from "./catalogo-tiendas";
import {
  filaShopify,
  filaStorefront,
  filaVtex,
  filaWoo,
  pagina,
  tramoVtex,
  type Fila,
  type ProductoShopify,
  type ProductoVtex,
  type Tienda,
} from "./promos-diarias";
import type { Promo } from "./promos-guardadas";
import { cumpleEstilos, estilosDe, type Estilo } from "./estilo-prenda";
import { cumplePrecio, type RangoPrecio } from "./precio-filtro";
import { cumplePrenda, esSubCalzado } from "./grupos-prenda";
import { esCalzado } from "./calzado";
import { cumpleBusqueda } from "./buscar-texto";
import { descuentoGuardado } from "./descuentos-pagina";

// =====================================================================
// "Ver todo" en Promociones: todas las prendas de una marca
// =====================================================================
// No solo las rebajadas: lo que hay en la tienda, de lo más nuevo a lo
// más viejo, solo con talla disponible. Así la usuaria le da corazón a
// lo que le gusta y, si después baja de precio, le llega la
// notificación (app/api/revisar-precios).
//
// Se lee en vivo, de a una página de la tienda, cuando la usuaria llega
// a esa marca: guardar el catálogo entero de todas las tiendas cada día
// sería mucho más pesado que las promos. La respuesta queda 10 minutos
// en la caché de Vercel (ver app/api/promos/todo).
// =====================================================================

const POR_PAGINA = 50;
// Con un filtro de prenda o talla, una página puede traer pocas: se
// siguen leyendo hasta juntar estas, sin pasar de PAGINAS_MAX.
const MINIMO = 12;
const PAGINAS_MAX = 4;
// Solo zapatos: en las tiendas de ropa los zapatos quedan detrás de
// cientos de prendas, y en 4 páginas no salía ninguno (Chevignon,
// Americanino, H&M; diciembre de 2026). En VTEX se le pide a la tienda
// que busque cada palabra de zapato; en las demás se leen más páginas.
const PALABRAS_ZAPATO = ["zapatos", "tenis", "sandalias", "botas", "calzado", "mocasines", "baletas", "tacones", "zuecos"];
const PAGINAS_MAX_ZAPATOS = 10;
// VTEX no deja pedir más allá de este punto de la lista.
const VTEX_MAXIMO = 2500;

// `fallo`: la tienda no respondió. Esa respuesta no se guarda en caché.
export type PaginaMarca = { prendas: Promo[]; siguiente: number | null; fallo?: boolean };

async function paginaShopify(t: Tienda, n: number): Promise<ProductoShopify[] | null> {
  const sacar = (d: unknown) => (d as { products?: ProductoShopify[] }).products ?? [];
  // /products.json ya viene de lo más reciente a lo más viejo. (El de
  // /collections/all viene por orden alfabético y no hace caso a sort_by.)
  return pagina(enColombia(`https://${t.host}/products.json?limit=${POR_PAGINA}&page=${n}`), sacar);
}

async function paginaWoo(t: Tienda, n: number): Promise<ProductoWoo[] | null> {
  return pagina(
    `https://${t.host}/wp-json/wc/store/v1/products?orderby=date&order=desc&per_page=${POR_PAGINA}&page=${n}&${PRECIOS_DE_COLOMBIA}`,
    (d) => (Array.isArray(d) ? (d as ProductoWoo[]) : [])
  );
}

async function paginaStorefront(t: Tienda, n: number): Promise<ProductoStorefront[] | null> {
  return pagina(urlCatalogoStorefront(t.host, n), (d) => ((d as { products?: ProductoStorefront[] }).products ?? []));
}

async function paginaVtex(t: Tienda, n: number): Promise<ProductoVtex[] | null> {
  const desde = (n - 1) * POR_PAGINA;
  if (desde >= VTEX_MAXIMO) return [];
  const tramo = await tramoVtex(t, desde, "OrderByReleaseDateDESC");
  return tramo ? tramo.productos : null;
}

/**
 * Solo zapatos en VTEX: la página n de cada palabra de zapato, juntas.
 * `completa`: alguna palabra trajo la página llena (hay más).
 */
async function paginaVtexZapatos(t: Tienda, n: number): Promise<{ productos: ProductoVtex[]; completa: boolean } | null> {
  const desde = (n - 1) * POR_PAGINA;
  if (desde >= VTEX_MAXIMO) return { productos: [], completa: false };
  const tramos = await Promise.all(PALABRAS_ZAPATO.map((p) => tramoVtex(t, desde, "OrderByReleaseDateDESC", p)));
  if (tramos.every((x) => x === null)) return null;
  return {
    productos: tramos.flatMap((x) => x?.productos ?? []),
    completa: tramos.some((x) => (x?.productos.length ?? 0) >= POR_PAGINA),
  };
}

/**
 * La fila como tarjeta, si pasa los filtros. Con talla, el precio y el
 * enlace son los de la talla escogida más económica, igual que en las
 * promos (lib/promos-guardadas.ts).
 */
function aPromo(
  f: Fila,
  tipos: Set<string>,
  tallas: Set<string>,
  estilos: Estilo[] = [],
  seccion: SeccionPromos = "ropa",
  precios: RangoPrecio[] = [],
  palabras: string[] = []
): Promo | null {
  if (!vaEnSeccion(f.tipo, seccion)) return null;
  if (!cumpleBusqueda(palabras, f.titulo, f.tienda)) return null;
  if (tipos.size > 0 && !cumplePrenda(f.tipo, f.titulo, tipos)) return null;
  if (estilos.length > 0 && !cumpleEstilos(estilosDe(f.titulo, f.tipo), estilos)) return null;
  let precio = f.precio_cop;
  let antes = f.precio_antes_cop;
  let url = f.url;
  // A los zapatos, las tallas de zapato; a la ropa, las de ropa (lib/calzado.ts).
  const aplican = new Set(tallasQueAplican(f.tipo, tallas));
  if (aplican.size > 0) {
    const sirven = (f.tallas ?? []).filter((t) => aplican.has(t.t));
    if (sirven.length === 0) return null;
    const t = sirven.reduce((x, y) => (y.p < x.p ? y : x));
    precio = t.p;
    antes = t.a;
    url = f.url.split("?")[0] + t.q;
  }
  if (!cumplePrecio(precio, precios)) return null;
  return {
    url,
    dominio: f.dominio,
    tienda: f.tienda,
    titulo: f.titulo,
    imagen: f.imagen,
    tipo: f.tipo,
    precioCop: precio,
    precioAntesCop: antes,
  };
}

/** Las prendas de la marca desde la página `desde` de su tienda. */
export async function prendasDeLaMarca(
  dominio: string,
  desde: number,
  tipos: string[],
  tallas: string[],
  estilos: Estilo[] = [],
  seccion: SeccionPromos = "ropa",
  precios: RangoPrecio[] = [],
  palabras: string[] = []
): Promise<PaginaMarca> {
  const t = tiendasParaPromos().find((x) => x.dominio === dominio);
  if (!t) return { prendas: [], siguiente: null };
  const buscados = new Set(tipos.map((x) => (esSubCalzado(x) ? x : tipoNormalizado(x))));
  const conTalla = new Set(tallas);
  const salida = new Map<string, Promo>();

  // ¿Pidió solo zapatos (Zapatos, o tenis, botas...)?
  const soloZapatos = buscados.size > 0 && Array.from(buscados).every((x) => esSubCalzado(x) || esCalzado(x));
  if (soloZapatos && t.plataforma === "vtex") {
    let m = desde;
    for (let leidas = 0; leidas < 3 && salida.size < MINIMO; leidas++, m++) {
      const r = await paginaVtexZapatos(t, m);
      if (!r) return { prendas: Array.from(salida.values()), siguiente: null, fallo: true };
      for (const p of r.productos) {
        const f = filaVtex(t, p, null);
        const promo = f && aPromo(f, buscados, conTalla, estilos, seccion, precios, palabras);
        if (promo && !salida.has(promo.url.split("?")[0])) salida.set(promo.url.split("?")[0], promo);
      }
      if (!r.completa) return { prendas: Array.from(salida.values()), siguiente: null };
    }
    return { prendas: Array.from(salida.values()), siguiente: m };
  }
  const maximo = soloZapatos ? PAGINAS_MAX_ZAPATOS : PAGINAS_MAX;

  let n = desde;
  for (let leidas = 0; leidas < maximo && salida.size < MINIMO; leidas++, n++) {
    const productos =
      t.plataforma === "shopify"
        ? await paginaShopify(t, n)
        : t.plataforma === "woo"
          ? await paginaWoo(t, n)
          : t.plataforma === "storefront"
            ? await paginaStorefront(t, n)
            : await paginaVtex(t, n);
    // La tienda no respondió: se muestra lo que alcanzó a llegar.
    if (!productos) return { prendas: Array.from(salida.values()), siguiente: null, fallo: true };
    for (const p of productos) {
      const f =
        t.plataforma === "shopify"
          ? filaShopify(
              t,
              p as ProductoShopify,
              null,
              t.descuentosEnPagina ? descuentoGuardado(t.dominio, (p as ProductoShopify).handle ?? "") : 0
            )
          : t.plataforma === "woo"
            ? filaWoo(t, p as ProductoWoo, null)
            : t.plataforma === "storefront"
              ? filaStorefront(t, p as ProductoStorefront, null)
              : filaVtex(t, p as ProductoVtex, null);
      const promo = f && aPromo(f, buscados, conTalla, estilos, seccion, precios, palabras);
      // VTEX repite prendas entre páginas.
      if (promo && !salida.has(promo.url.split("?")[0])) salida.set(promo.url.split("?")[0], promo);
    }
    // Una página incompleta es la última.
    // (storefront entrega de a 24, no de a 50.)
    if (productos.length < (t.plataforma === "storefront" ? POR_PAGINA_STOREFRONT : POR_PAGINA)) {
      return { prendas: Array.from(salida.values()), siguiente: null };
    }
  }
  return { prendas: Array.from(salida.values()), siguiente: n };
}
