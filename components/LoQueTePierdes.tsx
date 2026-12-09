"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { anotar } from "@/lib/use-evento";
import { useUsuario } from "@/lib/use-usuario";
import { TOPES } from "@/lib/planes";

// =====================================================================
// Lo que se pierde quien no se ha inscrito (diciembre de 2026, pedido de
// Juliana). A quien no tiene cuenta le sale, después de un rato en la
// app, una tarjeta con UNA cosa que gana creando su cuenta gratis, y el
// botón para crearla (vuelve a la misma página después).
//   - solo sin cuenta, y nunca en Entrar, Membresía ni Administración;
//   - a los 40 segundos de estar en la app, no al entrar;
//   - una por visita y como mucho una al día;
//   - la visita en que sale no sale el consejo de abajo (Acompanante), ni
//     al revés;
//   - se cierra con la X o sola a los 20 segundos;
//   - van rotando, como los consejos.
// =====================================================================

type Aviso = { id: string; titulo: string; texto: string };

const AVISOS: Aviso[] = [
  {
    id: "rebajas",
    titulo: "Te estás perdiendo las rebajas",
    texto: "Con tu cuenta gratis le das corazón a una prenda y te avisamos al celular cuando baje de precio.",
  },
  {
    id: "outfits",
    titulo: "Tus outfits se pueden perder",
    texto: `Sin cuenta no puedes guardar los outfits que buscas. Créala gratis y guarda hasta ${TOPES.gratis.outfits ?? 3}.`,
  },
  {
    id: "aparatos",
    titulo: "Lo tuyo, en cualquier aparato",
    texto: "Con tu cuenta tu clóset, tu perfil y tus favoritas te siguen al celular y al computador.",
  },
];

const SIN_AVISO = ["/entrar", "/membresia", "/admin", "/terminos", "/privacy"];
const ESPERA_MS = 40_000;
const VISIBLE_MS = 20_000;
const CADA_MS = 24 * 3600_000;
const LLAVE_ULTIMO = "perdiendo_ultimo_at";
const LLAVE_VISTOS = "perdiendo_vistos";
// La misma visita que el consejo de abajo (components/Acompanante.tsx).
export const LLAVE_VISITA_PERDIENDO = "perdiendo_esta_visita";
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

function siguiente(): Aviso {
  let vistos: string[] = [];
  try {
    vistos = JSON.parse(leer(LLAVE_VISTOS, localStorage) ?? "[]");
  } catch {}
  const pendientes = AVISOS.filter((a) => !vistos.includes(a.id));
  const aviso = pendientes[0] ?? AVISOS[0];
  guardar(LLAVE_VISTOS, JSON.stringify(pendientes.length > 0 ? [...vistos, aviso.id] : [aviso.id]), localStorage);
  return aviso;
}

const fuera = (ruta: string) => SIN_AVISO.some((r) => ruta === r || ruta.startsWith(r + "/"));

export default function LoQueTePierdes() {
  const ruta = usePathname();
  const { usuario, cargando } = useUsuario();
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const sinCuenta = !cargando && !usuario?.email;

  // Un solo reloj desde que abre la app (no se reinicia al cambiar de página).
  useEffect(() => {
    if (!sinCuenta) return;
    if (leer(LLAVE_VISITA_PERDIENDO, sessionStorage) || leer(LLAVE_VISITA_CONSEJO, sessionStorage)) return;
    const ultimo = Number(leer(LLAVE_ULTIMO, localStorage) ?? 0);
    if (Date.now() - ultimo < CADA_MS) return;

    const t = setTimeout(() => {
      if (fuera(window.location.pathname)) return;
      if (leer(LLAVE_VISITA_CONSEJO, sessionStorage)) return;
      if (document.querySelector("[data-instalar-app]")) return;
      const a = siguiente();
      guardar(LLAVE_VISITA_PERDIENDO, "1", sessionStorage);
      guardar(LLAVE_ULTIMO, String(Date.now()), localStorage);
      setAviso(a);
      anotar("perdiendo_visto", { aviso: a.id });
    }, ESPERA_MS);
    return () => clearTimeout(t);
  }, [sinCuenta]);

  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(null), VISIBLE_MS);
    return () => clearTimeout(t);
  }, [aviso]);

  // En Entrar y las demás páginas de la lista no se queda.
  useEffect(() => {
    if (fuera(ruta)) setAviso(null);
  }, [ruta]);

  if (!aviso || !sinCuenta) return null;

  return (
    <div
      role="status"
      className="fixed inset-x-3 bottom-20 z-30 mx-auto max-w-sm animate-[aparecer_.4s_ease-out] rounded-2xl border border-rosa-200 bg-white/95 p-4 pr-10 text-sm text-noche/75 shadow-suave backdrop-blur sm:inset-x-auto md:bottom-5 sm:left-5"
    >
      <p className="font-display text-base text-noche">{aviso.titulo}</p>
      <p className="mt-1">{aviso.texto}</p>
      <Link
        href={`/entrar?volver=${encodeURIComponent(ruta || "/")}`}
        onClick={() => {
          anotar("perdiendo_clic", { aviso: aviso.id });
          setAviso(null);
        }}
        className="mt-3 inline-block rounded-full bg-noche px-4 py-2 text-xs font-medium text-white transition hover:bg-rosa-500"
      >
        Crear mi cuenta gratis
      </Link>
      <button
        type="button"
        onClick={() => setAviso(null)}
        aria-label="Cerrar"
        className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full text-noche/40 transition hover:bg-rosa-50 hover:text-noche"
      >
        ×
      </button>
    </div>
  );
}
