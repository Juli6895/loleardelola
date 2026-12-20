import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { usuarioActual } from "@/lib/sesion";
import { esAdmin } from "@/lib/admin-correos";
import { revisarCupo } from "@/lib/limites";
import { ME_GUSTA_GRATIS } from "@/lib/planes";
import { tiendaDeUrl } from "@/lib/catalogo-tiendas";
import { compararPrecio, precioActual } from "@/lib/precios";
import { contextoDe, registrar } from "@/lib/eventos";
import { cargarComerciosAdmin } from "@/lib/comercios-admin";
import { esEnlaceWeb } from "@/lib/ruta-segura";

// GET    /api/seguimientos            → las prendas que sigue
// POST   /api/seguimientos  { url, titulo, imagen?, precioCop? } → "Avísame si baja"
// DELETE /api/seguimientos?url=...    → dejar de seguirla
// PATCH  /api/seguimientos  { url, comprada: true } → "Comprada": deja de
//   seguirla y guarda cuándo (seguimientos.comprada_at), para el tablero
//
// Con cuenta gratis se pueden dar hasta 3 me gusta, con aviso de rebaja
// (Juliana, noviembre de 2026). Para más, la membresía. De cuáles se avisa
// lo decide lib/con-aviso.ts. Solo prendas de las tiendas de la lista: son
// las únicas de las que se puede leer el precio.

async function cargar(req: Request) {
  const usuario = await usuarioActual(req);
  if (!usuario?.conSesion) return { error: "Entra con tu correo para dar me gusta a tus prendas.", status: 401 as const };
  const sinLimite = usuario.plan === "membresia" || esAdmin(usuario.email);
  return { usuario, sinLimite };
}

export async function GET(req: Request) {
  await cargarComerciosAdmin();
  const r = await cargar(req);
  if ("error" in r) return NextResponse.json({ seguimientos: [], puede: false, motivo: r.error });

  const sb = supabaseAdmin();
  const { data } = await sb
    .from("seguimientos")
    .select("id, url, titulo, tienda, imagen, precio_inicial, precio_ultimo, precio_avisado, avisado_at, revisado_at, created_at")
    .eq("user_id", r.usuario.id)
    .eq("activo", true)
    .order("created_at", { ascending: false });
  const lista = data ?? [];

  // El precio se revisa una vez al día. Las que figuran rebajadas se
  // revisan otra vez al abrir la lista (si pasó más de una hora): si la
  // promoción ya se acabó, no siguen saliendo en rojo hasta mañana. El
  // aviso lo sigue mandando solo la revisión diaria.
  const haceUnaHora = Date.now() - 3600_000;
  const viejas = lista
    .filter((s) => s.precio_ultimo < s.precio_inicial && (!s.revisado_at || new Date(s.revisado_at).getTime() < haceUnaHora))
    .slice(0, 8);
  await Promise.all(
    viejas.map(async (s) => {
      const hoy = await precioActual(s.url);
      if (!hoy) return;
      const { cambios } = compararPrecio(s, hoy);
      delete cambios.precio_avisado;
      delete cambios.avisado_at;
      if (hoy.precioCop > s.precio_inicial * 0.9) cambios.precio_avisado = null;
      await sb.from("seguimientos").update(cambios).eq("id", s.id);
      Object.assign(s, cambios);
    })
  );

  // Por si quedó guardado un enlace que no es una página web (ver esEnlaceWeb).
  const seguimientos = lista
    .filter((s) => esEnlaceWeb(s.url))
    .map(({ id: _id, precio_avisado: _a, ...resto }) => ({ ...resto, imagen: esEnlaceWeb(resto.imagen) ? resto.imagen : null }));
  return NextResponse.json({ seguimientos, puede: true, limiteAvisos: r.sinLimite ? null : ME_GUSTA_GRATIS });
}

export async function POST(req: Request) {
  await cargarComerciosAdmin();
  const r = await cargar(req);
  if ("error" in r) return NextResponse.json({ error: r.error }, { status: r.status });

  const body = await req.json().catch(() => null);
  const url = typeof body?.url === "string" ? body.url.trim() : "";
  const tienda = tiendaDeUrl(url);
  if (!url || url.length > 1000 || !tienda) {
    return NextResponse.json({ error: "Solo se pueden seguir prendas de las tiendas de la lista." }, { status: 400 });
  }

  const sb = supabaseAdmin();
  if (r.sinLimite) {
    const cupo = await revisarCupo(r.usuario, "meGusta");
    if (!cupo.permitido) return NextResponse.json({ error: cupo.mensaje }, { status: 429 });
  } else {
    const { data: activas, error: errorActivas } = await sb
      .from("seguimientos")
      .select("url")
      .eq("user_id", r.usuario.id)
      .eq("activo", true);
    if (errorActivas) {
      return NextResponse.json({ error: "No pudimos guardar tu me gusta. Intenta de nuevo." }, { status: 500 });
    }
    // Una prenda a la que ya le dio corazón no gasta otro.
    const yaLaSigue = (activas ?? []).some((s) => s.url === url);
    if (!yaLaSigue && (activas ?? []).length >= ME_GUSTA_GRATIS) {
      registrar("tope_alcanzado", contextoDe(req, r.usuario.id), { recurso: "meGusta", plan: r.usuario.plan });
      return NextResponse.json(
        { error: `Ya usaste tus ${ME_GUSTA_GRATIS} me gusta. Para más me gusta, paga la membresía.` },
        { status: 402 }
      );
    }
  }

  // El precio de partida lo lee el servidor en la tienda, no el que
  // manda el navegador: contra este se decide si "bajó".
  const hoy = await precioActual(url);
  const precio = hoy?.precioCop ?? (Number.isInteger(body?.precioCop) && body.precioCop > 0 ? body.precioCop : null);
  if (!precio) {
    return NextResponse.json({ error: "No pudimos leer el precio de esa prenda en la tienda." }, { status: 502 });
  }

  const { error } = await sb.from("seguimientos").upsert(
    {
      user_id: r.usuario.id,
      url,
      titulo: String(body?.titulo ?? "").slice(0, 200) || "Prenda",
      tienda: tienda.nombre,
      dominio: tienda.dominio,
      // La foto también la manda el navegador: solo una dirección web.
      imagen: esEnlaceWeb(body?.imagen) && body.imagen.length <= 1000 ? body.imagen : null,
      precio_inicial: precio,
      precio_ultimo: precio,
      precio_avisado: null,
      activo: true,
      avisado_at: null,
      revisado_at: new Date().toISOString(),
    },
    { onConflict: "user_id,url" }
  );
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  registrar("seguimiento_creado", contextoDe(req, r.usuario.id), { tienda: tienda.dominio });
  return NextResponse.json({ ok: true, precioCop: precio });
}

export async function PATCH(req: Request) {
  await cargarComerciosAdmin();
  const r = await cargar(req);
  if ("error" in r) return NextResponse.json({ error: r.error }, { status: r.status });
  const body = await req.json().catch(() => null);
  const url = typeof body?.url === "string" ? body.url : "";
  if (!url || body?.comprada !== true) return NextResponse.json({ error: "Falta la prenda." }, { status: 400 });

  const sb = supabaseAdmin();
  const { data: s } = await sb
    .from("seguimientos")
    .select("id, titulo, tienda, dominio, precio_inicial, precio_ultimo")
    .eq("user_id", r.usuario.id)
    .eq("url", url)
    .maybeSingle();
  if (!s) return NextResponse.json({ error: "No encontramos esa prenda." }, { status: 404 });
  let { error } = await sb.from("seguimientos").update({ activo: false, comprada_at: new Date().toISOString() }).eq("id", s.id);
  // Sin la migración (supabase/migracion-compartir-escoger-y-comprada.sql)
  // no está la columna: igual deja de seguirla y queda el evento.
  if (error) ({ error } = await sb.from("seguimientos").update({ activo: false }).eq("id", s.id));
  if (error) return NextResponse.json({ error: "No pudimos guardarla. Intenta de nuevo." }, { status: 500 });

  registrar("prenda_comprada", contextoDe(req, r.usuario.id), {
    tienda: s.dominio,
    titulo: s.titulo,
    precio: s.precio_ultimo,
    bajo: s.precio_ultimo < s.precio_inicial,
  });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  await cargarComerciosAdmin();
  const r = await cargar(req);
  if ("error" in r) return NextResponse.json({ error: r.error }, { status: r.status });

  const url = new URL(req.url).searchParams.get("url");
  if (!url) return NextResponse.json({ error: "Falta la prenda." }, { status: 400 });

  await supabaseAdmin()
    .from("seguimientos")
    .update({ activo: false })
    .eq("user_id", r.usuario.id)
    .eq("url", url);
  return NextResponse.json({ ok: true });
}
