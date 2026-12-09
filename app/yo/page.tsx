"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { comoSeLlama, useUsuario } from "@/lib/use-usuario";
import { esAdmin } from "@/lib/admin-correos";
import { SECCIONES_YO } from "@/lib/secciones";
import { anotar } from "@/lib/use-evento";

// =====================================================================
// "Yo" (Fase 1 de la propuesta de experiencia, diciembre de 2026): lo de
// su cuenta en un solo lugar, en el orden de la ruta de estilo. Antes
// eran cinco pestañas sueltas arriba.
// =====================================================================
export default function YoPage() {
  const { usuario, recargar } = useUsuario();
  const router = useRouter();
  const dentro = !!usuario?.conSesion;
  const nombre = comoSeLlama(usuario);

  async function salir() {
    await fetch("/api/auth/salir", { method: "POST" });
    await recargar();
    router.push("/");
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="font-display text-4xl text-noche">{dentro ? `Hola, ${nombre}` : "Tu espacio"}</h1>
        <p className="mt-1 text-noche/60">
          {dentro ? "Todo lo tuyo, en orden." : "Entra para guardar tu perfil, tu manual y tus favoritas."}
        </p>
        {!dentro && (
          <Link href="/entrar" className="mt-4 inline-block rounded-full bg-noche px-6 py-3 text-sm font-semibold text-white transition hover:bg-rosa-500">
            Entrar o crear mi cuenta
          </Link>
        )}
      </div>

      <ul className="space-y-3">
        {SECCIONES_YO.map((s) => (
          <li key={s.href}>
            <Link
              href={s.href}
              onClick={() => anotar("servicio_clic", { servicio: s.nombre, desde: "yo" })}
              className="group flex items-center justify-between gap-4 rounded-2xl border border-rosa-100 bg-white px-5 py-4 transition hover:border-rosa-300 hover:shadow-sm"
            >
              <span>
                <span className="flex items-center gap-2 text-lg font-semibold text-noche group-hover:text-rosa-600">
                  {s.nombre}
                  {s.etiqueta && (
                    <span className="rounded-full bg-noche px-2 py-0.5 text-[10px] font-semibold text-white">{s.etiqueta}</span>
                  )}
                </span>
                <span className="block text-sm text-noche/60">{s.texto}</span>
              </span>
              <span aria-hidden className="text-xl text-noche/30 group-hover:text-rosa-500">→</span>
            </Link>
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap gap-x-5 gap-y-2 border-t border-rosa-100 pt-4 text-sm">
        <Link href="/tendencias" className="text-noche/60 hover:text-rosa-600">Tendencias</Link>
        <Link href="/preguntas" className="text-noche/60 hover:text-rosa-600">Preguntas</Link>
        {dentro && esAdmin(usuario?.email) && (
          <Link href="/admin" className="text-noche/60 hover:text-rosa-600">Admin</Link>
        )}
        {dentro && (
          <button type="button" onClick={salir} className="text-noche/40 underline hover:text-rosa-600">
            Salir
          </button>
        )}
      </div>
    </div>
  );
}
