import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { usuarioActual } from "@/lib/sesion";
import { contextoDe, registrar } from "@/lib/eventos";
import { tableroPorSlug } from "@/lib/tableros";

// Me gusta de un tablero de looks (lib/tableros.ts). Tabla:
// supabase/migracion-tableros-me-gusta.sql.
//
// GET  /api/tableros/me-gusta?slug=...          → { total, mio, listo }
// POST /api/tableros/me-gusta { slug, megusta } → pone o quita el mío

const faltaTabla = (e: { code?: string; message?: string } | null) =>
  !!e && (e.code === "42P01" || e.code === "PGRST205" || /does not exist|could not find the table/i.test(e.message ?? ""));

export async function GET(req: Request) {
  const slug = new URL(req.url).searchParams.get("slug") ?? "";
  if (!tableroPorSlug(slug)) return NextResponse.json({ error: "No encontramos ese tablero." }, { status: 404 });
  const sb = supabaseAdmin();
  const yo = await usuarioActual(req);
  const [{ count, error }, mio] = await Promise.all([
    sb.from("tableros_me_gusta").select("user_id", { count: "exact", head: true }).eq("slug", slug),
    yo?.conSesion
      ? sb.from("tableros_me_gusta").select("slug").eq("slug", slug).eq("user_id", yo.id).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  // Un pedido de solo conteo no trae el detalle del error: cualquier falla = aún no está lista.
  if (error || count === null) return NextResponse.json({ total: 0, mio: false, listo: false });
  return NextResponse.json({ total: count ?? 0, mio: !!mio.data, listo: true }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: Request) {
  const yo = await usuarioActual(req);
  if (!yo?.conSesion) return NextResponse.json({ error: "Entra con tu correo para dar me gusta." }, { status: 401 });
  const body = await req.json().catch(() => null);
  const slug = typeof body?.slug === "string" ? body.slug : "";
  if (!tableroPorSlug(slug)) return NextResponse.json({ error: "No encontramos ese tablero." }, { status: 404 });
  const megusta = body?.megusta !== false;

  const sb = supabaseAdmin();
  const { error } = megusta
    ? await sb.from("tableros_me_gusta").upsert({ slug, user_id: yo.id }, { onConflict: "slug,user_id" })
    : await sb.from("tableros_me_gusta").delete().eq("slug", slug).eq("user_id", yo.id);
  if (faltaTabla(error)) return NextResponse.json({ error: "El me gusta del tablero estará listo muy pronto." }, { status: 503 });
  if (error) return NextResponse.json({ error: "No pudimos guardar tu me gusta. Intenta de nuevo." }, { status: 500 });
  if (megusta) registrar("tablero_me_gusta", contextoDe(req, yo.id), { tablero: slug });
  return NextResponse.json({ ok: true });
}
