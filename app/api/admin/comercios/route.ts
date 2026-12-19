import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { exigirAdmin } from "@/lib/admin";
import { cargarComerciosAdmin, leerFilasComercios } from "@/lib/comercios-admin";
import { tiendasDelCodigo } from "@/lib/catalogo-tiendas";
import { MARCAS_COLOMBIANAS } from "@/lib/marcas-colombianas";

// Comercios desde /admin (ver lib/comercios-admin.ts y
// supabase/migracion-comercios-admin.sql).
//
//   GET                                         → { comercios, faltaTabla }
//   POST { accion: "agregar", url, nombre, tipo, colombiana, plataforma? }
//        → prueba que se pueda leer su catálogo y lo agrega
//   POST { accion: "quitar", dominio }          → deja de salir en la app
//   POST { accion: "restaurar", dominio }       → vuelve a salir (uno del código)
export const dynamic = "force-dynamic";

type Plat = "shopify" | "vtex" | "woo";
const PLATAFORMAS: Plat[] = ["shopify", "vtex", "woo"];

/** "https://www.Tienda.com.co/mujer" → "tienda.com.co". null si no sirve. */
function dominioDe(valor: unknown): string | null {
  if (typeof valor !== "string") return null;
  let v = valor.trim().toLowerCase();
  if (!v) return null;
  if (!/^https?:\/\//.test(v)) v = "https://" + v;
  let host: string;
  try {
    host = new URL(v).hostname;
  } catch {
    return null;
  }
  host = host.replace(/^www\./, "");
  // Un nombre de dominio público: nada de IPs, localhost ni redes internas.
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(host)) return null;
  if (/^\d+(\.\d+)+$/.test(host) || /(^|\.)(localhost|local|internal|vercel\.app)$/.test(host)) return null;
  return host;
}

/** Pide unas pocas prendas a la plataforma, como lo hará la app. */
async function probar(host: string, plataforma: Plat): Promise<{ ok: boolean; prendas: string[] }> {
  const url =
    plataforma === "shopify"
      ? `https://${host}/products.json?limit=5`
      : plataforma === "vtex"
        ? `https://${host}/api/catalog_system/pub/products/search?_from=0&_to=4`
        : `https://${host}/wp-json/wc/store/v1/products?per_page=5`;
  try {
    const r = await fetch(url, {
      headers: { accept: "application/json", "user-agent": "Mozilla/5.0 (compatible; LoleardLola/1.0)" },
      cache: "no-store",
      redirect: "follow",
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) return { ok: false, prendas: [] };
    const j: any = await r.json();
    const lista: any[] = plataforma === "shopify" ? j?.products : j;
    if (!Array.isArray(lista) || lista.length === 0) return { ok: false, prendas: [] };
    const nombres = lista
      .map((p) => (plataforma === "shopify" ? p?.title : plataforma === "vtex" ? p?.productName : p?.name))
      .filter((n): n is string => typeof n === "string")
      .slice(0, 3);
    return { ok: nombres.length > 0, prendas: nombres };
  } catch {
    return { ok: false, prendas: [] };
  }
}

/** Prueba con y sin "www", y en las plataformas indicadas. */
async function detectar(dominio: string, plataformas: Plat[]) {
  for (const plataforma of plataformas) {
    for (const host of [dominio, `www.${dominio}`]) {
      const r = await probar(host, plataforma);
      if (r.ok) return { plataforma, host, prendas: r.prendas };
    }
  }
  return null;
}

export async function GET(req: Request) {
  const admin = await exigirAdmin(req);
  if (!admin.ok) return NextResponse.json({ error: admin.error }, { status: admin.status });

  const { filas, faltaTabla } = await leerFilasComercios();
  const porDominio = new Map(filas.map((f) => [f.dominio, f]));
  const delCodigo = tiendasDelCodigo();
  const enCodigo = new Set(delCodigo.map((t) => t.dominio));

  const comercios = [
    ...delCodigo.map((t) => ({
      dominio: t.dominio,
      nombre: t.nombre,
      plataforma: t.plataforma,
      origen: "codigo" as const,
      activo: porDominio.get(t.dominio)?.accion !== "quitar",
      calzado: t.calzado,
      soloCalzado: t.soloCalzado,
      colombiana: MARCAS_COLOMBIANAS.has(t.dominio),
    })),
    ...filas
      .filter((f) => f.accion === "agregar" && !enCodigo.has(f.dominio))
      .map((f) => ({
        dominio: f.dominio,
        nombre: f.nombre ?? f.dominio,
        plataforma: f.plataforma,
        origen: "admin" as const,
        activo: true,
        calzado: !!(f.calzado || f.solo_calzado),
        soloCalzado: !!f.solo_calzado,
        colombiana: !!f.colombiana,
        agregadoEn: f.created_at ?? null,
      })),
  ].sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));

  return NextResponse.json({ comercios, faltaTabla });
}

export async function POST(req: Request) {
  const admin = await exigirAdmin(req);
  if (!admin.ok) return NextResponse.json({ error: admin.error }, { status: admin.status });

  const body = await req.json().catch(() => ({}));
  const sb = supabaseAdmin();
  const enCodigo = new Set(tiendasDelCodigo().map((t) => t.dominio));
  const faltaTabla = (e: { code?: string; message?: string } | null) =>
    !!e && (e.code === "42P01" || /comercios_admin/.test(e.message ?? ""));
  const SIN_TABLA = "Falta crear la tabla de comercios en Supabase (supabase/migracion-comercios-admin.sql).";

  if (body.accion === "agregar") {
    const dominio = dominioDe(body.url);
    if (!dominio) return NextResponse.json({ error: "Escribe la dirección de la tienda, por ejemplo tienda.com.co." }, { status: 400 });
    if (enCodigo.has(dominio)) {
      return NextResponse.json({ error: "Ese comercio ya está en la lista. Si lo quitaste, usa «Volver a poner»." }, { status: 400 });
    }
    const nombre = String(body.nombre ?? "").trim().slice(0, 60);
    if (!nombre) return NextResponse.json({ error: "Escribe el nombre del comercio." }, { status: 400 });
    const tipo = body.tipo === "solo_zapatos" ? "solo_zapatos" : body.tipo === "ropa_y_zapatos" ? "ropa_y_zapatos" : "ropa";
    const pedida = PLATAFORMAS.includes(body.plataforma) ? [body.plataforma as Plat] : PLATAFORMAS;

    const hallada = await detectar(dominio, pedida);
    if (!hallada) {
      return NextResponse.json(
        {
          error:
            "No pudimos leer el catálogo de esa tienda. La app solo puede traer prendas de tiendas en Shopify, VTEX o WooCommerce que dejen ver su catálogo. Revisa la dirección.",
        },
        { status: 422 }
      );
    }

    const { error } = await sb.from("comercios_admin").upsert({
      dominio,
      accion: "agregar",
      nombre,
      plataforma: hallada.plataforma,
      host: hallada.host,
      calzado: tipo !== "ropa",
      solo_calzado: tipo === "solo_zapatos",
      colombiana: !!body.colombiana,
      creado_por: admin.id,
    });
    if (faltaTabla(error)) return NextResponse.json({ error: SIN_TABLA }, { status: 503 });
    if (error) return NextResponse.json({ error: "No pudimos guardar el comercio." }, { status: 500 });
    await cargarComerciosAdmin(true);
    return NextResponse.json({ ok: true, dominio, plataforma: hallada.plataforma, prendas: hallada.prendas });
  }

  if (body.accion === "quitar" || body.accion === "restaurar") {
    const dominio = dominioDe(body.dominio);
    if (!dominio) return NextResponse.json({ error: "Falta el comercio." }, { status: 400 });
    let error;
    if (body.accion === "quitar" && enCodigo.has(dominio)) {
      // De la lista del código: queda anotado que no debe salir.
      ({ error } = await sb
        .from("comercios_admin")
        .upsert({ dominio, accion: "quitar", creado_por: admin.id, nombre: null, plataforma: null, host: null }));
    } else {
      // Uno agregado aquí, o volver a poner uno del código: se borra la fila.
      ({ error } = await sb.from("comercios_admin").delete().eq("dominio", dominio));
    }
    if (faltaTabla(error)) return NextResponse.json({ error: SIN_TABLA }, { status: 503 });
    if (error) return NextResponse.json({ error: "No pudimos guardar el cambio." }, { status: 500 });
    await cargarComerciosAdmin(true);
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Acción no válida." }, { status: 400 });
}
