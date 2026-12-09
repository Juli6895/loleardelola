// =====================================================================
// Las secciones de LoleardLola (Fase 1 de la propuesta de experiencia,
// diciembre de 2026): 4 pestañas — Promos (el inicio), Buscar, Lola y
// Yo — y dentro de "Yo" lo de su cuenta. Textos de máximo 12 palabras.
// Las usan la barra (components/Navbar), "Yo" (app/yo), el inicio
// (components/Servicios) y "Siguiente paso" (components/OtrasSecciones).
// =====================================================================

export type Seccion = {
  href: string;
  nombre: string;
  texto: string;
  // Una etiqueta corta junto al nombre ("Membresía").
  etiqueta?: string;
};

// Nuestro Instagram (Juliana, diciembre de 2026).
export const INSTAGRAM = "https://www.instagram.com/loleardlola_/";

// "Mis marcas favoritas" no es una página: es el panel de Filtros de
// Promociones, que se abre con ?filtros=1.
export const HREF_MIS_MARCAS = "/promociones?filtros=1";

export const HREF_LOLA = "/lola";

/** Las 4 pestañas. `rutas`: las páginas en que esa pestaña se ve activa. */
export const PESTANAS: Array<Seccion & { rutas: string[] }> = [
  { href: "/", nombre: "Promos", texto: "Las rebajas de todas tus marcas.", rutas: ["/", "/promociones", "/zapatos", "/tendencias"] },
  { href: "/buscar", nombre: "Buscar", texto: "Sube una foto y encontramos dónde comprar cada prenda.", rutas: ["/buscar"] },
  { href: HREF_LOLA, nombre: "Lola", texto: "Tu asesora: te dice qué ponerte, desde tu manual.", rutas: ["/lola"] },
  {
    href: "/yo",
    nombre: "Yo",
    texto: "Tu perfil, tu manual, tu clóset y tus favoritas.",
    rutas: ["/yo", "/mi-perfil", "/manual", "/mi-closet", "/mis-outfits", "/membresia"],
  },
];

export const pestanaActiva = (ruta: string) =>
  PESTANAS.find((p) => p.rutas.some((r) => (r === "/" ? ruta === "/" : ruta === r || ruta.startsWith(r + "/"))))?.href ?? null;

/** Lo que hay dentro de "Yo", en el orden de la ruta de estilo. */
export const SECCIONES_YO: Seccion[] = [
  { href: "/mi-perfil", nombre: "Mi perfil", texto: "Tus medidas, tu color y tu estilo." },
  { href: "/manual", nombre: "Mi manual", texto: "Qué te favorece y cómo combinarlo.", etiqueta: "Membresía" },
  { href: "/mi-closet", nombre: "Mi clóset", texto: "Sube tus prendas y te decimos cómo combinarlas." },
  { href: "/mis-outfits", nombre: "Mis outfits", texto: "Tus looks guardados y las prendas con corazón." },
  { href: "/membresia", nombre: "Membresía", texto: "Lola, tu manual y avisos cuando baja lo que te gusta." },
];

/** Todas, para la presentación (/inicio). */
export const SECCIONES: Seccion[] = [
  { href: "/promociones", nombre: "Promociones", texto: "Las rebajas de todas tus marcas, en tu talla." },
  PESTANAS[1],
  PESTANAS[2],
  ...SECCIONES_YO,
];
