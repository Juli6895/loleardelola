"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useUsuario } from "@/lib/use-usuario";
import { anotar } from "@/lib/use-evento";
import { HREF_MIS_MARCAS } from "@/lib/secciones";

// =====================================================================
// El banner de arriba (diciembre de 2026, pedido de Juliana): mensajes
// que pasan de lado, uno tras otro, con una foto de la modelo de
// LoleardLola que cambia con cada mensaje (public/banner). Cada uno lleva
// a su sección. Lola, la asesora virtual, va primero y tiene además su
// botón fijo, el principal del banner. En temporada
// (de diciembre al 6 de enero) lleva una guirnalda muy sutil con bolitas
// rojas, verdes, azules y plateadas, y estrellitas plateadas.
// =====================================================================

// "Mis marcas favoritas" no es una página: la barra abre su lista
// (components/Navbar.tsx escucha este evento).
export const ABRIR_MARCAS = "loleardelola:abrir-marcas";

// Cada mensaje con su foto de la modelo (public/banner), escogida para
// el tema: la de Lola es la del blazer (Juliana, diciembre de 2026).
// corto: en celular, para que no ocupe más de dos líneas.
type Mensaje = {
  id: string;
  texto: string;
  foto: string;
  corto?: string;
  href?: string;
  accion?: "marcas";
  soloSinCuenta?: boolean;
};

export const HREF_LOLA = "/mi-perfil#lola";

const MENSAJES: Mensaje[] = [
  {
    id: "lola",
    texto: "Habla con Lola, tu asesora virtual: te conoce y te dice qué ponerte",
    corto: "Habla con Lola, tu asesora virtual",
    href: HREF_LOLA,
    foto: "/banner/lola.jpg",
  },
  { id: "registro", texto: "Regístrate y descubre más funcionalidades", href: "/entrar", soloSinCuenta: true, foto: "/banner/look-3.jpg" },
  { id: "colorimetria", texto: "Consulta tu colorimetría", href: "/mi-perfil#colorimetria", foto: "/banner/look-5.jpg" },
  { id: "corazon", texto: "Guarda con corazón tus prendas favoritas y consúltalas aquí", corto: "Guarda tus favoritas con corazón y míralas aquí", href: "/mis-outfits", foto: "/banner/look-7.jpg" },
  { id: "marcas", texto: "Selecciona tus marcas favoritas", accion: "marcas", foto: "/banner/look-1.jpg" },
  { id: "filtros", texto: "Personaliza tu búsqueda con los filtros", href: HREF_MIS_MARCAS, foto: "/banner/look-6.jpg" },
  { id: "tendencias", texto: "Consulta las tendencias 2027", href: "/tendencias", foto: "/banner/look-2.jpg" },
  { id: "buscar", texto: "Busca esa prenda que te enamoró", href: "/buscar", foto: "/banner/look-4.jpg" },
  { id: "closet", texto: "Sube prendas de tu clóset y combínalas", href: "/mi-closet", foto: "/banner/look-8.jpg" },
];

const CADA_MS = 5000;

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

/** El botón principal del banner: Lola, la asesora virtual. */
function BotonLola({ className }: { className: string }) {
  return (
    <Link
      href={HREF_LOLA}
      onClick={() => anotar("banner_clic", { mensaje: "boton_lola" })}
      className={`shrink-0 items-center gap-2 whitespace-nowrap rounded-full bg-rosa-500 font-medium text-white shadow-suave transition hover:bg-noche ${className}`}
    >
      <span aria-hidden className="hidden h-6 w-6 items-center justify-center rounded-full bg-white font-display text-sm text-rosa-600 sm:flex">
        L
      </span>
      Habla con Lola
    </Link>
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
    const t = setInterval(() => setI((x) => (x + 1) % mensajes.length), CADA_MS);
    return () => clearInterval(t);
  }, [pausado, mensajes.length]);

  // En celular se puede pasar con el dedo.
  const inicioX = useRef<number | null>(null);
  const ir = (n: number) => setI(((n % mensajes.length) + mensajes.length) % mensajes.length);

  if (pathname?.startsWith("/admin")) return null;
  const actual = i % mensajes.length;

  const alTocar = (m: Mensaje) => {
    anotar("banner_clic", { mensaje: m.id });
    if (m.accion === "marcas") {
      window.scrollTo({ top: 0, behavior: "smooth" });
      window.dispatchEvent(new Event(ABRIR_MARCAS));
    }
  };

  return (
    <section
      aria-label="Novedades de LoleardLola"
      className="relative overflow-hidden border-b border-rosa-100 bg-gradient-to-r from-rosa-100 via-rosa-50 to-white text-noche"
      onMouseEnter={() => setPausado(true)}
      onMouseLeave={() => setPausado(false)}
      onFocus={() => setPausado(true)}
      onBlur={() => setPausado(false)}
      onTouchStart={(e) => (inicioX.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (inicioX.current === null) return;
        const dx = e.changedTouches[0].clientX - inicioX.current;
        if (Math.abs(dx) > 40) ir(actual + (dx < 0 ? 1 : -1));
        inicioX.current = null;
      }}
    >
      {navidad && (
        <>
          <Guirnalda />
          <Estrella className="pointer-events-none absolute right-6 top-5 h-3 w-3 text-[#c7cbd1]" />
          <Estrella className="pointer-events-none absolute right-14 bottom-3 hidden h-2 w-2 text-[#c7cbd1] sm:block" />
          <Estrella className="pointer-events-none absolute right-24 top-6 hidden h-2 w-2 text-[#6b8cc4]/50 sm:block" />
        </>
      )}
      <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3 sm:gap-6 sm:px-6 lg:px-8">
        <div aria-hidden className="relative h-[136px] w-[102px] shrink-0 sm:h-[176px] sm:w-[132px]">
          {/* Una tarjeta rosada detrás, un poco girada, como fotos apiladas. */}
          <div className="absolute inset-0 rotate-[5deg] rounded-2xl bg-rosa-200/70" />
          <div className="absolute inset-0 overflow-hidden rounded-2xl bg-rosa-100 shadow-suave ring-2 ring-white">
          {mensajes.map((m, n) => (
            <img
              key={m.id}
              src={m.foto}
              alt=""
              width={132}
              height={176}
              className={`absolute inset-0 h-full w-full object-cover object-top transition-opacity duration-700 motion-reduce:transition-none ${n === actual ? "opacity-100" : "opacity-0"}`}
            />
          ))}
          </div>
        </div>
        <div className="min-w-0 flex-1">
          <div className="overflow-hidden">
            <div className="flex transition-transform duration-700 ease-out motion-reduce:transition-none" style={{ transform: `translateX(-${actual * 100}%)` }}>
              {mensajes.map((m, n) => {
                const activo = n === actual;
                const cuerpo = (
                  <>
                    {navidad && (
                      <span className="mb-0.5 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-rosa-600 sm:text-[11px]">
                        <Estrella className="h-2.5 w-2.5 text-[#c84b5b]/70" />
                        Navidad en LoleardLola
                        <Estrella className="h-2.5 w-2.5 text-[#5b8f6a]/70" />
                      </span>
                    )}
                    <span className="flex items-center gap-3">
                      <span className="line-clamp-2 font-display text-[15px] leading-snug sm:text-xl">
                        <span className="sm:hidden">{m.corto ?? m.texto}</span>
                        <span className="hidden sm:inline">{m.texto}</span>
                      </span>
                      <span aria-hidden className="hidden shrink-0 rounded-full bg-noche px-3 py-1 text-xs font-medium text-white transition group-hover:bg-rosa-500 sm:inline">
                        Ver →
                      </span>
                    </span>
                  </>
                );
                const clase = "group block w-full shrink-0 pr-2 text-left";
                return m.href ? (
                  <Link key={m.id} href={m.href} onClick={() => alTocar(m)} aria-hidden={!activo} tabIndex={activo ? 0 : -1} className={clase}>
                    {cuerpo}
                  </Link>
                ) : (
                  <button key={m.id} type="button" onClick={() => alTocar(m)} aria-hidden={!activo} tabIndex={activo ? 0 : -1} className={clase}>
                    {cuerpo}
                  </button>
                );
              })}
            </div>
          </div>
          {/* Puntitos: cuál va y para saltar a otro. */}
          <div className="mt-1.5 flex items-center gap-1.5">
            {mensajes.map((m, n) => (
              <button
                key={m.id}
                type="button"
                onClick={() => ir(n)}
                aria-label={`Ver mensaje ${n + 1} de ${mensajes.length}`}
                aria-current={n === actual}
                className={`h-1.5 rounded-full transition-all ${n === actual ? "w-5 bg-rosa-500" : "w-1.5 bg-rosa-300/70 hover:bg-rosa-400"}`}
              />
            ))}
            <BotonLola className="ml-auto px-3 py-1 text-xs sm:hidden" />
          </div>
        </div>
        <BotonLola className="hidden px-5 py-3 text-sm sm:flex" />
      </div>
    </section>
  );
}
