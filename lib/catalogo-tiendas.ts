import { esCalzado } from "./calzado";
import { detallesEn, patronesDe } from "./detalles-distintivos";
import { consultaDeForma, formaPedida, puntosDeForma } from "./forma-prendas";
import { conDescuento, descuentoGuardado } from "./descuentos-pagina";

// =====================================================================
// Búsqueda dentro del catálogo propio de las tiendas
// =====================================================================
// Hasta ahora los resultados eran enlaces a Google: la usuaria veía el
// nombre de la prenda y tenía que salir de la página para ver una foto.
// Varias de las tiendas de la lista tienen un buscador abierto que su
// propia plataforma sirve —Shopify en `tienda.com/search/suggest.json`,
// VTEX en `/api/catalog_system/...`— con título, precio, foto y enlace.
// Es el mismo buscador que usa la caja de búsqueda de su página.
//
// Eso nos deja mostrar productos REALES con imagen, sin raspar nada ni
// pagar una API de terceros.
//
// Lo que NO cubre: Zara, H&M, Mango, Koaj, Arturo Calle, Bimba y Lola,
// American Eagle y Rapsodia no publican nada equivalente. Para esas
// seguimos mandando a Google. Por eso esto se muestra debajo, como
// complemento, y no reemplaza la búsqueda.
// =====================================================================

export type ProductoTienda = {
  titulo: string;
  precioCop: number | null;
  // El precio "antes" que muestra la tienda, cuando está en promoción.
  // Ojo: hay tiendas que lo ponen en casi todo su catálogo, así que no
  // basta para decir que algo bajó (eso lo deciden los avisos de rebaja,
  // contra el precio que la usuaria vio).
  precioAntesCop?: number | null;
  imagen: string | null;
  url: string;
  tienda: string;
  dominio: string;
};

// Lo que se busca, ya desglosado. Llega así y no como una frase suelta
// porque el color pesa mucho más que los demás rasgos al decidir si dos
// prendas se parecen — una usuaria que buscó un vestido rojo no quiere
// ver uno verde de primero por más que los dos sean midi y florales.
export type ConsultaPrenda = {
  // Exigir también las texturas que definen la prenda (lentejuelas,
  // encaje, cuero...), no solo el estampado. Lo pide la búsqueda por
  // foto, donde la prenda es una de verdad y tiene que parecerse; el
  // manual y las combinaciones las sugieren como idea, no como exigencia.
  estricto?: boolean;
  // Tipo de prenda. Obligatorio: sin esto no hay parecido que valga.
  tipo: string;
  color: string | null;
  // Largo, corte, escote, manga, tela, estampado... en frases sueltas.
  rasgos: string[];
};

// Para la sección Zapatos (lib/calzado.ts). calzado: vende zapatos, sale
// en "Ver todo" de Zapatos. soloCalzado: no vende ropa, no sale en "Ver
// todo" de Promociones. tipoPorDefecto: el tipo de lo que no dice qué es
// en el nombre (Essara solo hace sandalias: "Roma Beige").
type ExtrasTienda = { calzado?: boolean; soloCalzado?: boolean; tipoPorDefecto?: string };

type TiendaShopify = {
  plataforma: "shopify";
  dominio: string;
  nombre: string;
  host?: string;
  // Solo estos tipos de prenda (sin tildes, de TIPOS_BUSCABLES). Sin esto,
  // todos los que la app muestra.
  soloTipos?: string[];
  // La tienda no baja el precio en su catálogo: el descuento solo está en
  // su página. Es la colección donde se leen (lib/descuentos-pagina.ts).
  descuentosEnPagina?: string;
} & ExtrasTienda;
type TiendaVtex = {
  plataforma: "vtex";
  dominio: string;
  nombre: string;
  host?: string;
  soloTipos?: string[];
  // El número de su categoría "Mujer". Para tiendas lentas que también
  // venden hombre: sin leer eso, alcanza el tiempo de la revisión.
  categoriaMujer?: number;
} & ExtrasTienda;
// WooCommerce (WordPress): su API pública de la tienda,
// /wp-json/wc/store/v1/products. No tiene buscador por similitud como
// Shopify y VTEX: sale en promociones, "Ver todo" y los avisos, pero no
// en la búsqueda por foto.
type TiendaWoo = {
  plataforma: "woo";
  dominio: string;
  nombre: string;
  host?: string;
  soloTipos?: string[];
} & ExtrasTienda;
// Tienda propia hecha a la medida (Next.js), con su catálogo público en
// /api/storefront/catalog?page=N: 24 prendas por página, precios en pesos.
// Pepita Pérez se pasó de WooCommerce a esto en noviembre de 2026. Como
// WooCommerce: promociones, "Ver todo" y avisos, no búsqueda por foto.
type TiendaStorefront = {
  plataforma: "storefront";
  dominio: string;
  nombre: string;
  host?: string;
  soloTipos?: string[];
} & ExtrasTienda;
type Tienda = TiendaShopify | TiendaVtex | TiendaWoo | TiendaStorefront;
export type Plataforma = Tienda["plataforma"];

/** Una prenda de WooCommerce, como la entrega su API de la tienda. */
export type ProductoWoo = {
  name?: string;
  permalink?: string;
  is_in_stock?: boolean;
  prices?: { price?: string; regular_price?: string; currency_minor_unit?: number; currency_code?: string };
  images?: Array<{ src?: string }>;
  categories?: Array<{ name?: string }>;
  tags?: Array<{ name?: string }>;
  attributes?: Array<{ name?: string; terms?: Array<{ name?: string }> }>;
  description?: string;
};

/** Una prenda de /api/storefront/catalog (ver TiendaStorefront). */
export type ProductoStorefront = {
  slug?: string;
  name?: string;
  description?: string;
  image?: { url?: string } | null;
  primaryMedia?: { url?: string; kind?: string } | null;
  priceMinor?: number;
  compareAtMinor?: number | null;
  currency?: string;
  sizes?: string[];
};

export const POR_PAGINA_STOREFRONT = 24;

/** La dirección del catálogo de una tienda storefront. */
export function urlCatalogoStorefront(host: string, pagina: number): string {
  return `https://${host}/api/storefront/catalog?page=${pagina}`;
}

/**
 * Lo que hay que mandarle a una tienda storefront para que responda en
 * pesos. Pepita Pérez decide la moneda por el país de entrega: a nuestro
 * servidor, que está en Estados Unidos, le daba dólares, y se descartaban
 * 99 de sus 101 prendas (Black Friday, noviembre de 2026). Con la cookie
 * de entrega en Colombia responde en COP, como a una clienta de acá.
 */
export function encabezadosParaColombia(url: string): Record<string, string> {
  return /\/api\/storefront\/catalog/.test(url) ? { cookie: "pepita_pais_entrega_v1=CO" } : {};
}

/** La ficha de la prenda en la tienda. */
export function urlProductoStorefront(host: string, slug: string): string {
  return `https://${host}/producto/${slug}`;
}

/** La foto, con la dirección completa (la API la da relativa). */
export function imagenStorefront(host: string, p: ProductoStorefront): string | null {
  const u = p.image?.url ?? (p.primaryMedia?.kind === "image" ? p.primaryMedia?.url : null) ?? null;
  if (!u) return null;
  return u.startsWith("http") ? u : `https://${host}${u.startsWith("/") ? "" : "/"}${u}`;
}

/** Precio y "antes" en pesos. Otra moneda: precio 0 (se descarta). */
export function precioStorefront(p: ProductoStorefront): { precio: number; antes: number | null } {
  if (p.currency && p.currency !== "COP") return { precio: 0, antes: null };
  const precio = Math.round(Number(p.priceMinor) || 0);
  const antes = Math.round(Number(p.compareAtMinor) || 0);
  return { precio, antes: antes > precio ? antes : null };
}

/**
 * El slug sin el código del final ("vestido-nardo-1c452f82" →
 * "vestido-nardo"): así se encuentran también las prendas guardadas con
 * el enlace de la tienda vieja (WooCommerce), que no lo tenía.
 */
export function slugBase(slug: string): string {
  return slug.replace(/\/$/, "").replace(/-[0-9a-f]{8}$/i, "");
}

/**
 * Para pedirle a una tienda WooCommerce los precios de Colombia. Pepita
 * Pérez (y cualquier tienda con "Price Based on Country") pone el precio
 * según el país de quien pregunta, y nuestro servidor está en Estados
 * Unidos: sin esto llegaban dólares (un top de $30.000 salía a 16).
 */
export const PRECIOS_DE_COLOMBIA = "wcpbc-manual-country=CO";

/**
 * Lo mismo para Shopify: con "Shopify Markets" las tiendas cobran otro
 * precio según el país de quien pregunta, y nuestro servidor está en
 * Estados Unidos. Molgoa, por ejemplo, daba sus prendas un 40% más caras
 * que en su página en Colombia (noviembre de 2026). Con ?country=CO
 * responden el precio de Colombia en producto (.js), catálogo
 * (products.json) y buscador (search/suggest.json).
 */
export function enColombia(url: string): string {
  return url + (url.includes("?") ? "&" : "?") + "country=CO";
}

/**
 * Precio y "antes" en pesos (la API los da en la unidad mínima). Si la
 * tienda igual responde en otra moneda, el precio sale en 0 y la prenda
 * se descarta: mejor no mostrarla que mostrarla con un precio falso.
 */
export function precioWoo(p: ProductoWoo): { precio: number; antes: number | null } {
  const moneda = p.prices?.currency_code;
  if (moneda && moneda !== "COP") return { precio: 0, antes: null };
  const div = 10 ** (p.prices?.currency_minor_unit ?? 0);
  const precio = Math.round(Number(p.prices?.price) / div);
  const regular = Math.round(Number(p.prices?.regular_price) / div);
  return { precio, antes: regular > precio ? regular : null };
}

/** WordPress manda los nombres con entidades (&#8211;, &amp;). */
export function sinEntidades(t: string): string {
  return t
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .trim();
}

const SOLO_ROPA_BASICA = ["pantalon", "camisa", "blusa", "camiseta", "vestido", "falda"];

// Verificadas una por una: responden con catálogo de verdad.
const TIENDAS_BASE: Tienda[] = [
  { plataforma: "shopify", dominio: "especia.com.co", nombre: "Especia" },
  { plataforma: "shopify", dominio: "julianasanchez.co", nombre: "Juliana Sánchez" },
  { plataforma: "shopify", dominio: "inmaculadavj.com", nombre: "Inmaculada VJ" },
  { plataforma: "shopify", dominio: "gracies.com.co", nombre: "Gracies" },
  { plataforma: "shopify", dominio: "bybla.com.co", nombre: "Bybla" },
  { plataforma: "shopify", dominio: "navissi.com", nombre: "Navissi" },
  { plataforma: "shopify", dominio: "jeansandblouses.com", nombre: "Jeans and Blouses" },
  { plataforma: "shopify", dominio: "esprit.com.co", nombre: "Esprit", descuentosEnPagina: "all" },
  { plataforma: "shopify", dominio: "ticketstores.co", nombre: "Ticket Stores" },
  // Octubre de 2026: probadas una por una las demás de la lista de Google.
  // Complicity sí publica su catálogo; Koaj, Zara, H&M y Mango bloquean el
  // acceso automático, y Bimba y Lola, Rapsodia y Pepita Pérez no tienen
  // un buscador abierto.
  { plataforma: "shopify", dominio: "tiendacomplicity.com", nombre: "Complicity" },
  // co.malvaonline.com y no malvaonline.com: la tienda tiene selector de
  // país (Colombia/México/Perú) y cada uno sirve un catálogo DISTINTO.
  // Sin el "co." se sugerían prendas de otro país. Se quitó en septiembre
  // por precios altos y Juliana la volvió a pedir en octubre de 2026.
  { plataforma: "shopify", dominio: "co.malvaonline.com", nombre: "Malva", calzado: true },
  // VTEX no entrega el catálogo entero: se le pregunta por término. Por
  // eso va por otro camino, sin caché de catálogo.
  { plataforma: "vtex", dominio: "colorblue.com", nombre: "Color Blue" },
  // Responden solo con "www" adelante. Mezclan hombre y mujer: el filtro
  // de ES_DE_HOMBRE_O_NINO deja solo lo de mujer.
  { plataforma: "vtex", dominio: "arturocalle.com", host: "www.arturocalle.com", nombre: "Arturo Calle" },
  { plataforma: "vtex", dominio: "ae.com.co", host: "www.ae.com.co", nombre: "American Eagle" },

  // Octubre de 2026: marcas hechas en Colombia, la mayoría de Medellín.
  // Probadas una por una: catálogo abierto y precios en pesos. Quedaron
  // por fuera las que solo venden en dólares (Johanna Ortiz, Silvia
  // Tcherassi, Andrea Landa...) y Quest, que es casi toda de hombre y no
  // lo escribe en sus títulos. Polite, Pepa Pombo, A Modo Mío y Alado
  // también se quitaron, a pedido de Juliana: son de lujo (hasta 4
  // millones por prenda).
  // Las de vestidos de baño (Agua Bendita, Onda de Mar, Maaji) entran
  // porque también venden ropa; sus vestidos de baño los saca
  // ES_DE_BANO_O_INTERIOR.
  { plataforma: "shopify", dominio: "leonisa.co", nombre: "Leonisa", soloTipos: SOLO_ROPA_BASICA },
  { plataforma: "shopify", dominio: "gef.co", nombre: "GEF" },
  // Noviembre de 2026: de Agua Bendita, Leonisa y Maaji solo estas
  // prendas, a pedido de Juliana. Hush Puppies, Clemont y Mussi se
  // quitaron de la lista.
  { plataforma: "shopify", dominio: "aguabendita.com.co", nombre: "Agua Bendita", soloTipos: SOLO_ROPA_BASICA },
  { plataforma: "shopify", dominio: "maaji.com.co", nombre: "Maaji", soloTipos: SOLO_ROPA_BASICA },
  { plataforma: "shopify", dominio: "stopjeans.com.co", nombre: "Stop Jeans" },
  { plataforma: "shopify", dominio: "camiloalvarez.co", nombre: "Camilo Álvarez" },
  { plataforma: "shopify", dominio: "rayuelaclothing.com", nombre: "Rayuela" },
  { plataforma: "shopify", dominio: "sixxta.com", nombre: "Sixxta" },
  { plataforma: "shopify", dominio: "casaprecis.com", nombre: "Casa Precis" },
  { plataforma: "shopify", dominio: "naos.com.co", nombre: "NAOS" },
  { plataforma: "shopify", dominio: "benditaseas.co", nombre: "Bendita Seas" },
  { plataforma: "vtex", dominio: "studiof.com.co", host: "www.studiof.com.co", nombre: "Studio F" },
  { plataforma: "vtex", dominio: "ela.com.co", host: "www.ela.com.co", nombre: "ELA" },
  { plataforma: "vtex", dominio: "nafnaf.com.co", host: "www.nafnaf.com.co", nombre: "Naf Naf" },
  { plataforma: "vtex", dominio: "velez.com.co", host: "www.velez.com.co", nombre: "Vélez" },
  { plataforma: "vtex", dominio: "mattelsa.net", host: "www.mattelsa.net", nombre: "Mattelsa" },
  { plataforma: "vtex", dominio: "tennis.com.co", nombre: "Tennis" },
  { plataforma: "vtex", dominio: "americanino.com", host: "www.americanino.com", nombre: "Americanino" },
  { plataforma: "vtex", dominio: "chevignon.com.co", host: "www.chevignon.com.co", nombre: "Chevignon" },
  { plataforma: "vtex", dominio: "girbaud.com.co", host: "www.girbaud.com.co", nombre: "Girbaud" },
  { plataforma: "vtex", dominio: "pilatos.com", host: "www.pilatos.com", nombre: "Pilatos", categoriaMujer: 43 },
  { plataforma: "vtex", dominio: "mercedescampuzano.com", host: "www.mercedescampuzano.com", nombre: "Mercedes Campuzano" },
  { plataforma: "vtex", dominio: "ragged.com.co", host: "www.ragged.com.co", nombre: "Ragged" },
  { plataforma: "vtex", dominio: "frutafresca.com.co", host: "www.frutafresca.com.co", nombre: "Fruta Fresca" },

  // Noviembre de 2026, a pedido de Juliana. Todas Shopify, colombianas
  // (país CO y precios en pesos en su propia tienda), probadas una por
  // una. elvestidordemanuela.co es la misma tienda que elvestidor.co
  // (las mismas prendas): va una sola vez. Mompossina es casi toda de
  // vestidos de baño, que la app no muestra (ES_DE_BANO_O_INTERIOR).
  { plataforma: "shopify", dominio: "etnicacolombia.com", nombre: "Étnica" },
  { plataforma: "shopify", dominio: "maracolombia.com", nombre: "Mara Colombia" },
  { plataforma: "shopify", dominio: "nittabonita.com", nombre: "Nitta Bonita" },
  { plataforma: "shopify", dominio: "elvestidor.co", nombre: "El Vestidor de Manuela" },
  { plataforma: "shopify", dominio: "centricaropa.co", nombre: "Céntrica" },
  { plataforma: "shopify", dominio: "mompossina.com", nombre: "Mompossina" },
  { plataforma: "shopify", dominio: "juanashop.co", nombre: "Juana Shop" },
  { plataforma: "shopify", dominio: "lakapitalindomable.com.co", nombre: "La Kapital Indomable" },
  { plataforma: "shopify", dominio: "superlindas.co", nombre: "Superlindas" },
  { plataforma: "shopify", dominio: "elentari.co", nombre: "Eléntari" },
  { plataforma: "shopify", dominio: "melaomimila.com", nombre: "Melao Mimila" },
  { plataforma: "shopify", dominio: "mhorayma.com", nombre: "Mhorayma" },
  { plataforma: "shopify", dominio: "molgoa.com", nombre: "Molgoa" },
  { plataforma: "shopify", dominio: "vidamia.co", nombre: "Vida Mía" },
  // Pepita Pérez (Bucaramanga): tienda propia, ver TiendaStorefront.
  { plataforma: "storefront", dominio: "pepitaperez.co", nombre: "Pepita Pérez" },
  // H&M Colombia: VTEX en co.hm.com. Mezcla hombre y niños: los descarta
  // ES_DE_HOMBRE_O_NINO por la categoría ("/HOMBRE/...", "/NIÑOS/...").
  // Onda de Mar se quitó (noviembre de 2026). Zara y Mango no se pueden:
  // bloquean el acceso automático (verificación anti-robots y 429).
  { plataforma: "vtex", dominio: "co.hm.com", nombre: "H&M" },
  // Agregadas a pedido de Juliana (noviembre de 2026). Al final de la lista
  // para no cambiar el lote de revisión de las demás (ver LOTES).
  { plataforma: "shopify", dominio: "bionica.co", nombre: "Biónica" },
  // Lola Relola es sobre todo calzado (baletas, sandalias, mules).
  { plataforma: "shopify", dominio: "lolarelola.com", host: "www.lolarelola.com", nombre: "Lola Relola", calzado: true },
  // wanitta.com es la tienda de Estados Unidos y lleva a esta.
  { plataforma: "shopify", dominio: "wanitta.com.co", nombre: "Wanitta" },
  { plataforma: "shopify", dominio: "lemontree.com.co", nombre: "Lemon Tree" },
  // Básicos (camisetas, camibuzos, buzos). Mezcla hombre y mujer: lo de
  // hombre lo descarta ES_DE_HOMBRE_O_NINO.
  { plataforma: "shopify", dominio: "glokalstore.com", nombre: "Glokal" },
  // Diciembre de 2026, a pedido de Juliana. Ropa:
  { plataforma: "shopify", dominio: "anyrosse.com", nombre: "Any Rosse" },
  { plataforma: "shopify", dominio: "floraypez.shop", nombre: "Flora & Pez" },
  // Zapatos (sección Zapatos). amadashop.com.co lleva a amadashop.shop.
  { plataforma: "shopify", dominio: "amadashop.shop", nombre: "Amada", soloCalzado: true },
  { plataforma: "shopify", dominio: "essarastyle.com", nombre: "Essara", soloCalzado: true, tipoPorDefecto: "sandalia" },
  { plataforma: "shopify", dominio: "mariagracia.co", nombre: "María Gracia", soloCalzado: true },
  // Calzado y algo de ropa; Kadosh tiene línea de hombre (la descarta
  // ES_DE_HOMBRE_O_NINO por "TENIS HOMBRE") y Cosmos, bolsos (accesorios).
  { plataforma: "shopify", dominio: "calzadokadosh.com", nombre: "Kadosh", calzado: true },
  { plataforma: "shopify", dominio: "modacosmos.com", nombre: "Cosmos", calzado: true },
  // Coralina (Medellín), a pedido de Juliana (diciembre de 2026). Solo
  // zapatos, con nombres en inglés ("Sandals", "Boots", "Mules"); lo que
  // no dice qué es ("puntudos en tejido") cuenta como zapato.
  { plataforma: "shopify", dominio: "coralina.shop", nombre: "Coralina", soloCalzado: true, tipoPorDefecto: "zapato" },
  // Rifle (jeans, colombiana desde 1985), a pedido de Juliana (diciembre de
  // 2026). VTEX (su robots.txt deja pasar los parámetros skuId/idsku de
  // VTEX). Mezcla hombre y mujer: lo de hombre lo descarta
  // ES_DE_HOMBRE_O_NINO por la categoría ("/Hombre/...").
  { plataforma: "vtex", dominio: "rifle.com.co", host: "www.rifle.com.co", nombre: "Rifle" },
];

// =====================================================================
// Comercios agregados o quitados desde la administración
// =====================================================================
// Juliana puede agregar un comercio o quitar uno de la lista sin tocar el
// código (/admin → Comercios, tabla comercios_admin). lib/comercios-admin.ts
// los lee de la base y los aplica aquí con aplicarCambiosDeAdmin; mientras
// no se lean (o si la tabla no existe), vale la lista de arriba tal cual.
// Lo que se quita deja de salir en búsquedas, promociones, "Ver todo",
// marcas y avisos de rebaja. Los agregados van al final, para no cambiar
// el lote de revisión de los demás (ver LOTES en lib/promos-diarias.ts).
// =====================================================================

export type TiendaDeAdmin = {
  plataforma: "shopify" | "vtex" | "woo";
  dominio: string;
  nombre: string;
  host?: string;
  calzado?: boolean;
  soloCalzado?: boolean;
};

let TIENDAS: Tienda[] = TIENDAS_BASE;

export function aplicarCambiosDeAdmin(agregadas: TiendaDeAdmin[], quitadas: Set<string>) {
  const base = new Set(TIENDAS_BASE.map((t) => t.dominio));
  TIENDAS = [
    ...TIENDAS_BASE.filter((t) => !quitadas.has(t.dominio)),
    ...agregadas.filter((t) => !base.has(t.dominio) && !quitadas.has(t.dominio)),
  ];
}

/** La lista fija del código (para mostrarla en la administración). */
export function tiendasDelCodigo(): Array<{ dominio: string; nombre: string; plataforma: Plataforma; calzado: boolean; soloCalzado: boolean }> {
  return TIENDAS_BASE.map((t) => ({
    dominio: t.dominio,
    nombre: t.nombre,
    plataforma: t.plataforma,
    calzado: !!(t.calzado || t.soloCalzado),
    soloCalzado: !!t.soloCalzado,
  }));
}

// Palabras que no ayudan a distinguir una prenda de otra.
const IGNORADAS = new Set([
  "mujer", "hombre", "niño", "niña", "de", "la", "el", "los", "las",
  "con", "sin", "y", "para", "talla", "una", "un", "muy", "tipo",
]);

// Sin tildes porque se aplica sobre texto ya normalizado. \b exige que
// sea la palabra completa: así "hombre" no descarta nada que solo
// contenga esas letras por casualidad.
// Con plural: Tennis y Mattelsa clasifican en "/Niñas/" y "/Hombres/",
// y ELA llama "girl" a su línea de niñas.
const ES_DE_HOMBRE_O_NINO =
  /\b(hombres?|masculino|caballeros?|men|ninos?|ninas?|infantil|kids|bebes?|girls?|boys?)\b/;

// Ninguna búsqueda pide vestidos de baño ni ropa interior, pero Agua
// Bendita, Maaji, Clemont y Leonisa los venden, y "Vestido de baño"
// empieza por "vestido": sin esto saldrían buscando un vestido. Solo se
// mira el título y la clasificación; en los tags aparece "swimwear"
// hasta en las prendas de ropa normal de esas tiendas.
const ES_DE_BANO_O_INTERIOR =
  /\b(vestidos? de bano|trajes? de bano|bikinis?|trikinis?|swimsuits?|brasier(es)?|bralettes?|bras?|sujetador(es)?|pantys?|tangas?|cacheteros?|fajas?|reductor(a|es|as)?|lenceria|ropa interior)\b/;

/** Minúsculas y sin tildes, para que "satén" empareje con "saten". */
function normalizar(texto: string): string {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");
}

function limpiarHtml(html: string): string {
  return html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");
}


// ---------------------------------------------------------------------
// Dónde buscar cada palabra, y cuánto vale encontrarla ahí
// ---------------------------------------------------------------------
// Las tiendas no escriben igual: Bybla pone el color en el título
// ("Vestido Corto Floral Camel"), Especia lo deja en la descripción y el
// largo en las etiquetas. Por eso se busca en los tres lados, con pesos
// distintos.
type Indexado = ProductoTienda & {
  titulo_n: string;
  // product_type (Shopify) o categorías (VTEX): cómo la tienda clasifica
  // la prenda. Aparte de los tags porque los tags son ruidosos ("top
  // ventas", "outlet") y no sirven para decidir QUÉ es la prenda.
  clase_n: string;
  // clase + tags.
  meta_n: string;
  descripcion_n: string;
};

const PESO = { titulo: 3, meta: 2, descripcion: 1 };

/** Dónde aparece la frase, y cuánto vale. 0 si no está en ningún lado. */
function pesoDe(p: Indexado, frase: string): number {
  if (p.titulo_n.includes(frase)) return PESO.titulo;
  if (p.meta_n.includes(frase)) return PESO.meta;
  if (p.descripcion_n.includes(frase)) return PESO.descripcion;
  return 0;
}

const escapar = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// ---------------------------------------------------------------------
// Colores
// ---------------------------------------------------------------------
// Tres cosas hacían que un color no se encontrara aunque la tienda sí lo
// tuviera — comprobado con prendas reales del clóset de Juliana:
//
// 1. Género: la IA pedía "blanco" y la tienda escribe "Blusa Blanca".
// 2. Matices: la IA pedía "blanco roto" o "verde musgo", que casi
//    ninguna tienda usa; ellas dicen "Marfil", "Crudo", "Oliva".
// 3. Idioma: Especia escribe "white" y "ecru".
//
// Por eso se compara por FAMILIA de color, y cada palabra acepta su
// masculino, femenino y plural. El primer nombre de cada familia es el
// que usa la IA (ver COLORES_BUSCABLES); los demás son cómo lo escriben
// las tiendas.
const FAMILIAS_DE_COLOR: string[][] = [
  ["blanco", "white"],
  ["marfil", "blanco roto", "crudo", "hueso", "ecru", "off white", "ivory"],
  ["negro", "black"],
  ["gris", "gris carbon", "gris oscuro", "gris claro", "gray", "grey"],
  ["beige", "arena", "nude"],
  ["crema", "cream"],
  ["camel"],
  ["cafe", "marron", "chocolate", "brown"],
  // Pedir "azul" a secas acepta cualquier azul: el título "Azul Oscuro"
  // también empieza por "azul". Pedir un azul puntual no acepta otro.
  ["azul", "blue"],
  ["azul medio"],
  ["azul oscuro", "azul marino", "navy"],
  ["azul claro", "celeste"],
  ["verde", "green"],
  ["verde oliva", "oliva", "verde militar", "militar", "verde musgo"],
  ["vinotinto", "vino", "borgona", "burdeos", "wine"],
  // "red" no va: en español es la red de malla, y aparece en títulos.
  ["rojo"],
  ["rosa", "rosado", "pink"],
  ["rosa palo", "palo de rosa", "rosa empolvado", "rosa viejo", "blush"],
  ["fucsia"],
  ["lila", "lavanda"],
  ["morado", "violeta", "purple"],
  ["amarillo", "yellow"],
  ["mostaza"],
  ["naranja", "orange"],
  ["terracota", "ladrillo", "oxido"],
  ["coral"],
  ["dorado", "oro", "gold"],
  ["plateado", "plata", "silver"],
  // No es un color que se pida: está para reconocer que una prenda NO es
  // de un solo color cuando se pidió uno.
  ["multicolor", "bicolor", "tricolor", "estampado", "print", "animal print", "leopardo", "cebra"],
];

/**
 * Los colores que la IA puede pedir. Son los primeros de cada familia,
 * escritos como se leen en pantalla — con tilde donde va.
 */
export const COLORES_BUSCABLES = [
  "blanco", "marfil", "negro", "gris", "beige", "crema", "camel", "café",
  "azul", "azul oscuro", "azul claro", "verde", "verde oliva", "vinotinto",
  "rojo", "rosa", "rosa palo", "fucsia", "lila", "morado", "amarillo",
  "mostaza", "naranja", "terracota", "coral", "dorado", "plateado",
];

/** Una palabra, aceptando masculino, femenino y plural. */
function patronPalabra(w: string): string {
  if (w.length > 3 && /[oa]$/.test(w)) return `${escapar(w.slice(0, -1))}[oa]s?`;
  return `${escapar(w)}(?:s|es)?`;
}

function patronTermino(termino: string): RegExp {
  const palabras = termino.split(/\s+/).filter(Boolean).map(patronPalabra);
  return new RegExp(`\\b${palabras.join("\\s+")}\\b`);
}

const PATRONES_DE_FAMILIA = FAMILIAS_DE_COLOR.map((f) => f.map(patronTermino));

/**
 * A qué familia pertenece el color pedido. Si no está tal cual, se van
 * quitando palabras del final: "verde salvia" cae en "verde" y "mostaza
 * envejecida" en "mostaza". Si ni así, el color queda solo.
 */
function familiaDe(color: string): number | null {
  let palabras = color.split(/\s+/).filter(Boolean);
  while (palabras.length > 0) {
    const t = palabras.join(" ");
    const i = FAMILIAS_DE_COLOR.findIndex((f) => f.includes(t));
    if (i >= 0) return i;
    palabras = palabras.slice(0, -1);
  }
  return null;
}

/**
 * El color PRINCIPAL que nombra un título: el primero que aparece.
 * "Sandalias Chocolate con Dorado" es chocolate con un detalle dorado,
 * no una sandalia dorada. Devuelve las familias que empiezan en esa
 * misma posición ("Rosa Palo" es rosa y rosa palo a la vez), o null si
 * el título no nombra ningún color.
 *
 * Esprit y Juliana Sánchez ponen el color de la variante después de un
 * guion ("Blazer Azul Oscuro con Forro - Negro"): si ese final nombra un
 * color, manda sobre el resto del título.
 */
function coloresPrincipales(titulo: string, ignorarEstampado = false): Set<number> | null {
  const guion = titulo.lastIndexOf(" - ");
  if (guion >= 0) {
    const final = coloresPrincipales(titulo.slice(guion + 3), ignorarEstampado);
    if (final) return final;
    titulo = titulo.slice(0, guion);
  }
  let primera = Infinity;
  const posiciones = PATRONES_DE_FAMILIA.map((patrones, i) =>
    ignorarEstampado && i === FAMILIA_ESTAMPADO
      ? Infinity
      : Math.min(...patrones.map((re) => titulo.search(re)).filter((i) => i >= 0))
  );
  for (const pos of posiciones) primera = Math.min(primera, pos);
  if (primera === Infinity) return null;
  const s = new Set<number>();
  posiciones.forEach((pos, i) => {
    if (pos === primera) s.add(i);
  });
  return s;
}

/**
 * ¿Esta prenda es del color pedido?
 *
 * Manda el título: si su color principal es otro ("Tenis Marfil con
 * Café" cuando se pidió blanco) se descarta, aunque una etiqueta interna
 * diga "blanco". Solo si el título no nombra ningún color se mira la
 * clasificación y las etiquetas. La descripción no cuenta nunca: ahí
 * aparece el color de OTRAS prendas ("combínala con una blusa camel").
 */
function esDelColor(
  p: Indexado,
  color: string,
  esEstampada: boolean,
  patronesEstampado: RegExp[]
): boolean {
  const fam = familiaDe(color);
  if (fam === null) {
    const re = patronTermino(color);
    return re.test(p.titulo_n) || re.test(p.meta_n);
  }
  // Si se busca una prenda estampada ("falda roja de cuadros"), que el
  // título diga "Estampada" no le quita el color: se mira el color que
  // nombra aparte del estampado.
  const principales = coloresPrincipales(p.titulo_n, esEstampada);
  if (principales) return principales.has(fam);
  if (PATRONES_DE_FAMILIA[fam].some((re) => re.test(p.meta_n))) return true;
  // El título no nombra color, pero sí el mismo estampado concreto
  // ("Falda Midi Cuadros" para una falda roja de cuadros): el estampado
  // es lo que más se ve, así que es la más parecida que hay.
  return patronesEstampado.some((re) => re.test(p.titulo_n));
}

// Un estampado no es un color: "falda de cuadros" se busca por el
// estampado, y su color (si lo hay) es el del fondo.
const FAMILIA_ESTAMPADO = FAMILIAS_DE_COLOR.findIndex((f) => f[0] === "multicolor");

/** Cómo se le pregunta el color al buscador de la tienda. */
function colorParaBuscar(color: string): string {
  const fam = familiaDe(color);
  return fam === null ? color : FAMILIAS_DE_COLOR[fam][0];
}

// ---------------------------------------------------------------------
// Tipos de prenda
// ---------------------------------------------------------------------
/** Los tipos que la IA puede pedir: los nombres con que las tiendas titulan. */
export const TIPOS_BUSCABLES = [
  "blusa", "camisa", "camiseta", "top", "body", "buzo", "suéter", "cárdigan",
  "chaqueta", "blazer", "abrigo", "chaleco", "pantalón", "jean", "falda",
  "short", "vestido", "enterizo", "tenis", "sandalia", "zapato", "bota",
  "bolso", "cinturón", "aretes", "collar", "pulsera",
];

// Accesorios: no se sugieren en el manual ni en las combinaciones del
// clóset (diciembre de 2026, pedido de Juliana). Solo ropa y calzado.
export const ACCESORIOS = new Set(["bolso", "cinturón", "aretes", "collar", "pulsera"]);
export const TIPOS_PARA_OUTFITS = TIPOS_BUSCABLES.filter((t) => !ACCESORIOS.has(t));

/** Si es un accesorio (con o sin tilde, en mayúsculas o no). */
export function esAccesorio(tipo: string | null | undefined): boolean {
  const t = (tipo ?? "").trim().toLowerCase();
  return ACCESORIOS.has(t) || t === "cinturon" || t === "cartera";
}

// Lo que NO sale en Promociones, Zapatos ni "Ver todo": los accesorios.
// El calzado salía de aquí hasta diciembre de 2026; ahora tiene su propia
// sección, Zapatos (lib/calzado.ts).
export const FUERA_DE_PROMOCIONES = new Set(["bolso", "cinturon", "aretes", "collar", "pulsera"]);

// Cómo más titulan las tiendas el mismo tipo. Gracies dice "Sweater".
const SINONIMOS_DE_TIPO: Record<string, string[]> = {
  sueter: ["sweater", "saco"],
  tenis: ["sneaker", "zapatilla"],
  bolso: ["cartera"],
  aretes: ["candongas", "topos"],
  jean: ["jeans"],
};

function tiposDe(tipo: string): string[] {
  return [tipo, ...(SINONIMOS_DE_TIPO[tipo] ?? [])];
}

/** El tipo y su singular o plural, para no perder "Sandalia" pidiendo "sandalias". */
function basesDe(tipo: string): string[] {
  const b = new Set([tipo]);
  if (tipo.length > 4 && tipo.endsWith("es")) b.add(tipo.slice(0, -2));
  if (tipo.length > 3 && tipo.endsWith("s")) b.add(tipo.slice(0, -1));
  return Array.from(b).map(escapar);
}

// Maaji, Onda de Mar y Pepa Pombo titulan y clasifican en inglés
// ("Eloise Dress", tipo "DRESSES"). Solo sirve para reconocer la prenda:
// no se le pregunta "dress" a cada tienda, porque su buscador ya las
// trae cuando se le pide "vestido" (lo busca también en los tags).
const EN_INGLES: Record<string, string[]> = {
  vestido: ["dress"],
  blusa: ["blouse"],
  pantalon: ["pants", "pant"],
  falda: ["skirt"],
  chaqueta: ["jacket"],
  abrigo: ["coat"],
  enterizo: ["jumpsuit"],
  // Calzado (diciembre de 2026): las tiendas de zapatos titulan con el
  // estilo ("Tacón Georgina", "Carmela Flat", "Zueco Anastacia").
  zapato: ["tacon", "pump", "baleta", "flat", "mocasin", "zueco", "mule", "oxford", "stiletto", "slingback", "loafer", "espadrilla", "cerrado"],
  bota: ["botin", "botineta", "boot"],
  sandalia: ["sandal", "chancla", "slide"],
  // "deportivo" no: "Bra deportivo", "Leggin deportivo" (diciembre de 2026).
  tenis: ["tennis", "sneaker", "zapatilla"],
};

function patronesDeTipo(tipo: string): { inicio: RegExp; palabra: RegExp; fin: RegExp } {
  const alt = [...tiposDe(tipo), ...(EN_INGLES[tipo] ?? [])].flatMap(basesDe).join("|");
  return {
    inicio: new RegExp(`^(?:${alt})(?:s|es)?\\b`),
    palabra: new RegExp(`\\b(?:${alt})(?:s|es)?\\b`),
    // En inglés el tipo va al final ("Isla Mare flatform Sandals").
    fin: new RegExp(`\\b(?:${alt})(?:s|es)?$`),
  };
}

// ---------------------------------------------------------------------
// Caché en memoria
// ---------------------------------------------------------------------
// Por tienda y por consulta, media hora. En Vercel vive mientras viva la
// instancia; tras un arranque en frío se vuelve a preguntar y ya.
const CACHE_MS = 30 * 60 * 1000;
const cache = new Map<string, { productos: Indexado[]; expira: number }>();

async function pedir(url: string, ms = 9000): Promise<Response> {
  const control = new AbortController();
  const corte = setTimeout(() => control.abort(), ms);
  try {
    return await fetch(url, {
      signal: control.signal,
      // Este archivo ya guarda sus resultados media hora (ver conCache).
      // Sin esto, Next.js además los guardaba en su propia caché, por más
      // tiempo y sobreviviendo a publicaciones nuevas.
      cache: "no-store",
      headers: {
        "user-agent": "LoleardLola/1.0 (+https://www.loleardlola.com)",
      },
    });
  } finally {
    clearTimeout(corte);
  }
}

async function conCache(
  clave: string,
  buscar: () => Promise<Indexado[]>
): Promise<Indexado[]> {
  const guardado = cache.get(clave);
  if (guardado && guardado.expira > Date.now()) return guardado.productos;
  try {
    const productos = await buscar();
    cache.set(clave, { productos, expira: Date.now() + CACHE_MS });
    return productos;
  } catch (e) {
    console.warn(`[catalogo] ${clave} no respondió:`, e);
    // El fallo se guarda un minuto para no reintentar en cada prenda.
    cache.set(clave, { productos: [], expira: Date.now() + 60 * 1000 });
    return [];
  }
}

// ---------------------------------------------------------------------
// Shopify: el buscador de la propia tienda
// ---------------------------------------------------------------------
// Antes se bajaba `products.json`, que entrega de a 250 prendas. Sin
// paginar solo se veía la primera página: 250 de las 3.000 de Navissi,
// de las 2.233 de Esprit, de las 1.458 de Bybla. Por eso tantas
// combinaciones salían vacías. El buscador de la tienda (el mismo que
// usa la caja de búsqueda de su página) mira el catálogo COMPLETO y
// devuelve las 10 más relevantes, ya sin las agotadas.
// Todas las tiendas Shopify están detrás de los mismos servidores de
// Shopify. Con 30 tiendas preguntadas a la vez, Shopify empezó a cortar
// conexiones (ECONNRESET), también a las tiendas de siempre. Por eso se
// les pregunta de a SHOPIFY_A_LA_VEZ, y una conexión cortada se reintenta
// una vez. VTEX no lo necesita: cada tienda tiene su propio servidor.
const SHOPIFY_A_LA_VEZ = 16;
let shopifyEnCurso = 0;
const shopifyEnEspera: Array<() => void> = [];

async function turnoShopify<T>(fn: () => Promise<T>): Promise<T> {
  if (shopifyEnCurso < SHOPIFY_A_LA_VEZ) shopifyEnCurso++;
  // Sin cupo: espera a que otra le pase el suyo (el conteo no cambia).
  else await new Promise<void>((listo) => shopifyEnEspera.push(listo));
  try {
    return await fn();
  } finally {
    const siguiente = shopifyEnEspera.shift();
    if (siguiente) siguiente();
    else shopifyEnCurso--;
  }
}

async function pedirShopify(url: string): Promise<Response> {
  return turnoShopify(async () => {
    try {
      return await pedir(url);
    } catch (e) {
      // Se agotó el tiempo: reintentar solo alarga la espera.
      if ((e as Error).name === "AbortError") throw e;
      return pedir(url);
    }
  });
}

// ---------------------------------------------------------------------
// El precio de verdad de una prenda con tallas de distinto precio
// ---------------------------------------------------------------------
// El buscador de Shopify da el precio MÁS BAJO de todas las tallas
// (aunque esa talla esté agotada) y el precio "antes" MÁS ALTO. Mezclados
// salían rebajas falsas: un pantalón de Onda de Mar con la S agotada a
// $21.548, la M a $490.000 y la L a $800.000 aparecía a $21.548 con 97%
// de descuento. Cuando las tallas no valen lo mismo, se pregunta el
// producto completo (<url>.js) y se usa la talla DISPONIBLE más
// económica, con SU precio "antes". El enlace lleva "?variant=" para que
// la tienda abra justo esa talla y muestre ese mismo precio (sin eso
// abre en la primera talla, que puede valer otra cosa).
export type VarianteShopify = {
  id?: number;
  price?: number | string;
  compare_at_price?: number | string | null;
  available?: boolean;
};

export function precioDeVariantes(
  variantes: VarianteShopify[],
  enCentavos: boolean
): { precioCop: number; precioAntesCop: number | null; disponible: boolean; varianteId: number | null } | null {
  const valor = (x: number | string | null | undefined) => {
    const n = Number(x);
    return Number.isFinite(n) && n > 0 ? (enCentavos ? n / 100 : n) : null;
  };
  const disponibles = variantes.filter((v) => v.available !== false && valor(v.price));
  const base = disponibles.length > 0 ? disponibles : variantes.filter((v) => valor(v.price));
  if (base.length === 0) return null;
  const v = base.reduce((a, b) => (valor(b.price)! < valor(a.price)! ? b : a));
  const precio = valor(v.price)!;
  const antes = valor(v.compare_at_price);
  return {
    precioCop: Math.round(precio),
    precioAntesCop: antes && antes > precio ? Math.round(antes) : null,
    disponible: disponibles.length > 0,
    varianteId: typeof v.id === "number" ? v.id : null,
  };
}

async function variantesDe(host: string, handle: string): Promise<VarianteShopify[] | null> {
  try {
    const res = await pedirShopify(enColombia(`https://${host}/products/${handle}.js`));
    if (!res.ok) return null;
    const p = (await res.json()) as { variants?: VarianteShopify[] };
    return Array.isArray(p.variants) ? p.variants : null;
  } catch {
    return null;
  }
}

async function buscarShopify(t: TiendaShopify, q: string): Promise<Indexado[]> {
  const host = t.host ?? t.dominio;
  return conCache(`${t.dominio}|${q}`, async () => {
    const res = await pedirShopify(
      enColombia(
        `https://${host}/search/suggest.json?q=${encodeURIComponent(q)}` +
          `&resources[type]=product&resources[limit]=10` +
          `&resources[options][unavailable_products]=hide`
      )
    );
    if (!res.ok) throw new Error(`http ${res.status}`);
    const data = (await res.json()) as {
      resources?: {
        results?: {
          products?: Array<{
            title?: string;
            handle?: string;
            type?: string;
            tags?: string[];
            body?: string;
            price?: string;
            price_min?: string;
            price_max?: string;
            compare_at_price_min?: string;
            compare_at_price_max?: string;
            available?: boolean;
            image?: string;
            featured_image?: { url?: string };
          }>;
        };
      };
    };

    const productos = (data.resources?.results?.products ?? [])
      .filter((p) => p.title && p.handle && (p.featured_image?.url || p.image))
      .filter((p) => p.available !== false)
      // Esprit mezcla hombre y mujer en el mismo catálogo, y NO escribe
      // "hombre" en el título de sus prendas de hombre. Sí tienen un
      // código interno que las delata: comprobado contra 250 productos,
      // la letra del código (ej. "912H012") es H en el 100% de las de
      // hombre y G o F en las de mujer.
      .filter((p) => {
        if (t.dominio !== "esprit.com.co") return true;
        const codigo = (p.tags ?? []).find((tag) => /^\d{3}[A-Z]\d{3}$/.test(tag));
        return codigo ? codigo[3] !== "H" : true;
      });

    // Tallas de distinto precio (o distinto precio "antes"): se revisa el
    // producto completo. Son pocas por consulta y quedan en la caché.
    const variable = (p: (typeof productos)[number]) =>
      (p.price_min ?? p.price) !== (p.price_max ?? p.price) ||
      (p.compare_at_price_min ?? p.compare_at_price_max) !== p.compare_at_price_max;
    const revisados = new Map<string, ReturnType<typeof precioDeVariantes>>();
    await Promise.all(
      productos.filter(variable).map(async (p) => {
        const variantes = await variantesDe(host, p.handle!);
        revisados.set(p.handle!, variantes ? precioDeVariantes(variantes, true) : null);
      })
    );

    return productos
      .filter((p) => !revisados.has(p.handle!) || revisados.get(p.handle!)?.disponible !== false)
      .map((p) => {
        const clase = p.type ?? "";
        let precioCop: number | null = null;
        let precioAntesCop: number | null = null;
        let url = `https://${host}/products/${p.handle}`;
        if (revisados.has(p.handle!)) {
          // Si no se pudo revisar, se muestra "desde" el precio más bajo
          // pero sin rebaja: mejor no prometer un descuento dudoso.
          const r = revisados.get(p.handle!);
          precioCop = r?.precioCop ?? (Number(p.price) > 0 ? Math.round(Number(p.price)) : null);
          precioAntesCop = r?.precioAntesCop ?? null;
          if (r?.varianteId) url += `?variant=${r.varianteId}`;
        } else {
          const precio = Number(p.price);
          const antes = Number(p.compare_at_price_max);
          precioCop = Number.isFinite(precio) && precio > 0 ? Math.round(precio) : null;
          precioAntesCop = precioCop && Number.isFinite(antes) && antes > precio ? Math.round(antes) : null;
        }
        // El descuento que la tienda solo pone en su página.
        const enPagina = t.descuentosEnPagina ? descuentoGuardado(t.dominio, p.handle!) : 0;
        if (enPagina > 0 && precioCop) {
          const [v] = conDescuento([{ price: precioCop, compare_at_price: precioAntesCop }], enPagina);
          precioCop = Number(v.price);
          precioAntesCop = Number(v.compare_at_price);
        }
        return {
          titulo: p.title!.trim(),
          precioCop,
          precioAntesCop,
          imagen: (p.featured_image?.url || p.image)!,
          url,
          tienda: t.nombre,
          dominio: t.dominio,
          titulo_n: normalizar(p.title!),
          clase_n: normalizar(clase),
          meta_n: normalizar(`${clase} ${(p.tags ?? []).join(" ")}`),
          descripcion_n: normalizar(limpiarHtml(p.body ?? "")),
        };
      });
  });
}

// ---------------------------------------------------------------------
// VTEX: responde búsquedas por término
// ---------------------------------------------------------------------
async function buscarVtex(t: TiendaVtex, q: string): Promise<Indexado[]> {
  const host = t.host ?? t.dominio;
  return conCache(`${t.dominio}|${q}`, async () => {
    const res = await pedir(
      `https://${host}/api/catalog_system/pub/products/search?ft=${encodeURIComponent(q)}&_from=0&_to=19`
    );
    if (!res.ok) throw new Error(`http ${res.status}`);
    const data = (await res.json()) as Array<{
      productName?: string;
      linkText?: string;
      description?: string;
      categories?: string[];
      items?: Array<{
        images?: Array<{ imageUrl?: string }>;
        sellers?: Array<{ commertialOffer?: { Price?: number; ListPrice?: number; AvailableQuantity?: number } }>;
      }>;
    }>;

    // El precio de la primera talla disponible: la primera de la lista
    // puede estar agotada y tener otro precio.
    const ofertaDe = (p: (typeof data)[number]) => {
      const ofertas = (p.items ?? []).map((i) => i.sellers?.[0]?.commertialOffer).filter(Boolean);
      return ofertas.find((o) => (o!.AvailableQuantity ?? 1) > 0) ?? null;
    };
    return (data ?? [])
      .filter((p) => p.productName && p.linkText && p.items?.[0]?.images?.[0]?.imageUrl)
      .filter((p) => ofertaDe(p) !== null)
      .map((p) => {
        const precio = ofertaDe(p)?.Price;
        const antes = ofertaDe(p)?.ListPrice;
        const clase = (p.categories ?? []).join(" ");
        return {
          titulo: p.productName!.trim(),
          precioCop: typeof precio === "number" && precio > 0 ? Math.round(precio) : null,
          precioAntesCop:
            typeof antes === "number" && typeof precio === "number" && antes > precio ? Math.round(antes) : null,
          imagen: p.items![0].images![0].imageUrl!,
          url: `https://${host}/${p.linkText}/p`,
          tienda: t.nombre,
          dominio: t.dominio,
          titulo_n: normalizar(p.productName!),
          clase_n: normalizar(clase),
          // El linkText trae el color al final ("...-614705-rojo").
          meta_n: normalizar(`${clase} ${p.linkText}`),
          descripcion_n: normalizar(limpiarHtml(p.description ?? "")),
        };
      });
  });
}

/** Frases a buscar por cada rasgo, de la más precisa a la más suelta. */
function frasesDe(rasgo: string): string[] {
  const completa = normalizar(rasgo).trim();
  if (!completa) return [];
  const sueltas = completa
    .split(/[^a-z0-9]+/)
    .filter((p) => p.length > 3 && !IGNORADAS.has(p));
  // La frase entera primero: "sin mangas" es mucho más preciso que
  // "mangas", que emparejaría con "manga larga" — lo contrario de lo
  // que se buscaba.
  return sueltas.length > 1 || sueltas[0] !== completa
    ? [completa, ...sueltas]
    : [completa];
}

/**
 * Qué se le pregunta al buscador de cada tienda. El color va con la
 * última vocal recortada ("blusa blanc"): el buscador de Shopify
 * completa la última palabra, así que trae "Blanca" y "Blanco" de una.
 * VTEX no completa, así que ahí van las dos formas enteras.
 */
function consultasPara(
  tipo: string,
  color: string | null,
  estampado: string | null,
  forma: string | null = null
): { shopify: string[]; vtex: string[] } {
  const tipos = tiposDe(tipo);
  // El estampado va en su propia consulta: si solo se pregunta "falda",
  // la tienda devuelve sus 10 faldas más relevantes y las de cuadros
  // pueden no estar entre ellas.
  const conEstampado = estampado ? tipos.map((t) => `${t} ${estampado}`) : [];
  if (!color) {
    // La forma también, por lo mismo: "pantalón" solo no trae los wide leg.
    const conForma = forma ? [`${tipos[0]} ${forma}`] : [];
    return { shopify: [...tipos, ...conEstampado, ...conForma], vtex: [...tipos, ...conEstampado, ...conForma] };
  }
  const c = colorParaBuscar(color);
  const recortado = /[oa]$/.test(c) && c.length > 3 ? c.slice(0, -1) : c;
  const formas = /o$/.test(c) ? [c, c.slice(0, -1) + "a"] : [c];
  return {
    shopify: [...tipos.map((t) => `${t} ${recortado}`), ...conEstampado, ...(forma ? [`${tipos[0]} ${forma} ${recortado}`] : [])],
    vtex: [
      ...tipos.flatMap((t) => formas.map((f) => `${t} ${f}`)),
      ...conEstampado,
      ...(forma ? [`${tipos[0]} ${forma} ${formas[0]}`] : []),
    ],
  };
}

/**
 * Busca en los catálogos las prendas que más se parecen.
 *
 * Dos cosas son obligatorias: el tipo (un pantalón rojo no sirve para
 * "vestido rojo") y, si se pidió, el color (un cárdigan rosa no sirve
 * para "cárdigan mostaza"). Lo que pasa esos dos filtros se ordena por
 * los demás rasgos.
 *
 * Con `descuentoMinimo` (las promos) solo deja las rebajadas en MÁS de
 * esa fracción (ver esPromo), de la más rebajada a la menos. Se filtra ANTES del
 * tope de 3 por tienda: si no, las 3 de cada tienda eran sus prendas más
 * parecidas, casi nunca las rebajadas, y la mayoría de tiendas no salía.
 */
/**
 * Igual que buscarEnCatalogos, pero con las marcas favoritas primero: si
 * no alcanzan a completar `maximo`, se rellena con las demás tiendas. No
 * excluye a nadie: favoritas solo ordena (ver lib/marcas-favoritas.ts).
 *
 * Es UNA sola búsqueda en todas las tiendas, ordenada con las favoritas
 * arriba. Antes eran dos a la vez (favoritas y todas): con el manual, que
 * busca ~18 prendas, eran el doble de consultas a las tiendas, varias se
 * caían y el manual quedaba con menos fotos de sus marcas y sin algunas
 * prendas (noviembre de 2026).
 */
export async function buscarConFavoritasPrimero(
  c: ConsultaPrenda,
  maximo: number,
  favoritas: string[]
): Promise<ProductoTienda[]> {
  return buscarEnCatalogos(c, maximo, 0, [], favoritas);
}

export async function buscarEnCatalogos(
  c: ConsultaPrenda,
  maximo = 8,
  descuentoMinimo = 0,
  // Para buscar solo en algunas tiendas (?marcas= en /api/catalogo).
  // Vacío = todas.
  marcas: string[] = [],
  // Busca en todas, pero las de estas tiendas van primero (sus marcas
  // favoritas). Solo cambia el orden, no lo que se encuentra.
  preferidas: string[] = []
): Promise<ProductoTienda[]> {
  const tipo = normalizar(c.tipo).trim();
  if (!tipo) return [];
  const pedidos = [c.color ?? "", ...c.rasgos].join(" | ");
  const { estampados, texturas } = detallesEn(pedidos);
  const esEstampada = estampados.length > 0 || /\bestampad/.test(normalizar(pedidos));
  // Lo que define cómo se ve la prenda, y sin lo cual no es "parecida":
  // una falda de cuadros sin cuadros es otra falda. Si ninguna tienda la
  // tiene, es mejor no mostrar nada que mostrar otras.
  const obligatorios = [...estampados, ...(c.estricto ? texturas : [])];
  // En la búsqueda por foto, una camiseta estampada pide otra estampada
  // aunque no se sepa cuál estampado: una lisa no es parecida.
  if (c.estricto && esEstampada && estampados.length === 0) obligatorios.push("estampado");
  const patronesObligatorios = obligatorios.map(patronesDe);

  let color = c.color ? normalizar(c.color).trim() : null;
  // "Multicolor", "estampado", "cuadros" no son un color que se pueda
  // exigir en el título: esas prendas se buscan por el estampado.
  if (color && (familiaDe(color) === FAMILIA_ESTAMPADO || detallesEn(color).estampados.length > 0 || /\bestampad/.test(color))) {
    color = null;
  }

  // La forma pedida (corte, largo, manga, escote...), en las palabras de
  // las tiendas: ver lib/forma-prendas.ts.
  const forma = formaPedida(tipo, c.rasgos);
  const consultas = consultasPara(tipo, color, obligatorios[0] ?? (esEstampada ? "estampado" : null), consultaDeForma(forma));
  const tiendas = (marcas.length > 0 ? TIENDAS.filter((t) => marcas.includes(t.dominio)) : TIENDAS).filter((t) =>
    tipoPermitido(t.dominio, tipo)
  );
  const lotes = await Promise.all(
    tiendas.flatMap((t) =>
      t.plataforma === "shopify"
        ? consultas.shopify.map((q) => buscarShopify(t, q))
        : t.plataforma === "vtex"
          ? consultas.vtex.map((q) => buscarVtex(t, q))
          : []
    )
  );

  const { inicio, palabra, fin } = patronesDeTipo(tipo);
  // Las tiendas solo de zapatos que titulan en inglés (Coralina) ponen el
  // tipo al final; en ellas no hay riesgo de que sea otra prenda.
  const soloCalzado = new Set(TIENDAS.filter((t) => t.soloCalzado).map((t) => t.dominio));
  const rasgos = c.rasgos.map(frasesDe).filter((f) => f.length > 0);

  const puntuados: Array<{ p: Indexado; punto: number }> = [];
  for (const lote of lotes) {
    for (const p of lote) {
      // El tipo tiene que ser lo que la prenda ES, no algo que menciona
      // de pasada: "Falda midi con cinturón" NO es un cinturón. Las
      // tiendas titulan empezando por la categoría ("Vestido corto...",
      // "Blusa de lino..."), así que vale al comienzo del título, o en
      // la clasificación que la tienda le puso.
      const enTitulo =
        inicio.test(p.titulo_n.trim()) || (soloCalzado.has(p.dominio) && fin.test(p.titulo_n.trim()));
      const enClase = palabra.test(p.clase_n);
      if (!enTitulo && !enClase) continue;

      // Un producto que se llama solo "Blusas" no es una prenda puntual
      // (Jeans and Blouses tiene uno así): no se puede saber qué es.
      if (!/\s/.test(p.titulo_n.trim())) continue;

      // Casi todas las tiendas son solo de mujer, pero algunas mezclan.
      // Se descarta cualquier prenda que mencione hombre o niños.
      if (ES_DE_HOMBRE_O_NINO.test(p.titulo_n + " " + p.meta_n + " " + p.descripcion_n)) {
        continue;
      }
      if (ES_DE_BANO_O_INTERIOR.test(p.titulo_n + " " + p.clase_n)) continue;

      // La descripción no cuenta: ahí aparecen detalles de OTRAS prendas.
      if (
        patronesObligatorios.some(
          (patrones) => !patrones.some((re) => re.test(p.titulo_n) || re.test(p.meta_n))
        )
      ) {
        continue;
      }

      if (color && !esDelColor(p, color, esEstampada, estampados.flatMap(patronesDe))) continue;

      let punto = (enTitulo ? 2 : 1) + puntosDeForma(forma, p.titulo_n, p.meta_n);
      for (const frases of rasgos) {
        // De cada rasgo cuenta solo su mejor coincidencia, para que una
        // prenda no sume tres veces por decir "midi" en tres campos.
        let mejor = 0;
        for (let i = 0; i < frases.length; i++) {
          // La frase completa vale entero; las palabras sueltas, la
          // mitad, porque son una coincidencia más floja.
          const factor = i === 0 ? 1 : 0.5;
          mejor = Math.max(mejor, pesoDe(p, frases[i]) * factor);
        }
        punto += mejor;
      }
      puntuados.push({ p, punto });
    }
  }

  if (descuentoMinimo > 0) {
    const rebajados = puntuados.filter(({ p }) => esPromo(p, descuentoMinimo));
    rebajados.sort((a, b) => descuentoDe(b.p) - descuentoDe(a.p) || b.punto - a.punto);
    puntuados.splice(0, puntuados.length, ...rebajados);
  } else {
    const preferida = new Set(preferidas);
    puntuados.sort(
      (a, b) => Number(preferida.has(b.p.dominio)) - Number(preferida.has(a.p.dominio)) || b.punto - a.punto
    );
  }

  // Máximo 3 por tienda, para que una no se lleve toda la fila.
  const porTienda = new Map<string, number>();
  const yaVistos = new Set<string>();
  const salida: ProductoTienda[] = [];
  for (const { p } of puntuados) {
    // La misma prenda puede llegar por dos consultas: se muestra una vez.
    if (yaVistos.has(p.url)) continue;
    yaVistos.add(p.url);
    const n = porTienda.get(p.dominio) ?? 0;
    if (n >= 3) continue;
    porTienda.set(p.dominio, n + 1);
    const { titulo_n, clase_n, meta_n, descripcion_n, ...limpio } = p;
    salida.push(limpio);
    if (salida.length >= maximo) break;
  }
  return salida;
}

// =====================================================================
// Promociones
// =====================================================================
// Para el panel "Promo": prendas de las tiendas de la lista con precio
// rebajado. Usa la misma búsqueda (mismos filtros de mujer, tipo de
// prenda y disponibles), y se queda con las que tienen descuento real
// de MÁS de PROMO_MINIMA (10% exacto no cuenta), de mayor a menor, con un tope por tienda
// para que no salga una sola marca.
//
// Dos listas: las de lo que buscó (los tipos detectados en la foto) y
// "otros descuentos", de todo tipo de prenda.
// =====================================================================

const PROMO_MINIMA = 0.1;

// Para "otros descuentos": lo que más se compra.
const TIPOS_PROMO_GENERAL = ["vestido", "blusa", "camiseta", "pantalón", "jean", "falda", "chaqueta", "sandalia"];

/**
 * Más de `minimo`, contando como se ve en la tarjeta (redondeado): una
 * rebaja de 10,3% sale como "-10%", y Juliana pidió más de 10%, no igual.
 */
export function esPromo(p: ProductoTienda, minimo = PROMO_MINIMA): boolean {
  return Math.round(descuentoDe(p) * 100) > Math.round(minimo * 100);
}

export function descuentoDe(p: ProductoTienda): number {
  if (!p.precioCop || !p.precioAntesCop) return 0;
  return 1 - p.precioCop / p.precioAntesCop;
}

export async function buscarPromos(tipos: string[], maximo = 12, porTiendaMax = 2): Promise<ProductoTienda[]> {
  const lista = tipos.length > 0 ? tipos.slice(0, 6) : TIPOS_PROMO_GENERAL;
  const lotes = await Promise.all(
    lista.map((tipo) =>
      buscarEnCatalogos({ tipo, color: null, rasgos: [] }, 300, PROMO_MINIMA).catch(() => [])
    )
  );

  const vistas = new Set<string>();
  const enPromo = lotes
    .flat()
    .filter((p) => p.imagen && esPromo(p) && !vistas.has(p.url) && !!vistas.add(p.url))
    .sort((a, b) => descuentoDe(b) - descuentoDe(a));

  const porTienda = new Map<string, number>();
  const salida: ProductoTienda[] = [];
  for (const p of enPromo) {
    const n = porTienda.get(p.dominio) ?? 0;
    if (n >= porTiendaMax) continue;
    porTienda.set(p.dominio, n + 1);
    salida.push(p);
    if (salida.length >= maximo) break;
  }
  return salida;
}

/** La tienda de la lista a la que pertenece una URL, si es de alguna. */
export function tiendaDeUrl(
  url: string
): { plataforma: Plataforma; dominio: string; nombre: string; descuentosEnPagina?: string } | null {
  let host: string;
  try {
    const u = new URL(url);
    // Solo páginas web: "javascript://tienda.com/..." tiene el dominio de la
    // tienda pero el navegador lo corre como código (ver esEnlaceWeb en
    // lib/ruta-segura.ts).
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    host = u.hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
  const t = TIENDAS.find((x) => host === (x.host ?? x.dominio).replace(/^www\./, "") || host === x.dominio);
  if (!t) return null;
  return {
    plataforma: t.plataforma,
    dominio: t.dominio,
    nombre: t.nombre,
    descuentosEnPagina: t.plataforma === "shopify" ? t.descuentosEnPagina : undefined,
  };
}

/** Las tiendas de las que se lee el catálogo (para el tablero). */
export function tiendasConCatalogo(): Array<{ dominio: string; nombre: string; plataforma: Plataforma }> {
  return TIENDAS.map((t) => ({ dominio: t.dominio, nombre: t.nombre, plataforma: t.plataforma }));
}

/** Qué tiendas venden zapatos y cuáles solo zapatos (para "Ver todo"). */
export function calzadoDeTiendas(): Map<string, { calzado: boolean; soloCalzado: boolean }> {
  return new Map(TIENDAS.map((t) => [t.dominio, { calzado: !!(t.calzado || t.soloCalzado), soloCalzado: !!t.soloCalzado }]));
}

// =====================================================================
// Para la revisión diaria de promociones (lib/promos-diarias.ts)
// =====================================================================

/** Las tiendas de la lista, con el host al que hay que preguntarle. */
export function tiendasParaPromos(): Array<{
  plataforma: Plataforma;
  dominio: string;
  nombre: string;
  host: string;
  descuentosEnPagina?: string;
  categoriaMujer?: number;
}> {
  return TIENDAS.map((t) => ({
    plataforma: t.plataforma,
    dominio: t.dominio,
    nombre: t.nombre,
    host: t.host ?? t.dominio,
    descuentosEnPagina: t.plataforma === "shopify" ? t.descuentosEnPagina : undefined,
    categoriaMujer: t.plataforma === "vtex" ? t.categoriaMujer : undefined,
  }));
}

/** Tipo de prenda sin tildes, como se guarda en la tabla de promos. */
export function tipoNormalizado(tipo: string): string {
  return normalizar(tipo).trim();
}

/**
 * Qué prenda es (uno de TIPOS_BUSCABLES, sin tildes), con los mismos
 * filtros de la búsqueda: nada de hombre ni de niños, ni vestidos de
 * baño ni ropa interior. null si no es una prenda que la app muestre.
 */
export function clasificarPrenda(d: {
  dominio: string;
  titulo: string;
  clase: string;
  tags: string[];
  descripcion: string;
}): string | null {
  // Sin emojis ni símbolos al comienzo ("💛 Sandalia Luma").
  const titulo_n = normalizar(d.titulo).replace(/^[^a-z0-9]+/, "").trim();
  const clase_n = normalizar(d.clase);
  const meta_n = normalizar(`${d.clase} ${d.tags.join(" ")}`);
  const descripcion_n = normalizar(limpiarHtml(d.descripcion));
  if (!/\s/.test(titulo_n)) return null;
  if (ES_DE_HOMBRE_O_NINO.test(titulo_n + " " + meta_n + " " + descripcion_n)) return null;
  if (ES_DE_BANO_O_INTERIOR.test(titulo_n + " " + clase_n)) return null;
  // Gorras, medias, anillos...: no son ropa ni calzado, diga lo que diga
  // la clasificación de la tienda (American Eagle: "Gorra Trucker").
  if (NO_ES_ROPA_AL_INICIO.test(titulo_n)) return null;
  // Esprit: el código interno con H es de hombre (ver buscarShopify).
  if (d.dominio === "esprit.com.co") {
    const codigo = d.tags.find((tag) => /^\d{3}[A-Z]\d{3}$/.test(tag));
    if (codigo && codigo[3] === "H") return null;
  }
  const tipos = TIPOS_BUSCABLES.map(tipoNormalizado);
  // Primero por cómo empieza el título ("Vestido corto..."), que es lo
  // más confiable; si no, por la clasificación de la tienda.
  const tipo =
    tipos.find((t) => patronesDeTipo(t).inicio.test(titulo_n)) ??
    tipoPorOtroNombre(titulo_n) ??
    tipos.find((t) => patronesDeTipo(t).palabra.test(clase_n)) ??
    tipoDespuesDelNombre(titulo_n, tipos) ??
    // Coralina titula en inglés con el tipo al final ("ankle Boots").
    (TIENDAS.find((t) => t.dominio === d.dominio)?.soloCalzado
      ? tipos.find((t) => patronesDeTipo(t).fin.test(titulo_n.trim()))
      : undefined) ??
    TIENDAS.find((t) => t.dominio === d.dominio)?.tipoPorDefecto ??
    null;
  // Un top solar o de baño es vestido de baño, no un top (Juliana,
  // diciembre de 2026). Con \b: "Top Solara" (Casa Precis) sí es top.
  if (tipo === "top" && TOP_DE_BANO.test(titulo_n + " " + clase_n)) return null;
  return tipo && tipoPermitido(d.dominio, tipo) && !FUERA_DE_PROMOCIONES.has(tipo) ? tipo : null;
}
const TOP_DE_BANO = /\b(solar(es)?|de bano|banador(es)?|swim\w*|bikinis?|playa|beachwear|piscina|upf)\b/;

// Prendas que las tiendas titulan con otra palabra. Solo sirve para
// reconocerlas en Promociones y "Ver todo": no se le pregunta esto al
// buscador de cada tienda. Sin esto se quedaban por fuera prendas nuevas
// (noviembre de 2026: "Set Destino", "Bermuda Verano", "Overall Huevito").
const OTROS_NOMBRES: Array<[RegExp, string]> = [
  [/^(sets?|conjuntos?|coordinados?)\b/, "conjunto"],
  [/^bermudas?\b/, "short"],
  [/^(sobrecamisas?|camiseras?)\b/, "camisa"],
  [/^(overalls?|jumpsuits?|monos?|bragas?)\b/, "enterizo"],
  [/^(tank tops?|crop tops?|corsets?|corses?|bustiers?)\b/, "top"],
  [/^(baby tees?|polos?|t-?shirts?)\b/, "camiseta"],
  [/^(leggings?|leggins?|joggers?|palazzos?|culottes?|bikers?)\b/, "pantalon"],
  // "Poncho Aerie de rayas" salía como zapato por la clasificación de la tienda.
  [/^(kimonos?|ruanas?|ponchos?)\b/, "cardigan"],
  [/^tejidos?\b/, "sueter"],
];
// Un "set" de aretes o de regalo no es ropa.
const SET_QUE_NO_ES_ROPA = /\b(aretes?|collar(es)?|anillos?|pulseras?|joyas?|regalos?|medias?|velas?|toallas?|bolsos?|cosmetic\w*)\b/;

function tipoPorOtroNombre(titulo: string): string | null {
  for (const [patron, tipo] of OTROS_NOMBRES) {
    if (!patron.test(titulo)) continue;
    return tipo === "conjunto" && SET_QUE_NO_ES_ROPA.test(titulo) ? null : tipo;
  }
  return null;
}

const NO_ES_ROPA_AL_INICIO =
  // Pañoletas, bufandas, guantes, sombreros (H&M las clasifica junto al calzado, diciembre de 2026).
  /^(anillos?|gorras?|gorros?|boinas?|bucket|medias?|calcetin(es)?|panoletas?|panuelos?|bufandas?|bandanas?|chales?|guantes?|sombreros?|cinturon(es)?|(pack|set) de \d+ (cinturones|medias|calcetines|panuelos)|bolsos?|carteras?|gafas|lentes de sol|fundas?|cases?|correas?|morral(es)?|billeteras?|cartucheras?|rinoneras?|mochilas?|bonos?|toallas?|charms?|chockers?|ear cuffs?|llaveros?|perfumes?|aromas?|velas?)\b/;

/**
 * Títulos que empiezan con el nombre de la prenda y después dicen qué es:
 * "Costa Jean Concha", "Maxi Jean Rayas", "Ola Top Soleado". Se mira solo
 * la segunda y la tercera palabra, y nunca calzado ni accesorios.
 */
function tipoDespuesDelNombre(titulo: string, tipos: string[]): string | null {
  if (NO_ES_ROPA_AL_INICIO.test(titulo)) return null;
  const palabras = titulo.trim().split(/\s+/);
  for (const resto of [palabras.slice(1).join(" "), palabras.slice(2).join(" ")]) {
    if (!resto) continue;
    // Nunca calzado: "Leggins bota campana" no es una bota.
    const tipo = tipos.find((t) => !FUERA_DE_PROMOCIONES.has(t) && !esCalzado(t) && t !== "cinturon" && patronesDeTipo(t).inicio.test(resto));
    if (tipo) return tipo;
    const otro = tipoPorOtroNombre(resto);
    if (otro && otro !== "conjunto") return otro;
  }
  return null;
}

/** ¿Esta tienda muestra este tipo de prenda? (ver soloTipos) */
export function tipoPermitido(dominio: string, tipo: string | null): boolean {
  const solo = TIENDAS.find((t) => t.dominio === dominio)?.soloTipos;
  return !solo || (!!tipo && solo.includes(tipoNormalizado(tipo)));
}
