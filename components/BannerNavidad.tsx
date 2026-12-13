"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useUsuario } from "@/lib/use-usuario";
import { anotar } from "@/lib/use-evento";
import { HREF_LOLA } from "@/lib/secciones";
import { fetchConDispositivo } from "@/lib/device-id";
import { useSeguimientos } from "@/lib/use-avisos";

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

// Fase 1 de la propuesta de experiencia (diciembre de 2026): el primer
// mensaje es su siguiente paso en la ruta de estilo (Conócete → Tu manual
// → Lola → Compra), según lo que ya hizo; después rotan unos pocos más,
// cada 5 segundos (Juliana: "el banner no se está moviendo, y quítale la
// x"). Sin botón de cerrar.

// Se deja por compatibilidad: ya nadie lo escucha.
export const ABRIR_MARCAS = "loleardelola:abrir-marcas";

type Mensaje = { id: string; texto: string; boton: string; href: string; foto: string };

const CADA_MS = 5000;

// Los que rotan después de su siguiente paso.
const OTROS: Mensaje[] = [
  { id: "corazon", texto: "Dale corazón y te avisamos cuando baje de precio", boton: "Ver promociones", href: "/", foto: "/banner/look-7.jpg" },
  { id: "lola", texto: "Lola, tu asesora, te dice qué ponerte", boton: "Hablar con Lola", href: HREF_LOLA, foto: "/banner/lola.jpg" },
  { id: "colorimetria", texto: "Descubre gratis los colores que te iluminan", boton: "Mi colorimetría", href: "/mi-perfil#colorimetria", foto: "/banner/look-5.jpg" },
  { id: "buscar", texto: "Sube un outfit y te decimos dónde comprarlo", boton: "Buscar", href: "/buscar", foto: "/banner/look-4.jpg" },
  { id: "tendencias", texto: "Mira las tendencias 2027", boton: "Ver tendencias", href: "/tendencias", foto: "/banner/look-2.jpg" },
  { id: "closet", texto: "Sube tus prendas y mira cómo combinarlas", boton: "Mi clóset", href: "/mi-closet", foto: "/banner/look-6.jpg" },
];

// Sus favoritas (las de corazón): si tiene, a ver cuál bajó; si no, que empiece.
const FAVORITAS: Mensaje = { id: "favoritas", texto: "Revisa tus favoritas: mira cuál bajó de precio", boton: "Mis favoritas", href: "/mis-outfits", foto: "/banner/look-8.jpg" };
const SIN_FAVORITAS: Mensaje = { id: "favoritas", texto: "Aún no tienes favoritas: dale corazón a una prenda", boton: "Ver promociones", href: "/", foto: "/banner/look-8.jpg" };
// Cada foto sale una sola vez: las del siguiente paso no repiten las de abajo.

// Lo que falta del perfil, corto para que quepa (lib/requisitos-lola).
const CORTO: Record<string, string> = {
  medidas: "tus medidas",
  piel: "tu tono de piel",
  cabello: "tu color de cabello",
  subtono: "tu colorimetría",
  edad: "tu edad",
  proyeccion: "lo que quieres proyectar",
  personalidad: "tu estilo",
};

/** Su siguiente paso. */
function siguientePaso(conCuenta: boolean, estado: Estado | null): Mensaje {
  if (!conCuenta)
    return { id: "registro", texto: "Crea tu cuenta y te avisamos cuando baje de precio", boton: "Crear mi cuenta", href: "/entrar", foto: "/banner/look-3.jpg" };
  if (estado && estado.falta.length > 0) {
    const f = estado.falta[0];
    return { id: "perfil", texto: `Completa tu perfil con ${CORTO[f.campo] ?? f.texto}`, boton: "Completar", href: `/mi-perfil#${f.ancla}`, foto: "/banner/look-3.jpg" };
  }
  if (estado && !estado.conMembresia)
    return { id: "membresia", texto: "Activa tu manual de estilo y a Lola", boton: "Ver la membresía", href: "/membresia", foto: "/banner/look-1.jpg" };
  if (estado && estado.tieneManual === false)
    return { id: "manual", texto: "Tu manual de estilo te espera", boton: "Ver mi manual", href: "/manual", foto: "/banner/look-1.jpg" };
  return { id: "lola", texto: "Pídele a Lola tu próximo look", boton: "Hablar con Lola", href: HREF_LOLA, foto: "/banner/lola.jpg" };
}

type Estado = { conMembresia: boolean; falta: Array<{ campo: string; texto: string; ancla: string }>; tieneManual?: boolean };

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
  const pathname = usePathname() ?? "/";
  const { usuario, cargando } = useUsuario();
  const conCuenta = !!usuario?.conSesion;
  const favoritas = useSeguimientos();
  const [estado, setEstado] = useState<Estado | null>(null);
  const [i, setI] = useState(0);
  const [pausado, setPausado] = useState(false);
  // La fecha se mira en el navegador (el servidor puede estar en otro día).
  const [navidad, setNavidad] = useState(false);
  useEffect(() => setNavidad(esTemporadaNavidena()), []);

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

  // Primero su siguiente paso; después los otros, sin repetir y sin el
  // de la página en que está.
  const listo = !cargando && (!conCuenta || !!estado);
  const paso = listo ? siguientePaso(conCuenta, estado) : null;
  // Las que llevan a Promociones ("/") sí salen en Promociones: son las del corazón.
  const aqui = (m: Mensaje) => m.href !== "/" && m.href.split("#")[0] === pathname;
  // Con favoritas: el de corazón y, al final, el de revisarlas. Sin
  // favoritas, el de "aún no tienes" ocupa el lugar del de corazón.
  const otros = favoritas.urls.size > 0 ? [...OTROS, FAVORITAS] : [SIN_FAVORITAS, ...OTROS.slice(1)];
  const mensajes = paso ? [paso, ...otros.filter((m) => m.id !== paso.id)].filter((m) => !aqui(m)) : [];
  const n = mensajes.length;

  useEffect(() => {
    if (pausado || n < 2) return;
    const t = setInterval(() => setI((x) => (x + 1) % n), CADA_MS);
    return () => clearInterval(t);
  }, [pausado, n]);

  // En celular se puede pasar con el dedo.
  const inicioX = useRef<number | null>(null);
  const ir = (k: number) => setI(((k % n) + n) % n);

  if (pathname.startsWith("/admin") || n === 0) return null;
  const actual = i % n;

  return (
    <section
      aria-label="Novedades de LoleardLola"
      className="relative overflow-hidden border-b border-rosa-100 bg-gradient-to-r from-rosa-100 via-rosa-50 to-white text-noche"
      onMouseEnter={() => setPausado(true)}
      onMouseLeave={() => setPausado(false)}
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
          <Estrella className="pointer-events-none absolute right-6 top-4 h-3 w-3 text-[#c7cbd1]" />
          <Estrella className="pointer-events-none absolute right-24 bottom-3 hidden h-2 w-2 text-[#6b8cc4]/50 sm:block" />
        </>
      )}
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 sm:gap-5 sm:px-6 lg:px-8">
        <div aria-hidden className="relative h-[84px] w-[63px] shrink-0 sm:h-[104px] sm:w-[78px]">
          <div className="absolute inset-0 rotate-[5deg] rounded-xl bg-rosa-200/70" />
          <div className="absolute inset-0 overflow-hidden rounded-xl bg-rosa-100 shadow-suave ring-2 ring-white">
            {mensajes.map((m, k) => (
              <img
                key={m.id}
                src={m.foto}
                alt=""
                width={78}
                height={104}
                className={`absolute inset-0 h-full w-full object-cover object-top transition-opacity duration-700 motion-reduce:transition-none ${k === actual ? "opacity-100" : "opacity-0"}`}
              />
            ))}
          </div>
        </div>
        <div className="min-w-0 flex-1">
          {/* El mensaje de temporada (Juliana, diciembre de 2026). */}
          {navidad && (
            <p className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-rosa-600 sm:text-xs [&>svg]:shrink-0">
              <Estrella className="h-2.5 w-2.5 text-[#c84b5b]/70" />
              <span className="min-w-0 leading-tight">Tu corazón y tu imagen renovados en esta Navidad</span>
              <Estrella className="h-2.5 w-2.5 text-[#5b8f6a]/70" />
            </p>
          )}
          <div className="overflow-hidden">
            <div className="flex transition-transform duration-700 ease-out motion-reduce:transition-none" style={{ transform: `translateX(-${actual * 100}%)` }}>
              {mensajes.map((m, k) => {
                const activo = k === actual;
                return (
                  <Link
                    key={m.id}
                    href={m.href}
                    onClick={() => anotar("banner_clic", { mensaje: m.id })}
                    aria-hidden={!activo}
                    tabIndex={activo ? 0 : -1}
                    className="group flex w-full shrink-0 items-center gap-3 pr-1"
                  >
                    <span className="line-clamp-2 min-w-0 flex-1 font-display text-[15px] leading-snug sm:text-xl">{m.texto}</span>
                    {/* En el celular, una flecha: así la frase tiene espacio. */}
                    <span aria-hidden className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-noche text-sm text-white transition group-hover:bg-rosa-500 sm:hidden">
                      →
                    </span>
                    <span className="hidden shrink-0 whitespace-nowrap rounded-full bg-noche px-5 py-2.5 text-sm font-medium text-white transition group-hover:bg-rosa-500 sm:inline">
                      {m.boton}
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
          {n > 1 && (
            <div className="mt-2 flex items-center gap-1.5">
              {mensajes.map((m, k) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => ir(k)}
                  aria-label={`Ver mensaje ${k + 1} de ${n}`}
                  aria-current={k === actual}
                  className={`h-1.5 rounded-full transition-all ${k === actual ? "w-5 bg-rosa-500" : "w-1.5 bg-rosa-300/70 hover:bg-rosa-400"}`}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
