"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { comoSeLlama, useUsuario } from "@/lib/use-usuario";
import { PESTANAS, pestanaActiva } from "@/lib/secciones";

// =====================================================================
// La barra (Fase 1 de la propuesta de experiencia, diciembre de 2026):
// 4 pestañas — Promos (el inicio), Buscar, Lola y Yo. En computador van
// arriba; en el celular, abajo, al alcance del pulgar. Lo de su cuenta
// (perfil, manual, clóset, outfits, membresía, Salir) está en "Yo";
// Tendencias y Preguntas, en el pie de página; las marcas favoritas, en
// los Filtros de Promociones.
//
// Con sesión iniciada la barra de arriba pasa a fondo oscuro (noche),
// para que se note que se está "dentro" de la cuenta.
// =====================================================================

function Icono({ href, activo }: { href: string; activo: boolean }) {
  const comun = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  if (href === "/")
    return (
      <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden {...comun}>
        <path d="M3 12V4h8l9.5 9.5a1.4 1.4 0 0 1 0 2L14.5 21.5a1.4 1.4 0 0 1-2 0Z" fill={activo ? "currentColor" : "none"} fillOpacity={0.15} />
        <circle cx="7.5" cy="8" r="1.4" />
      </svg>
    );
  if (href === "/buscar")
    return (
      <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden {...comun}>
        <circle cx="11" cy="11" r="6.5" fill={activo ? "currentColor" : "none"} fillOpacity={0.15} />
        <path d="m20 20-4-4" />
      </svg>
    );
  if (href === "/yo")
    return (
      <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden {...comun}>
        <circle cx="12" cy="8" r="4" fill={activo ? "currentColor" : "none"} fillOpacity={0.15} />
        <path d="M4.5 20.5c1.3-3.6 4.2-5.5 7.5-5.5s6.2 1.9 7.5 5.5" />
      </svg>
    );
  // Lola: su inicial, como en el chat.
  return (
    <span
      aria-hidden
      className={`flex h-6 w-6 items-center justify-center rounded-full font-display text-sm ${
        activo ? "bg-rosa-500 text-white" : "border-[1.8px] border-current"
      }`}
    >
      L
    </span>
  );
}

export default function Navbar() {
  const ruta = usePathname() ?? "/";
  const activa = pestanaActiva(ruta);
  const { usuario } = useUsuario();
  const dentro = !!usuario?.conSesion;
  const nombre = comoSeLlama(usuario);

  return (
    <>
      <nav
        className={`sticky top-0 z-20 border-b backdrop-blur transition-colors ${
          dentro ? "border-noche bg-noche/95" : "border-rosa-100 bg-white/80"
        }`}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-2 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-rosa-400 text-white">
              <span className="font-display text-lg">L</span>
            </span>
            <span className={`font-display text-xl tracking-tight sm:text-2xl ${dentro ? "text-white" : "text-noche"}`}>
              LoleardLola
            </span>
          </Link>

          {/* Computador: las 4 pestañas arriba. */}
          <div className="hidden items-center gap-1 md:flex">
            {PESTANAS.map((p) => {
              const on = activa === p.href;
              return (
                <Link
                  key={p.href}
                  href={p.href}
                  aria-current={on ? "page" : undefined}
                  className={`rounded-full px-4 py-2 text-sm font-medium transition ${
                    on
                      ? dentro
                        ? "bg-white text-noche"
                        : "bg-noche text-white"
                      : dentro
                        ? "text-white/70 hover:text-rosa-300"
                        : "text-noche/70 hover:text-rosa-500"
                  }`}
                >
                  {p.nombre}
                </Link>
              );
            })}
          </div>

          {dentro ? (
            <Link href="/yo" className="flex items-center gap-2 text-sm font-medium text-white transition hover:text-rosa-300">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-rosa-300 text-xs font-semibold uppercase text-noche">
                {nombre.slice(0, 1)}
              </span>
              <span className="hidden lg:inline">{nombre}</span>
            </Link>
          ) : (
            <Link
              href="/entrar"
              className="rounded-full bg-noche px-4 py-2 text-sm font-medium text-white transition hover:bg-rosa-500"
            >
              Entrar
            </Link>
          )}
        </div>
      </nav>

      {/* Celular: las 4 pestañas abajo. */}
      <nav
        aria-label="Secciones"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-rosa-100 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-4">
          {PESTANAS.map((p) => {
            const on = activa === p.href;
            return (
              <Link
                key={p.href}
                href={p.href}
                aria-current={on ? "page" : undefined}
                className={`flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium transition ${
                  on ? "text-rosa-600" : "text-noche/55"
                }`}
              >
                <Icono href={p.href} activo={on} />
                {p.nombre}
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
