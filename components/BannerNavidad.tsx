"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useUsuario } from "@/lib/use-usuario";
import { anotar } from "@/lib/use-evento";
import { HREF_LOLA } from "@/lib/secciones";
import { fetchConDispositivo } from "@/lib/device-id";

export { HREF_LOLA };

// =====================================================================
// El banner de arriba (diciembre de 2026, pedido de Juliana): mensajes
// que pasan de lado, uno tras otro, con una foto de la modelo de
// LoleardLola que cambia con cada mensaje (public/banner). Cada uno lleva
// a su sección. Lola, la asesora virtual, va primero y tiene además su
// botón fijo, el principal del banner. En temporada
// (de diciembre al 6 de enero) lleva una guirnalda muy sutil con bolitas
// rojas, verdes, azules y plateadas, y estrellitas plateadas.
// =====================================================================

// Antes eran 9 mensajes que rotaban (diciembre de 2026). Desde la Fase 1
// de la propuesta de experiencia es UNO: su siguiente paso en la ruta de
// estilo (Conócete → Tu manual → Lola → Compra), según lo que ya hizo.
// Se puede cerrar (vuelve en la próxima visita).

// Se deja por compatibilidad: ya nadie lo escucha.
export const ABRIR_MARCAS = "loleardelola:abrir-marcas";

type Mensaje = { id: string; texto: string; boton: string; href: string; foto: string };

const LLAVE_CERRADO = "banner_cerrado";
const PRIMERO = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** Su siguiente paso. */
function siguientePaso(conCuenta: boolean, estado: Estado | null): Mensaje {
  if (!conCuenta)
    return { id: "registro", texto: "Crea tu cuenta gratis: te avisamos cuando baje lo que te gusta", boton: "Crear mi cuenta", href: "/entrar", foto: "/banner/look-3.jpg" };
  if (estado && estado.falta.length > 0) {
    const f = estado.falta[0];
    return { id: "perfil", texto: `Te falta ${f.texto}: un minuto y te conocemos mejor`, boton: "Completar", href: `/mi-perfil#${f.ancla}`, foto: "/banner/look-5.jpg" };
  }
  if (estado && !estado.conMembresia)
    return { id: "membresia", texto: "Tu perfil está listo: activa tu manual de estilo y a Lola", boton: "Ver la membresía", href: "/membresia", foto: "/banner/look-1.jpg" };
  if (estado && estado.tieneManual === false)
    return { id: "manual", texto: "Tu manual de estilo te espera: qué te favorece y cómo combinarlo", boton: "Ver mi manual", href: "/manual", foto: "/banner/look-7.jpg" };
  return { id: "lola", texto: "Pídele a Lola tu próximo look, desde tu manual", boton: "Hablar con Lola", href: HREF_LOLA, foto: "/banner/lola.jpg" };
}

type Estado = { conMembresia: boolean; falta: Array<{ texto: string; ancla: string }>; tieneManual?: boolean };

function esTemporadaNavidena(hoy = new Date()): boolean {
  return hoy.getMonth() === 11 || (hoy.getMonth() === 0 && hoy.getDate() <= 6);
}

/** La guirnalda: un hilo plateado con bolitas de colores, muy tenue. */
function Guirnalda() {
  return (
    <svg aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-4 w-full opacity-60" preserveAspectRatio="none">
      <defs>
        <pattern id="guirnalda" width="96" height="16" patternUnits="userSpaceOnUse">
          <path d="M0 2 Q24 9 48 2 T96 2" fill="none" stroke="#c7cbd1" strokeWidth="1" />
          <circle cx="12" cy="6.5" r="2.4" fill="#c84b5b" />
          <circle cx="36" cy="6.5" r="2.4" fill="#5b8f6a" />
          <circle cx="60" cy="6.5" r="2.4" fill="#6b8cc4" />
          <circle cx="84" cy="6.5" r="2.4" fill="#c7cbd1" />
        </pattern>
      </defs>
      <rect width="100%" height="16" fill="url(#guirnalda)" />
    </svg>
  );
}

/** Una estrellita de cuatro puntas. */
function Estrella({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={`shrink-0 ${className}`} fill="currentColor">
      <path d="M12 1.5c.5 5.3 2.7 7.6 8.5 10.5-5.8 2.9-8 5.2-8.5 10.5-.5-5.3-2.7-7.6-8.5-10.5C9.3 9.1 11.5 6.8 12 1.5z" />
    </svg>
  );
}

export default function BannerNavidad() {
  const pathname = usePathname();
  const { usuario, cargando } = useUsuario();
  const conCuenta = !!usuario?.conSesion;
  const [estado, setEstado] = useState<Estado | null>(null);
  const [cerrado, setCerrado] = useState(false);
  // La fecha se mira en el navegador (el servidor puede estar en otro día).
  const [navidad, setNavidad] = useState(false);
  useEffect(() => {
    setNavidad(esTemporadaNavidena());
    try {
      setCerrado(sessionStorage.getItem(LLAVE_CERRADO) === "1");
    } catch {}
  }, []);

  // Con cuenta: qué le falta (perfil, membresía, manual).
  useEffect(() => {
    if (!conCuenta) return setEstado(null);
    let vigente = true;
    fetchConDispositivo("/api/asesora")
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => vigente && j && setEstado({ conMembresia: !!j.conMembresia, falta: Array.isArray(j.falta) ? j.falta : [], tieneManual: j.tieneManual }))
      .catch(() => {});
    return () => {
      vigente = false;
    };
    // Se vuelve a mirar al cambiar de página: puede que acabe de llenar algo.
  }, [conCuenta, pathname]);

  if (pathname?.startsWith("/admin") || cerrado || cargando) return null;
  if (conCuenta && !estado) return null;
  const m = siguientePaso(conCuenta, estado);
  // En la página del paso no se muestra (ya está ahí).
  if (pathname === m.href.split("#")[0]) return null;

  const cerrar = () => {
    setCerrado(true);
    anotar("banner_cerrado", { mensaje: m.id });
    try {
      sessionStorage.setItem(LLAVE_CERRADO, "1");
    } catch {}
  };

  return (
    <section
      aria-label="Tu siguiente paso"
      className="relative overflow-hidden border-b border-rosa-100 bg-gradient-to-r from-rosa-100 via-rosa-50 to-white text-noche"
    >
      {navidad && (
        <>
          <Guirnalda />
          <Estrella className="pointer-events-none absolute right-16 top-4 h-3 w-3 text-[#c7cbd1]" />
          <Estrella className="pointer-events-none absolute right-24 bottom-3 hidden h-2 w-2 text-[#6b8cc4]/50 sm:block" />
        </>
      )}
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 sm:gap-5 sm:px-6 lg:px-8">
        <div aria-hidden className="relative h-[72px] w-[54px] shrink-0 sm:h-[96px] sm:w-[72px]">
          <div className="absolute inset-0 rotate-[5deg] rounded-xl bg-rosa-200/70" />
          <img src={m.foto} alt="" width={72} height={96} className="absolute inset-0 h-full w-full rounded-xl object-cover object-top shadow-suave ring-2 ring-white" />
        </div>
        <p className="min-w-0 flex-1 font-display text-[15px] leading-snug sm:text-xl">{m.texto}</p>
        <Link
          href={m.href}
          onClick={() => anotar("banner_clic", { mensaje: m.id })}
          className="shrink-0 whitespace-nowrap rounded-full bg-noche px-4 py-2 text-xs font-medium text-white transition hover:bg-rosa-500 sm:px-5 sm:py-2.5 sm:text-sm"
        >
          {m.boton}
        </Link>
        <button
          type="button"
          onClick={cerrar}
          aria-label="Cerrar"
          className="-mr-2 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-noche/40 transition hover:bg-white hover:text-noche"
        >
          ×
        </button>
      </div>
    </section>
  );
}
