import type { VarianteShopify } from "./catalogo-tiendas";

// =====================================================================
// Descuentos que la tienda solo aplica en su página (Shopify)
// =====================================================================
// Esprit no baja el precio de la prenda: deja el de siempre y usa
// "descuentos automáticos" de Shopify. En su catálogo (products.json,
// .js y el buscador) todo sale a precio normal, y por eso aquí tenía 0
// promociones con toda la tienda hasta en 60% (diciembre de 2026).
//
// El porcentaje sí está en su página: cada tarjeta de prenda trae una
// marca data-pf-p="40". Si trae varias vale la mayor, que es lo que hace
// la propia página (product-flags-pricing.js); comprobado además contra
// el precio que cobra su carrito.
//
// La revisión de promos lee esas marcas (leerDescuentosDePagina) y guarda
// la prenda con su precio de verdad. Lo demás que muestra precios ("Ver
// todo", la búsqueda por foto) usa los porcentajes ya guardados, que
// lib/comercios-admin.ts deja en memoria con fijarDescuentosDePagina.
// =====================================================================

const ENCABEZADOS = { "user-agent": "LoleardLola/1.0 (+https://www.loleardlola.com)", accept: "text/html" };
const PAGINAS_A_LA_VEZ = 4;
const PAGINAS_MAX = 160;
// Cada revisión empieza este tanto de páginas más adelante (ver `ronda`).
const PAGINAS_POR_RONDA = 24;

const esperar = (ms: number) => new Promise((listo) => setTimeout(listo, ms));

async function pedirHtml(url: string, intento = 1): Promise<string> {
  try {
    const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(15_000), headers: ENCABEZADOS });
    if (!res.ok) {
      const espera = res.status === 429 ? Math.min(Number(res.headers.get("retry-after")) || 3, 8) * 1000 : 0;
      throw Object.assign(new Error(`http ${res.status}`), { espera });
    }
    return await res.text();
  } catch (e) {
    if (intento >= 3) throw e;
    await esperar((e as { espera?: number }).espera || 700 * intento);
    return pedirHtml(url, intento + 1);
  }
}

/** El mayor porcentaje marcado en un pedazo de la página (0: ninguno). */
function mayorDescuento(html: string): number {
  let mayor = 0;
  for (const m of Array.from(html.matchAll(/data-pf-p="(\d+(?:\.\d+)?)"/g))) {
    const n = Number(m[1]);
    if (n > mayor && n < 100) mayor = n;
  }
  return mayor;
}

/** Cada tarjeta de prenda de la página, con su porcentaje. */
export function descuentosDeTarjetas(html: string): Array<{ handle: string; porcentaje: number }> {
  return html
    .split(/(?=<product-card\b)/)
    .slice(1)
    .flatMap((tarjeta) => {
      const handle = tarjeta.match(/\/products\/([^"?#\s/&]+)/)?.[1];
      if (!handle) return [];
      // Sin data-pf-coverage="true" la página no aplica el descuento.
      const aplica = /^<product-card\b[^>]*data-pf-coverage="true"/.test(tarjeta);
      return [{ handle, porcentaje: aplica ? mayorDescuento(tarjeta) : 0 }];
    });
}

// error: por qué quedó a medias, para el tablero.
export type DescuentosDePagina = { porHandle: Map<string, number>; completa: boolean; error?: string };

/**
 * Los porcentajes de toda una colección. Se pide solo la sección de las
 * prendas (?section_id=), que pesa 40 veces menos que la página entera.
 * Su nombre cambia cuando la tienda publica un diseño nuevo, así que se
 * averigua cada vez en la primera página.
 *
 * `ronda` (0, 1, 2...) dice por dónde empezar: si el tiempo no alcanza
 * para todas las páginas, la siguiente revisión lee las que faltaron.
 */
export async function leerDescuentosDePagina(
  host: string,
  coleccion: string,
  hasta: number,
  ronda = 0
): Promise<DescuentosDePagina> {
  const base = `https://${host}/collections/${coleccion}`;
  const porHandle = new Map<string, number>();
  const anotar = (html: string): number => {
    const tarjetas = descuentosDeTarjetas(html);
    for (const t of tarjetas) if (t.porcentaje > 0) porHandle.set(t.handle, t.porcentaje);
    return tarjetas.length;
  };

  const primera = await pedirHtml(base);
  // Si la página cambió y ya no se reconoce, es una falla, no "sin rebajas".
  const corte = primera.indexOf("data-pf-root");
  const seccion = Array.from(primera.slice(0, Math.max(corte, 0)).matchAll(/id="shopify-section-([^"]+)"/g)).pop()?.[1];
  if (!seccion || anotar(primera) === 0) throw new Error("no se reconocieron los descuentos de su página");

  let error: string | undefined;
  let fallidas = 0;
  /** Lee desde..fin. true: llegó al final de la colección (o a `fin`). */
  const leerTramo = async (desde: number, fin: number): Promise<boolean> => {
    for (let n = desde; n <= fin; n += PAGINAS_A_LA_VEZ) {
      if (Date.now() > hasta) {
        error ??= `se acabó el tiempo en la página ${n}`;
        return false;
      }
      const cuantas = await Promise.all(
        Array.from({ length: Math.min(PAGINAS_A_LA_VEZ, fin - n + 1) }, async (_, i) => {
          try {
            return anotar(await pedirHtml(`${base}?section_id=${encodeURIComponent(seccion)}&page=${n + i}`));
          } catch (e) {
            error = `descuentos, página ${n + i}: ${(e as Error).message}`;
            return null;
          }
        })
      );
      if (cuantas.some((c) => c === 0)) return true;
      if (cuantas.every((c) => c === null) && ++fallidas >= 3) return false;
    }
    return true;
  };

  const inicio = 2 + ronda * PAGINAS_POR_RONDA;
  const alFinal = await leerTramo(inicio, PAGINAS_MAX);
  const alInicio = inicio > 2 ? await leerTramo(2, inicio - 1) : true;
  return { porHandle, completa: alFinal && alInicio && !error, error };
}

/** El porcentaje de una sola prenda, leído en su ficha. */
export async function descuentoDeFicha(url: string): Promise<number> {
  const html = await pedirHtml(url);
  const inicio = html.indexOf("data-pf-root");
  if (inicio < 0) throw new Error("no se reconoció la ficha");
  // Hasta la primera tarjeta: de ahí en adelante son otras prendas.
  const fin = html.indexOf("<product-card", inicio);
  const ficha = html.slice(inicio, fin < 0 ? undefined : fin);
  return /^[^>]*data-pf-coverage="true"/.test(ficha) ? mayorDescuento(ficha) : 0;
}

/** Las tallas con el descuento puesto; el precio normal queda como "antes". */
export function conDescuento<T extends VarianteShopify>(variantes: T[], porcentaje: number): T[] {
  if (!(porcentaje > 0)) return variantes;
  return variantes.map((v) => {
    const precio = Number(v.price);
    if (!(precio > 0)) return v;
    return {
      ...v,
      price: Math.round(precio * (1 - porcentaje / 100)),
      compare_at_price: Math.max(precio, Number(v.compare_at_price) || 0),
    };
  });
}

// ------------------------------------------------ los ya guardados
let guardados = new Map<string, number>();
const clave = (dominio: string, handle: string) => `${dominio}|${handle}`;

/** Deja en memoria los porcentajes que encontró la última revisión. */
export function fijarDescuentosDePagina(filas: Array<{ dominio: string; url: string; precio: number; antes: number }>) {
  const nuevos = new Map<string, number>();
  for (const f of filas) {
    const handle = f.url.match(/\/products\/([^?#/]+)/)?.[1];
    if (handle && f.antes > f.precio) nuevos.set(clave(f.dominio, handle), (1 - f.precio / f.antes) * 100);
  }
  guardados = nuevos;
}

/** El porcentaje guardado de esa prenda (0: ninguno). */
export function descuentoGuardado(dominio: string, handle: string): number {
  return guardados.get(clave(dominio, handle)) ?? 0;
}
