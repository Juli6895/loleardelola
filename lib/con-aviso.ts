import { esAdmin } from "./admin-correos";
import { ME_GUSTA_GRATIS } from "./planes";

type Cuenta = { premium_until: string | null; email: string | null };
type Seguida = { id: string; user_id: string; created_at: string; users: Cuenta | Cuenta[] | null };

export function cuentaDe(s: Pick<Seguida, "users">): Cuenta | null {
  return (Array.isArray(s.users) ? s.users[0] : s.users) ?? null;
}

/**
 * De cuáles prendas con corazón se avisa si bajan: de todas, con la
 * membresía vigente (o la cuenta de administración); con cuenta gratis,
 * de las ME_GUSTA_GRATIS más recientes. Lo segundo solo se nota en quien
 * tuvo la membresía y quedó con más corazones de los que da la gratis.
 *
 * Hay que pasarle TODAS las prendas activas, no un lote: si no, el límite
 * por persona se contaría mal. Devuelve la lista en el mismo orden.
 */
export function conAviso<T extends Seguida>(lista: T[], ahora: Date): T[] {
  const van = new Set<string>();
  const gratis = new Map<string, T[]>();
  for (const s of lista) {
    const u = cuentaDe(s);
    if ((u?.premium_until && new Date(u.premium_until) > ahora) || esAdmin(u?.email)) {
      van.add(s.id);
    } else if (u?.email) {
      const suyas = gratis.get(s.user_id);
      if (suyas) suyas.push(s);
      else gratis.set(s.user_id, [s]);
    }
  }
  gratis.forEach((suyas) => {
    suyas
      .sort((a, b) => b.created_at.localeCompare(a.created_at) || a.id.localeCompare(b.id))
      .slice(0, ME_GUSTA_GRATIS)
      .forEach((s) => van.add(s.id));
  });
  return lista.filter((s) => van.has(s.id));
}
