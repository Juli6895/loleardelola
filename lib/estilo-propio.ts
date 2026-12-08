import { supabaseAdmin } from "./supabase";

// =====================================================================
// Su estilo propio (diciembre de 2026, pedido de Juliana)
// =====================================================================
// En las combinaciones del clóset, a cada prenda que le sugerimos le
// puede dar "me gusta" o "no me gusta". Cada voto queda como un evento
// "prenda_voto" (lib/eventos.ts), con la prenda, su tipo y su color; si
// vota dos veces la misma prenda, vale el último voto.
//
// Con eso:
//   - las combinaciones y el manual reciben lo que le gustó y lo que
//     descartó como pista de su gusto (lib/gustos.ts);
//   - lo que descartó no se le vuelve a mostrar;
//   - en Mi perfil se ve "Tu estilo propio": los colores y prendas que
//     más le gustan, y las prendas que le gustaron.
// =====================================================================

export type Voto = {
  voto: "si" | "no";
  url: string;
  titulo: string;
  tienda: string;
  imagen: string | null;
  precioCop: number | null;
  tipo: string;
  color: string;
};

const MAX_VOTOS = 300;

/** Sus votos, el más reciente primero, uno por prenda. */
export async function votosDe(userId: string): Promise<Voto[]> {
  const { data } = await supabaseAdmin()
    .from("eventos")
    .select("props")
    .eq("user_id", userId)
    .eq("nombre", "prenda_voto")
    .order("created_at", { ascending: false })
    .limit(MAX_VOTOS);
  const vistos = new Set<string>();
  const votos: Voto[] = [];
  for (const fila of data ?? []) {
    const p = (fila as { props?: Record<string, unknown> }).props ?? {};
    const url = typeof p.url === "string" ? p.url.split("?")[0] : "";
    const voto = p.voto === "si" || p.voto === "no" ? p.voto : null;
    if (!url || !voto || vistos.has(url)) continue;
    vistos.add(url);
    votos.push({
      voto,
      url,
      titulo: typeof p.titulo === "string" ? p.titulo : "",
      tienda: typeof p.tienda === "string" ? p.tienda : "",
      imagen: typeof p.imagen === "string" ? p.imagen : null,
      precioCop: typeof p.precioCop === "number" ? p.precioCop : null,
      tipo: typeof p.tipo === "string" ? p.tipo : "",
      color: typeof p.color === "string" ? p.color : "",
    });
  }
  return votos;
}

/** Los que más se repiten, con cuántas veces. */
function masRepetidos(valores: string[], cuantos: number): Array<{ nombre: string; n: number }> {
  const cuenta = new Map<string, number>();
  for (const v of valores) {
    const limpio = v.trim().toLowerCase();
    if (limpio) cuenta.set(limpio, (cuenta.get(limpio) ?? 0) + 1);
  }
  return Array.from(cuenta, ([nombre, n]) => ({ nombre, n }))
    .sort((a, b) => b.n - a.n)
    .slice(0, cuantos);
}

export type ResumenEstilo = {
  total: number;
  leGustan: Voto[];
  colores: Array<{ nombre: string; n: number }>;
  tipos: Array<{ nombre: string; n: number }>;
  // Los colores que más descarta y que no le han gustado nunca.
  coloresQueEvita: Array<{ nombre: string; n: number }>;
};

/** Lo que se ve en "Tu estilo propio" de Mi perfil. */
export function resumenEstilo(votos: Voto[]): ResumenEstilo {
  const si = votos.filter((v) => v.voto === "si");
  const no = votos.filter((v) => v.voto === "no");
  const coloresSi = new Set(si.map((v) => v.color.trim().toLowerCase()));
  return {
    total: votos.length,
    leGustan: si.slice(0, 12),
    colores: masRepetidos(si.map((v) => v.color), 5),
    tipos: masRepetidos(si.map((v) => v.tipo), 5),
    coloresQueEvita: masRepetidos(
      no.map((v) => v.color).filter((c) => !coloresSi.has(c.trim().toLowerCase())),
      3
    ).filter((c) => c.n >= 2),
  };
}
