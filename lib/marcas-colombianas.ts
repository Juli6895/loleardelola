// =====================================================================
// Marcas colombianas: las que llevan la banderita
// =====================================================================
// La marca, no solo la tienda. Las tiendas Shopify de la lista están
// registradas en Colombia (país CO en su /meta.json, noviembre de 2026),
// pero eso dice dónde opera la tienda: Esprit también sale ahí y es una
// marca alemana que vende aquí un franquiciado. Por eso la lista es a
// mano. Quedan por fuera las marcas extranjeras: American Eagle, Esprit,
// Naf Naf, Chevignon, Girbaud, H&M, Bimba y Lola, Rapsodia y Mango.
// Al agregar una tienda colombiana, va aquí también.
// =====================================================================

export const MARCAS_COLOMBIANAS = new Set([
  // Shopify
  "especia.com.co", "julianasanchez.co", "inmaculadavj.com", "gracies.com.co", "bybla.com.co",
  "navissi.com", "jeansandblouses.com", "ticketstores.co", "tiendacomplicity.com", "co.malvaonline.com",
  "leonisa.co", "gef.co", "aguabendita.com.co", "maaji.com.co", "stopjeans.com.co",
  "camiloalvarez.co", "rayuelaclothing.com", "sixxta.com", "casaprecis.com", "naos.com.co",
  "benditaseas.co", "etnicacolombia.com", "maracolombia.com", "nittabonita.com", "elvestidor.co",
  "centricaropa.co", "mompossina.com", "juanashop.co", "lakapitalindomable.com.co", "superlindas.co",
  "elentari.co", "melaomimila.com", "mhorayma.com", "molgoa.com", "vidamia.co",
  "bionica.co", "lolarelola.com", "wanitta.com.co", "lemontree.com.co", "glokalstore.com",
  "anyrosse.com", "floraypez.shop", "amadashop.shop", "essarastyle.com", "mariagracia.co", "calzadokadosh.com", "modacosmos.com", "coralina.shop",
  // WooCommerce
  "pepitaperez.co",
  // VTEX (Americanino nació en Italia, pero desde 1989 es de una empresa colombiana)
  "colorblue.com", "arturocalle.com", "studiof.com.co", "ela.com.co", "velez.com.co",
  "mattelsa.net", "tennis.com.co", "americanino.com", "pilatos.com", "mercedescampuzano.com",
  "ragged.com.co", "frutafresca.com.co", "rifle.com.co",
  // Solo en el directorio de Instagram
  "koaj.co",
]);

// Las que se agregan desde la administración con "marca colombiana"
// marcado: en el servidor las pone lib/comercios-admin.ts; en el
// navegador, la lista de marcas de /api/config (components/SelectorMarcas).
const AGREGADAS = new Set<string>();
const QUITADAS = new Set<string>();

export function fijarColombianasDeAdmin(agregadas: Iterable<string>, quitadas: Iterable<string>) {
  AGREGADAS.clear();
  QUITADAS.clear();
  for (const d of agregadas) AGREGADAS.add(d);
  for (const d of quitadas) QUITADAS.add(d);
}

export const esColombiana = (dominio: string) => {
  const d = dominio.replace(/^www\./, "");
  if (QUITADAS.has(d)) return false;
  return MARCAS_COLOMBIANAS.has(d) || AGREGADAS.has(d);
};
