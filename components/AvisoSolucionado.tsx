"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { fetchConDispositivo } from "@/lib/device-id";

// =====================================================================
// "Ya está solucionado" (diciembre de 2026, pedido de Juliana). Cuando a
// alguien le falló algo y Juliana lo marca como arreglado en
// Administración → Errores (app/api/admin/errores), le sale esta tarjeta
// la próxima vez que entre, aunque no tenga correo ni avisos al celular.
// Se pregunta una vez por visita; sale hasta que la cierre o toque
// Continuar.
// =====================================================================

type Aviso = { clave: string; servicio: string; ruta: string };

const LLAVE_VISITA = "solucionado_revisado";
const SIN_AVISO = ["/admin"];

export default function AvisoSolucionado() {
  const ruta = usePathname();
  const [aviso, setAviso] = useState<Aviso | null>(null);

  useEffect(() => {
    try {
      if (sessionStorage.getItem(LLAVE_VISITA)) return;
      sessionStorage.setItem(LLAVE_VISITA, "1");
    } catch {}
    fetchConDispositivo("/api/avisos-solucionados")
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => j?.aviso && setAviso(j.aviso))
      .catch(() => {});
  }, []);

  if (!aviso || SIN_AVISO.some((r) => ruta?.startsWith(r))) return null;

  const visto = () => {
    fetchConDispositivo("/api/avisos-solucionados", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clave: aviso.clave }),
    }).catch(() => {});
    setAviso(null);
  };

  return (
    <div
      role="status"
      className="fixed inset-x-3 bottom-20 z-40 mx-auto max-w-sm animate-[aparecer_.4s_ease-out] rounded-2xl border border-rosa-200 bg-white/95 p-4 pr-10 text-sm text-noche/75 shadow-suave backdrop-blur sm:inset-x-auto md:bottom-5 sm:left-5"
    >
      <p className="font-display text-base text-noche">Ya está solucionado</p>
      <p className="mt-1">
        Hace poco algo no te funcionó en {aviso.servicio}. Ya lo arreglamos: puedes continuar, todo funciona. Gracias por
        tu paciencia.
      </p>
      <Link
        href={aviso.ruta}
        onClick={visto}
        className="mt-3 inline-block rounded-full bg-noche px-4 py-2 text-xs font-medium text-white transition hover:bg-rosa-500"
      >
        Continuar
      </Link>
      <button
        type="button"
        onClick={visto}
        aria-label="Cerrar"
        className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full text-noche/40 transition hover:bg-rosa-50 hover:text-noche"
      >
        ×
      </button>
    </div>
  );
}
