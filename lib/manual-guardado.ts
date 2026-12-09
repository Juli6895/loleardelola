// El manual guardado en users.manual_md (JSON), leído igual en la página
// del manual (app/api/manual) y en Lola (lib/asesora), que trabaja desde él.
import { esAccesorio } from "./catalogo-tiendas";
import type { ManualListo } from "./manual-estilo";

/**
 * Los manuales armados antes de diciembre de 2026 pueden traer bolsos o
 * joyería: ya no se muestran (pedido de Juliana).
 */
export function sinAccesorios(m: ManualListo): ManualListo {
  const ropa = <T extends { tipo: string }>(l: T[] | undefined) => (l ?? []).filter((p) => !esAccesorio(p.tipo));
  return {
    ...m,
    outfits: (m.outfits ?? []).map((o) => ({ ...o, prendas: ropa(o.prendas) })).filter((o) => o.prendas.length > 0),
    estilo: ropa(m.estilo),
    basicos: ropa(m.basicos),
  };
}

/** Lee manual_md como el objeto estructurado. null si no hay o está mal. */
export function parsearManual(manualMd: string | null | undefined): ManualListo | null {
  if (!manualMd) return null;
  try {
    const obj = JSON.parse(manualMd);
    if (obj && typeof obj.texto === "string") return sinAccesorios(obj as ManualListo);
    return null;
  } catch {
    return null;
  }
}
