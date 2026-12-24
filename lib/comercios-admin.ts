import { supabaseAdmin } from "./supabase";
import { aplicarCambiosDeAdmin, tiendasParaPromos, type TiendaDeAdmin } from "./catalogo-tiendas";
import { fijarDescuentosDePagina } from "./descuentos-pagina";
import { fijarColombianasDeAdmin } from "./marcas-colombianas";

// =====================================================================
// Comercios agregados o quitados desde la administración (solo servidor)
// =====================================================================
// Tabla comercios_admin (supabase/migracion-comercios-admin.sql): una fila
// por comercio, con accion "agregar" (uno nuevo, con su plataforma) o
// "quitar" (uno de la lista del código que ya no debe salir). Volver a
// poner uno quitado = borrar su fila.
//
// Las rutas que usan la lista de tiendas llaman cargarComerciosAdmin() al
// empezar. Se lee de la base máximo una vez por minuto por servidor; si la
// tabla no existe o la base falla, queda la lista del código tal cual.
// =====================================================================

export type FilaComercio = {
  dominio: string;
  accion: "agregar" | "quitar";
  nombre: string | null;
  plataforma: "shopify" | "vtex" | "woo" | null;
  host: string | null;
  calzado: boolean | null;
  solo_calzado: boolean | null;
  colombiana: boolean | null;
  created_at?: string;
};

const CADA_MS = 60_000;
let leidoEn = 0;
let enCurso: Promise<void> | null = null;

export function aplicarFilas(filas: FilaComercio[]) {
  const agregadas: TiendaDeAdmin[] = [];
  const quitadas = new Set<string>();
  const colombianas: string[] = [];
  for (const f of filas) {
    if (f.accion === "quitar") {
      quitadas.add(f.dominio);
    } else if (f.accion === "agregar" && f.plataforma && f.nombre) {
      agregadas.push({
        plataforma: f.plataforma,
        dominio: f.dominio,
        nombre: f.nombre,
        host: f.host ?? undefined,
        calzado: !!f.calzado,
        soloCalzado: !!f.solo_calzado,
      });
      if (f.colombiana) colombianas.push(f.dominio);
    }
  }
  aplicarCambiosDeAdmin(agregadas, quitadas);
  fijarColombianasDeAdmin(colombianas, []);
}

export async function leerFilasComercios(): Promise<{ filas: FilaComercio[]; faltaTabla: boolean }> {
  const { data, error } = await supabaseAdmin()
    .from("comercios_admin")
    .select("dominio, accion, nombre, plataforma, host, calzado, solo_calzado, colombiana, created_at")
    .order("created_at", { ascending: true });
  if (error) {
    const faltaTabla = error.code === "42P01" || /comercios_admin/.test(error.message ?? "");
    if (!faltaTabla) console.error("[comercios-admin] no se pudo leer:", error);
    return { filas: [], faltaTabla };
  }
  return { filas: (data ?? []) as FilaComercio[], faltaTabla: false };
}

// Los descuentos que algunas tiendas solo ponen en su página, según la
// última revisión de promos (ver lib/descuentos-pagina.ts).
const DESCUENTOS_CADA_MS = 10 * 60_000;
let descuentosLeidosEn = 0;

async function cargarDescuentosDePagina(): Promise<void> {
  if (Date.now() - descuentosLeidosEn < DESCUENTOS_CADA_MS) return;
  descuentosLeidosEn = Date.now();
  const dominios = tiendasParaPromos().filter((t) => t.descuentosEnPagina).map((t) => t.dominio);
  if (dominios.length === 0) return;
  const filas: Array<{ dominio: string; url: string; precio: number; antes: number }> = [];
  for (let desde = 0; ; desde += 1000) {
    const { data, error } = await supabaseAdmin()
      .from("promos")
      .select("dominio, url, precio_cop, precio_antes_cop")
      .in("dominio", dominios)
      .order("url", { ascending: true })
      .range(desde, desde + 999);
    if (error) {
      console.warn("[comercios-admin] descuentos de página:", error.message);
      return;
    }
    for (const f of data ?? []) filas.push({ dominio: f.dominio, url: f.url, precio: f.precio_cop, antes: f.precio_antes_cop });
    if ((data ?? []).length < 1000) break;
  }
  fijarDescuentosDePagina(filas);
}

/** Pone al día la lista de tiendas con lo de la administración. */
export async function cargarComerciosAdmin(forzar = false): Promise<void> {
  if (!forzar && Date.now() - leidoEn < CADA_MS) return;
  if (enCurso) return enCurso;
  enCurso = (async () => {
    try {
      const { filas, faltaTabla } = await leerFilasComercios();
      if (!faltaTabla) aplicarFilas(filas);
      leidoEn = Date.now();
      await cargarDescuentosDePagina();
    } catch (e) {
      console.error("[comercios-admin]", e);
    } finally {
      enCurso = null;
    }
  })();
  return enCurso;
}
