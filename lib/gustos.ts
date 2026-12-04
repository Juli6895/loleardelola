import { supabaseAdmin } from "./supabase";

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
  const [meGusta, clics] = await Promise.all([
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
  ]);

  const nombres = [
    ...(meGusta.data ?? []).map((s: any) => `${s.titulo} (le dio corazón)`),
    ...(clics.data ?? []).map((e: any) => e?.props?.prenda).filter((p: unknown): p is string => typeof p === "string" && p.trim().length > 2),
  ];
  const vistos = new Set<string>();
  const lista: string[] = [];
  for (const n of nombres) {
    const limpio = n.replace(/\s+/g, " ").trim().slice(0, 120);
    const clave = limpio.toLowerCase().replace(/ \(le dio corazón\)$/, "");
    if (vistos.has(clave)) continue;
    vistos.add(clave);
    lista.push(limpio);
    if (lista.length >= MAX) break;
  }
  return lista;
}
