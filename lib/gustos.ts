import { supabaseAdmin } from "./supabase";
import { votosDe } from "./estilo-propio";

// =====================================================================
// Lo que le ha gustado en la app (diciembre de 2026, pedido de Juliana)
// =====================================================================
// Las prendas a las que les dio corazón y las que tocó para ir a la
// tienda. El manual y las combinaciones del clóset las reciben como una
// pista de su gusto (colores, cortes, telas que se repiten): su perfil
// sigue mandando. Solo los nombres de las prendas, nada más de ella.
// =====================================================================

const MAX = 20;
const DIAS_CLICS = 90;

export async function gustosDe(userId: string): Promise<string[]> {
  const sb = supabaseAdmin();
  const desde = new Date(Date.now() - DIAS_CLICS * 86400_000).toISOString();
  const [meGusta, clics, asesora] = await Promise.all([
    sb
      .from("seguimientos")
      .select("titulo")
      .eq("user_id", userId)
      .eq("activo", true)
      .order("created_at", { ascending: false })
      .limit(MAX),
    sb
      .from("eventos")
      .select("props")
      .eq("user_id", userId)
      .eq("nombre", "comercio_clic")
      .gte("created_at", desde)
      .order("created_at", { ascending: false })
      .limit(60),
    // Lo que le contó a la asesora (app/api/asesora): lo último.
    sb
      .from("eventos")
      .select("props")
      .eq("user_id", userId)
      .eq("nombre", "asesora_terminada")
      .order("created_at", { ascending: false })
      .limit(1),
  ]);
  const contado = asesora.data?.[0]?.props?.gustos;

  // Lo que le gustó en las combinaciones va primero: es lo más claro.
  const votos = await votosDe(userId);
  const nombres = [
    ...(typeof contado === "string" && contado.trim() ? [`${contado.trim()} (se lo contó a la asesora)`] : []),
    ...votos.filter((v) => v.voto === "si" && v.titulo).map((v) => `${v.titulo} (le gustó)`),
    ...(meGusta.data ?? []).map((s: any) => `${s.titulo} (le dio corazón)`),
    ...(clics.data ?? []).map((e: any) => e?.props?.prenda).filter((p: unknown): p is string => typeof p === "string" && p.trim().length > 2),
  ];
  const vistos = new Set<string>();
  const lista: string[] = [];
  for (const n of nombres) {
    const limpio = n.replace(/\s+/g, " ").trim().slice(0, n.endsWith("(se lo contó a la asesora)") ? 650 : 120);
    const clave = limpio.toLowerCase().replace(/ \((le dio corazón|le gustó)\)$/, "");
    if (vistos.has(clave)) continue;
    vistos.add(clave);
    lista.push(limpio);
    if (lista.length >= MAX) break;
  }
  return lista;
}
