"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useUsuario } from "@/lib/use-usuario";
import { anotar } from "@/lib/use-evento";
import { HREF_MIS_MARCAS } from "@/lib/secciones";

// =====================================================================
// La franja de arriba, con mensajes que van pasando (diciembre de 2026,
// pedido de Juliana). Cada uno lleva a su sección. En temporada (de
// diciembre al 6 de enero) lleva detalles navideños muy sutiles, con los
// colores de la marca: copitos de nieve y una estrellita en rosa.
// =====================================================================

// "Mis marcas favoritas" no es una página: la barra abre su lista
// (components/Navbar.tsx escucha este evento).
export const ABRIR_MARCAS = "loleardelola:abrir-marcas";

// corto: en celular, para que quepa en una línea y la franja no salte.
type Mensaje = { id: string; texto: string; corto?: string; href?: string; accion?: "marcas"; soloSinCuenta?: boolean };

const MENSAJES: Mensaje[] = [
  { id: "registro", texto: "Regístrate y descubre más funcionalidades", href: "/entrar", soloSinCuenta: true },
  { id: "colorimetria", texto: "Consulta tu colorimetría", href: "/mi-perfil" },
  { id: "corazon", texto: "Guarda con corazón tus prendas favoritas y consúltalas aquí", corto: "Guarda tus favoritas con corazón y míralas aquí", href: "/mis-outfits" },
  { id: "marcas", texto: "Selecciona tus marcas favoritas", accion: "marcas" },
  { id: "filtros", texto: "Personaliza tu búsqueda con los filtros", href: HREF_MIS_MARCAS },
  { id: "tendencias", texto: "Consulta las tendencias 2027", href: "/tendencias" },
  { id: "buscar", texto: "Busca esa prenda que te enamoró", href: "/buscar" },
  { id: "closet", texto: "Sube prendas de tu clóset y combínalas", href: "/mi-closet" },
];

const CADA_MS = 5000;

function esTemporadaNavidena(hoy = new Date()): boolean {
  return hoy.getMonth() === 11 || (hoy.getMonth() === 0 && hoy.getDate() <= 6);
}

/** Un copito de nieve pequeño, de líneas finas. */
function Copo({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={`h-3 w-3 shrink-0 ${className}`} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
      <path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7" />
      <path d="M9.5 3.8L12 5.5l2.5-1.7M9.5 20.2L12 18.5l2.5 1.7" />
    </svg>
  );
}

/** Una estrellita de cuatro puntas. */
function Estrella({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={`h-3 w-3 shrink-0 ${className}`} fill="currentColor">
      <path d="M12 1.5c.5 5.3 2.7 7.6 8.5 10.5-5.8 2.9-8 5.2-8.5 10.5-.5-5.3-2.7-7.6-8.5-10.5C9.3 9.1 11.5 6.8 12 1.5z" />
    </svg>
  );
}

export default function BannerNavidad() {
  const pathname = usePathname();
  const { usuario } = useUsuario();
  const conCuenta = !!usuario?.conSesion;
  const mensajes = MENSAJES.filter((m) => !(m.soloSinCuenta && conCuenta));
  const [i, setI] = useState(0);
  const [pausado, setPausado] = useState(false);
  // La fecha se mira en el navegador (el servidor puede estar en otro día).
  const [navidad, setNavidad] = useState(false);
  useEffect(() => setNavidad(esTemporadaNavidena()), []);

  useEffect(() => {
    if (pausado) return;
    const t = setInterval(() => setI((x) => x + 1), CADA_MS);
    return () => clearInterval(t);
  }, [pausado]);

  if (pathname?.startsWith("/admin")) return null;
  const m = mensajes[i % mensajes.length];

  const alTocar = () => {
    anotar("banner_clic", { mensaje: m.id });
    if (m.accion === "marcas") {
      window.scrollTo({ top: 0, behavior: "smooth" });
      window.dispatchEvent(new Event(ABRIR_MARCAS));
    }
  };

  const contenido = (
    <span key={m.id} className="animate-banner inline-flex items-center gap-2">
      {navidad && <Estrella className="text-rosa-400" />}
      <span className="sm:hidden">{m.corto ?? m.texto}</span>
      <span className="hidden sm:inline">{m.texto}</span>
      <span aria-hidden className="text-rosa-500">→</span>
    </span>
  );

  return (
    <div
      className="relative overflow-hidden border-b border-rosa-200/70 bg-rosa-100 text-noche"
      onMouseEnter={() => setPausado(true)}
      onMouseLeave={() => setPausado(false)}
      onFocus={() => setPausado(true)}
      onBlur={() => setPausado(false)}
    >
      {navidad && (
        <>
          {/* Una guirnalda de puntitos, muy tenue, arriba de la franja. */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 h-[3px] opacity-60"
            style={{ backgroundImage: "radial-gradient(circle, #ec88a0 1px, transparent 1.5px)", backgroundSize: "14px 3px" }}
          />
          <Copo className="pointer-events-none absolute left-3 top-1/2 hidden -translate-y-1/2 text-rosa-300 sm:block" />
          <Copo className="pointer-events-none absolute left-9 top-1.5 hidden h-2 w-2 text-rosa-300/70 sm:block" />
          <Copo className="pointer-events-none absolute right-9 bottom-1.5 hidden h-2 w-2 text-rosa-300/70 sm:block" />
          <Copo className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 text-rosa-300 sm:block" />
        </>
      )}
      <div className="mx-auto flex max-w-6xl items-center justify-center px-3 py-2 sm:px-10 text-center text-xs font-medium sm:text-[13px]" aria-live="polite">
        {m.href ? (
          <Link href={m.href} onClick={alTocar} className="hover:text-rosa-600">
            {contenido}
          </Link>
        ) : (
          <button type="button" onClick={alTocar} className="hover:text-rosa-600">
            {contenido}
          </button>
        )}
      </div>
    </div>
  );
}
