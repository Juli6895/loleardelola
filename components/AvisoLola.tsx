"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { anotar } from "@/lib/use-evento";
import { useUsuario } from "@/lib/use-usuario";

// =====================================================================
// Aviso emergente que sugiere hablar con Lola, la asesora virtual
// (diciembre de 2026, pedido de Juliana).
//   - solo con cuenta (a quien no tiene, le sale components/LoQueTePierdes);
//   - nunca en Mi perfil (ahí está Lola), Entrar, Membresía ni Administración;
//   - a los 20 segundos de estar en la app, como mucho cada 3 días, y ya
//     no sale cuando empezó a hablar con Lola;
//   - la visita en que sale no sale el consejo de abajo (Acompanante);
//   - se cierra con la X o sola a los 20 segundos.
// =====================================================================

const SIN_AVISO = ["/mi-perfil", "/entrar", "/membresia", "/admin", "/terminos", "/privacy"];
const ESPERA_MS = 20_000;
const VISIBLE_MS = 20_000;
const CADA_MS = 3 * 24 * 3600_000;
const LLAVE_ULTIMO = "aviso_lola_ultimo_at";
// La conversación con Lola (components/AsesoraChat.tsx).
const LLAVE_CONVERSACION = "loleardelola:lola";
export const LLAVE_VISITA_LOLA = "lola_esta_visita";
const LLAVE_VISITA_CONSEJO = "consejo_esta_visita";

function leer(llave: string, donde: Storage): string | null {
  try {
    return donde.getItem(llave);
  } catch {
    return null;
  }
}

function guardar(llave: string, valor: string, donde: Storage) {
  try {
    donde.setItem(llave, valor);
  } catch {}
}

function yaHablaConLola(): boolean {
  try {
    const g = JSON.parse(leer(LLAVE_CONVERSACION, localStorage) ?? "null");
    return Array.isArray(g?.mensajes) && g.mensajes.length > 1;
  } catch {
    return false;
  }
}

const fuera = (ruta: string) => SIN_AVISO.some((r) => ruta === r || ruta.startsWith(r + "/"));

export default function AvisoLola() {
  const ruta = usePathname();
  const { usuario, cargando } = useUsuario();
  const [visible, setVisible] = useState(false);
  const conCuenta = !cargando && !!usuario?.email;
  const conMembresia = usuario?.plan === "membresia";

  // Un solo reloj desde que abre la app (no se reinicia al cambiar de página).
  useEffect(() => {
    if (!conCuenta) return;
    if (leer(LLAVE_VISITA_LOLA, sessionStorage) || leer(LLAVE_VISITA_CONSEJO, sessionStorage)) return;
    if (yaHablaConLola()) return;
    const ultimo = Number(leer(LLAVE_ULTIMO, localStorage) ?? 0);
    if (Date.now() - ultimo < CADA_MS) return;

    const t = setTimeout(() => {
      if (fuera(window.location.pathname)) return;
      if (leer(LLAVE_VISITA_CONSEJO, sessionStorage)) return;
      if (document.querySelector("[data-instalar-app]")) return;
      guardar(LLAVE_VISITA_LOLA, "1", sessionStorage);
      guardar(LLAVE_ULTIMO, String(Date.now()), localStorage);
      setVisible(true);
      anotar("aviso_lola_visto", { conMembresia });
    }, ESPERA_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conCuenta]);

  useEffect(() => {
    if (!visible) return;
    const t = setTimeout(() => setVisible(false), VISIBLE_MS);
    return () => clearTimeout(t);
  }, [visible]);

  useEffect(() => {
    if (fuera(ruta)) setVisible(false);
  }, [ruta]);

  if (!visible || !conCuenta) return null;

  return (
    <div
      role="status"
      className="fixed inset-x-3 bottom-3 z-30 mx-auto flex max-w-sm animate-[aparecer_.4s_ease-out] gap-3 rounded-2xl border border-rosa-200 bg-white/95 p-4 pr-10 text-sm text-noche/75 shadow-suave backdrop-blur sm:inset-x-auto sm:bottom-5 sm:left-5"
    >
      <span
        aria-hidden
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-noche font-display text-lg text-white"
      >
        L
      </span>
      <div>
        <p className="font-display text-base text-noche">¿Hablamos? Soy Lola</p>
        <p className="mt-1">
          Tu asesora virtual: te pregunto lo que necesitas, me acuerdo de ti y te digo qué ponerte con prendas que
          están hoy en las tiendas.
          {!conMembresia && " Me activas con la membresía."}
        </p>
        <Link
          href="/mi-perfil#lola"
          onClick={() => {
            anotar("aviso_lola_clic", { conMembresia });
            setVisible(false);
          }}
          className="mt-3 inline-block rounded-full bg-rosa-500 px-4 py-2 text-xs font-medium text-white transition hover:bg-noche"
        >
          Hablar con Lola
        </Link>
      </div>
      <button
        type="button"
        onClick={() => setVisible(false)}
        aria-label="Cerrar"
        className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full text-noche/40 transition hover:bg-rosa-50 hover:text-noche"
      >
        ×
      </button>
    </div>
  );
}
