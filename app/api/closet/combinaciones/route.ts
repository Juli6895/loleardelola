import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { usuarioActual } from "@/lib/sesion";
import { puedeVerCombinaciones } from "@/lib/limites";
import { outfitConFotos } from "@/lib/combinaciones";
import { COLUMNAS_PERFIL, datosDesdeFila } from "@/lib/manual-estilo";
import { gustosDe } from "@/lib/gustos";
import { votosDe } from "@/lib/estilo-propio";
import { contextoDe, registrar } from "@/lib/eventos";
import type { ClosetCategory } from "@/types";
import { cargarComerciosAdmin } from "@/lib/comercios-admin";

// POST /api/closet/combinaciones  { itemId }
//
// Arma UN outfit alrededor de una prenda puntual del clóset, pensado
// para lo que la usuaria dijo en su perfil que quiere proyectar, y
// busca lo que le falta en el catálogo real de las tiendas. Sin
// membresía tiene un total gratis (ver combinacionesClosetGratis en
// lib/planes.ts); con membresía, sin tope a la vista.
export async function POST(req: Request) {
  await cargarComerciosAdmin();
  const usuario = await usuarioActual(req);
  if (!usuario) {
    return NextResponse.json({ error: "No pudimos identificarte." }, { status: 400 });
  }

  const body = await req.json().catch(() => null);
  const itemId = typeof body?.itemId === "string" ? body.itemId : null;
  if (!itemId) {
    return NextResponse.json({ error: "Falta la prenda." }, { status: 400 });
  }

  const sb = supabaseAdmin();
  const { data: item } = await sb
    .from("closet_items")
    .select("id, user_id, category, color, tags, label, image_url")
    .eq("id", itemId)
    .maybeSingle();

  if (!item || item.user_id !== usuario.id) {
    return NextResponse.json({ error: "No encontramos esa prenda." }, { status: 404 });
  }

  const permiso = await puedeVerCombinaciones(req, usuario, itemId);
  if (!permiso.permitido) {
    registrar("tope_alcanzado", contextoDe(req, usuario.id), { recurso: "combinaciones", plan: usuario.plan });
    return NextResponse.json(
      { error: permiso.mensaje, destrabaCon: permiso.destrabaCon, limite: true },
      { status: 402 }
    );
  }

  const { data: fila } = await sb
    .from("users")
    .select(COLUMNAS_PERFIL)
    .eq("id", usuario.id)
    .maybeSingle();
  // Sus me gusta y no me gusta de combinaciones anteriores (lib/estilo-propio.ts).
  const votos = await votosDe(usuario.id);
  const noLeGustaron = votos.filter((v) => v.voto === "no");
  const perfil = {
    ...datosDesdeFila(fila ?? {}),
    gustos: await gustosDe(usuario.id),
    rechazos: noLeGustaron.slice(0, 15).map((v) => v.titulo).filter(Boolean),
  };
  // Aparte: si la migración de marcas no se ha corrido, la columna no
  // existe y no debe tumbar la consulta del perfil.
  const { data: filaMarcas } = await sb
    .from("users")
    .select("marcas_favoritas")
    .eq("id", usuario.id)
    .maybeSingle();
  const marcasFavoritas = Array.isArray(filaMarcas?.marcas_favoritas)
    ? (filaMarcas.marcas_favoritas as unknown[]).filter((d): d is string => typeof d === "string")
    : [];

  try {
    const outfit = await outfitConFotos(
      {
        categoria: item.category as ClosetCategory,
        color: item.color,
        tags: item.tags ?? [],
        label: item.label ?? null,
        foto: item.image_url ?? null,
      },
      perfil,
      marcasFavoritas,
      new Set(noLeGustaron.map((v) => v.url))
    );
    registrar("combinacion_buscada", contextoDe(req, usuario.id), {
      categoria: item.category,
      proyeccion: perfil.proyeccion,
    });
    return NextResponse.json({
      outfit,
      // Sin esto el outfit sale "genérico": la pantalla invita a
      // completar el perfil para que se arme a su medida.
      perfilIncompleto: !perfil.proyeccion || !perfil.personalidad,
    });
  } catch (e) {
    console.error("[api/closet/combinaciones] falló:", e);
    registrar("combinacion_error", contextoDe(req, usuario.id));
    return NextResponse.json(
      { error: "No pudimos buscar combinaciones. Intenta en un momento." },
      { status: 500 }
    );
  }
}
