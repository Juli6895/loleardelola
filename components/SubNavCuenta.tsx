"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { SECCIONES_YO } from "@/lib/secciones";

// Las pestañas de "Yo" (Fase 1 de la propuesta de experiencia, diciembre
// de 2026): Mi perfil, Mi manual, Mi clóset, Mis outfits y Membresía,
// con la actual resaltada. Se monta en cada una de esas páginas.
export default function SubNavCuenta() {
  const pathname = usePathname();

  return (
    <div className="-mx-4 mb-6 overflow-x-auto sm:mx-0">
      <div className="flex min-w-max gap-1 border-b border-rosa-100 px-4 sm:px-0">
        <Link href="/yo" className="whitespace-nowrap border-b-2 border-transparent px-3 py-2.5 text-sm font-medium text-noche/50 hover:text-noche/80">
          ← Yo
        </Link>
        {SECCIONES_YO.map((p) => {
          const activa = pathname === p.href;
          return (
            <Link
              key={p.href}
              href={p.href}
              aria-current={activa ? "page" : undefined}
              className={`whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium transition ${
                activa ? "border-rosa-500 text-noche" : "border-transparent text-noche/50 hover:text-noche/80"
              }`}
            >
              {p.nombre}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
