import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { usuarioActual } from "@/lib/sesion";
import { contextoDe, registrar } from "@/lib/eventos";
import { esEnlaceWeb } from "@/lib/ruta-segura";

// =====================================================================
// Compartir los outfits guardados (diciembre de 2026, pedido de Juliana)
// =====================================================================
// Las dos tienen que tener cuenta (haber entrado con su correo). Tablas:
// supabase/migracion-compartir-outfits.sql.
//
// GET    /api/compartidos
//   → { yoComparto: [{ id, nombre, email }],
//       conmigo: [{ id, nombre, outfits: [Outfit & { miReaccion }] }],
//       reacciones: { [outfitId]: { si, no } } }   (de MIS outfits)
// POST   /api/compartidos { email, todo?, outfitIds?, prendas? }
//   → le comparte todo (outfits y prendas con corazón, también los que
//     guarde después) o solo los outfits y prendas que escogió
//     (supabase/migracion-compartir-escoger-y-comprada.sql)
// DELETE /api/compartidos?para=userId     → deja de compartirle
// PATCH  /api/compartidos { outfitId, reaccion: "si"|"no"|null }
//   → me gusta / no me gusta de un outfit que me compartieron
// =====================================================================

const SIN_TABLAS = "Compartir outfits todavía no está listo. Intenta más tarde.";

function nombreDe(u: { name?: string | null; email?: string | null }): string {
  return u.name?.trim() || (u.email ?? "").split("@")[0] || "Alguien";
}

// Sin migración, Supabase responde que la tabla no existe.
const faltaTabla = (e: { code?: string; message?: string } | null) =>
  !!e && (e.code === "42P01" || e.code === "PGRST205" || /does not exist|could not find the table/i.test(e.message ?? ""));

// Sin la segunda migración faltan las columnas todo / outfit_ids / prendas.
const faltaColumna = (e: { code?: string; message?: string } | null) =>
  !!e && (e.code === "42703" || e.code === "PGRST204" || /column .* does not exist|could not find the .* column/i.test(e.message ?? ""));

type Fila = { todo: boolean; outfit_ids: string[]; prendas: string[] };
const TODO: Fila = { todo: true, outfit_ids: [], prendas: [] };
const COLUMNAS = "todo, outfit_ids, prendas";

/** Lee las filas con lo que escogió; sin la migración, todo. */
async function leer<T>(consulta: (cols: string) => PromiseLike<{ data: T[] | null; error: any }>) {
  const r = await consulta(COLUMNAS);
  if (!faltaColumna(r.error)) return { ...r, escoger: true };
  const viejo = await consulta("");
  return { data: (viejo.data ?? []).map((f) => ({ ...TODO, ...f })) as T[], error: viejo.error, escoger: false };
}
const conCols = (base: string) => (cols: string) => (cols ? `${base}, ${cols}` : base);

type Prenda = { url: string; titulo: string; tienda: string; imagen: string | null; precio_ultimo: number; precio_inicial: number };

async function conCuenta(req: Request) {
  const u = await usuarioActual(req);
  return u?.conSesion && u.email ? u : null;
}

export async function GET(req: Request) {
  const yo = await conCuenta(req);
  if (!yo) return NextResponse.json({ conCuenta: false, yoComparto: [], conmigo: [], reacciones: {} });
  const sb = supabaseAdmin();

  type Mia = Fila & { para_user_id: string };
  type AMi = Fila & { de_user_id: string };
  const [mios, aMi] = await Promise.all([
    leer<Mia>((c) => sb.from("outfits_compartidos").select(conCols("para_user_id, created_at")(c)).eq("de_user_id", yo.id) as any),
    leer<AMi>((c) => sb.from("outfits_compartidos").select(conCols("de_user_id, created_at")(c)).eq("para_user_id", yo.id) as any),
  ]);
  if (faltaTabla(mios.error) || faltaTabla(aMi.error)) {
    return NextResponse.json({ conCuenta: true, listo: false, yoComparto: [], conmigo: [], reacciones: {} });
  }

  const ids = [...(mios.data ?? []).map((f) => f.para_user_id), ...(aMi.data ?? []).map((f) => f.de_user_id)];
  const { data: personas } = ids.length
    ? await sb.from("users").select("id, name, email").in("id", ids)
    : { data: [] as Array<{ id: string; name: string | null; email: string | null }> };
  const porId = new Map((personas ?? []).map((p) => [p.id, p]));

  // Los outfits de quienes me compartieron, con mi reacción.
  const deIds = (aMi.data ?? []).map((f) => f.de_user_id);
  const { data: suyos } = deIds.length
    ? await sb.from("outfits").select("*").in("user_id", deIds).order("created_at", { ascending: false })
    : { data: [] as any[] };
  const suyosIds = (suyos ?? []).map((o: any) => o.id);
  const { data: misReacciones } = suyosIds.length
    ? await sb.from("reacciones_outfit").select("outfit_id, reaccion").eq("user_id", yo.id).in("outfit_id", suyosIds)
    : { data: [] as Array<{ outfit_id: string; reaccion: string }> };
  const miReaccion = new Map((misReacciones ?? []).map((r) => [r.outfit_id, r.reaccion]));

  // Sus prendas con corazón (las que siguen activas).
  const { data: susPrendas } = deIds.length
    ? await sb
        .from("seguimientos")
        .select("user_id, url, titulo, tienda, imagen, precio_ultimo, precio_inicial")
        .in("user_id", deIds)
        .eq("activo", true)
        .order("created_at", { ascending: false })
    : { data: [] as any[] };

  // Mis outfits y prendas, para escoger qué compartir.
  const { data: misPrendas } = await sb
    .from("seguimientos")
    .select("url, titulo, tienda, imagen")
    .eq("user_id", yo.id)
    .eq("activo", true)
    .order("created_at", { ascending: false });

  // Cuántas me gusta / no me gusta tienen MIS outfits.
  const { data: misOutfits } = await sb.from("outfits").select("id").eq("user_id", yo.id);
  const misIds = (misOutfits ?? []).map((o) => o.id);
  const { data: recibidas } = misIds.length
    ? await sb.from("reacciones_outfit").select("outfit_id, reaccion").in("outfit_id", misIds)
    : { data: [] as Array<{ outfit_id: string; reaccion: string }> };
  const reacciones: Record<string, { si: number; no: number }> = {};
  for (const r of recibidas ?? []) {
    const c = (reacciones[r.outfit_id] ??= { si: 0, no: 0 });
    if (r.reaccion === "si") c.si++;
    else c.no++;
  }

  return NextResponse.json(
    {
      conCuenta: true,
      listo: true,
      // false: falta la segunda migración (solo se puede compartir todo).
      escoger: mios.escoger,
      misPrendas: misPrendas ?? [],
      yoComparto: (mios.data ?? []).map((f) => {
        const p = porId.get(f.para_user_id);
        return {
          id: f.para_user_id,
          nombre: p ? nombreDe(p) : "Alguien",
          email: p?.email ?? null,
          todo: f.todo,
          outfitIds: f.outfit_ids ?? [],
          prendas: f.prendas ?? [],
        };
      }),
      conmigo: (aMi.data ?? []).map((f) => {
        const p = porId.get(f.de_user_id);
        const outfitIds = new Set(f.outfit_ids ?? []);
        const urls = new Set(f.prendas ?? []);
        return {
          id: f.de_user_id,
          nombre: p ? nombreDe(p) : "Alguien",
          outfits: (suyos ?? [])
            .filter((o: any) => o.user_id === f.de_user_id && (f.todo || outfitIds.has(o.id)))
            .map((o: any) => ({ ...o, miReaccion: miReaccion.get(o.id) ?? null })),
          prendas: ((susPrendas ?? []) as Array<Prenda & { user_id: string }>)
            .filter((s) => s.user_id === f.de_user_id && (f.todo || urls.has(s.url)) && esEnlaceWeb(s.url))
            .map(({ user_id: _u, ...s }) => ({ ...s, imagen: esEnlaceWeb(s.imagen) ? s.imagen : null })),
        };
      }),
      reacciones,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(req: Request) {
  const yo = await conCuenta(req);
  if (!yo) return NextResponse.json({ error: "Entra con tu correo para compartir tus outfits." }, { status: 401 });
  const body = await req.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "Escribe un correo válido." }, { status: 400 });
  }
  if (email === yo.email?.toLowerCase()) {
    return NextResponse.json({ error: "Ese es tu propio correo." }, { status: 400 });
  }
  const sb = supabaseAdmin();
  // Igualdad exacta, no ilike: con ilike, "%" y "_" en el correo eran
  // comodines, y probando "j%@gmail.com" se podía dar con la cuenta de
  // otra persona y ver su correo completo en la respuesta. Los correos se
  // guardan en minúscula (normalizarCorreo en lib/sesion.ts).
  const { data: otra } = await sb.from("users").select("id, name, email").eq("email", email).maybeSingle();
  if (!otra) {
    return NextResponse.json(
      { error: "Esa persona todavía no tiene cuenta en LoleardLola. Invítala a crearla con ese correo y vuelve a intentarlo." },
      { status: 404 }
    );
  }
  // Todo, o lo que escogió (outfits suyos y prendas suyas con corazón).
  const todo = body?.todo !== false;
  const lista = (x: unknown) => (Array.isArray(x) ? x.filter((v): v is string => typeof v === "string").slice(0, 300) : []);
  let outfitIds: string[] = [];
  let prendas: string[] = [];
  if (!todo) {
    const [o, s] = await Promise.all([
      sb.from("outfits").select("id").eq("user_id", yo.id).in("id", lista(body?.outfitIds).length ? lista(body?.outfitIds) : ["00000000-0000-0000-0000-000000000000"]),
      sb.from("seguimientos").select("url").eq("user_id", yo.id).eq("activo", true).in("url", lista(body?.prendas).length ? lista(body?.prendas) : [""]),
    ]);
    outfitIds = (o.data ?? []).map((x) => x.id);
    prendas = (s.data ?? []).map((x) => x.url);
    if (outfitIds.length + prendas.length === 0) {
      return NextResponse.json({ error: "Escoge al menos un outfit o una prenda." }, { status: 400 });
    }
  }
  let { error } = await sb
    .from("outfits_compartidos")
    .upsert({ de_user_id: yo.id, para_user_id: otra.id, todo, outfit_ids: outfitIds, prendas }, { onConflict: "de_user_id,para_user_id" });
  if (faltaColumna(error)) {
    if (!todo) return NextResponse.json({ error: "Escoger qué compartir estará listo muy pronto. Por ahora puedes compartir todo." }, { status: 503 });
    ({ error } = await sb
      .from("outfits_compartidos")
      .upsert({ de_user_id: yo.id, para_user_id: otra.id }, { onConflict: "de_user_id,para_user_id" }));
  }
  if (faltaTabla(error)) return NextResponse.json({ error: SIN_TABLAS }, { status: 503 });
  if (error) return NextResponse.json({ error: "No pudimos compartir. Intenta de nuevo." }, { status: 500 });
  registrar("outfits_compartidos", contextoDe(req, yo.id), { todo, outfits: outfitIds.length, prendas: prendas.length });
  return NextResponse.json({ ok: true, persona: { id: otra.id, nombre: nombreDe(otra), email: otra.email } });
}

export async function DELETE(req: Request) {
  const yo = await conCuenta(req);
  if (!yo) return NextResponse.json({ error: "Entra con tu correo." }, { status: 401 });
  const para = new URL(req.url).searchParams.get("para") ?? "";
  if (!para) return NextResponse.json({ error: "Falta la persona." }, { status: 400 });
  await supabaseAdmin().from("outfits_compartidos").delete().eq("de_user_id", yo.id).eq("para_user_id", para);
  return NextResponse.json({ ok: true });
}

export async function PATCH(req: Request) {
  const yo = await conCuenta(req);
  if (!yo) return NextResponse.json({ error: "Entra con tu correo." }, { status: 401 });
  const body = await req.json().catch(() => null);
  const outfitId = typeof body?.outfitId === "string" ? body.outfitId : "";
  const reaccion = body?.reaccion === "si" || body?.reaccion === "no" ? body.reaccion : null;
  if (!outfitId) return NextResponse.json({ error: "Falta el outfit." }, { status: 400 });

  const sb = supabaseAdmin();
  // Solo se reacciona a outfits que de verdad le compartieron.
  const { data: outfit } = await sb.from("outfits").select("id, user_id").eq("id", outfitId).maybeSingle();
  if (!outfit?.user_id) return NextResponse.json({ error: "No encontramos ese outfit." }, { status: 404 });
  const { data: filas } = await leer<Fila>(
    (c) => sb.from("outfits_compartidos").select(conCols("de_user_id")(c)).eq("de_user_id", outfit.user_id).eq("para_user_id", yo.id) as any
  );
  const permiso = filas?.[0];
  if (!permiso || !(permiso.todo || (permiso.outfit_ids ?? []).includes(outfitId))) return NextResponse.json({ error: "Ese outfit no está compartido contigo." }, { status: 403 });

  const { error } = reaccion
    ? await sb.from("reacciones_outfit").upsert({ outfit_id: outfitId, user_id: yo.id, reaccion }, { onConflict: "outfit_id,user_id" })
    : await sb.from("reacciones_outfit").delete().eq("outfit_id", outfitId).eq("user_id", yo.id);
  if (error) return NextResponse.json({ error: "No pudimos guardar tu reacción." }, { status: 500 });
  if (reaccion) registrar("outfit_reaccion", contextoDe(req, yo.id), { reaccion });
  return NextResponse.json({ ok: true });
}
