"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { anotar } from "@/lib/use-evento";
import { HREF_MIS_MARCAS } from "@/lib/secciones";

// =====================================================================
// Consejos que acompañan (diciembre de 2026, pedido de Juliana)
// =====================================================================
// Mientras mira promociones o busca ropa, le sale UNA tarjetica pequeña
// abajo con una idea de lo que puede hacer en la app. Que se sienta
// acompañada, sin que estorbe:
//   - solo en Promociones (también el inicio) y Buscar;
//   - aparece después de un rato mirando, no al entrar;
//   - una por visita y como mucho una cada 12 horas;
//   - se cierra con la X o sola a los 15 segundos;
//   - van rotando: no se repite la misma hasta que salieron todas;
//   - si está el aviso de instalar la app, esa visita no sale.
// =====================================================================

type Consejo = { id: string; texto: string; enlace: string; href: string };

const CONSEJOS: Consejo[] = [
  {
    id: "me-gusta",
    texto: "Dale corazón a las prendas que te gustan: quedan guardadas en Mis outfits y te avisamos cuando bajen de precio.",
    enlace: "Ver mis outfits",
    href: "/mis-outfits",
  },
  {
    id: "colorimetria",
    texto: "¿Quieres conocer tu colorimetría? Es gratis: responde tres preguntas y descubre los colores que te iluminan la cara.",
    enlace: "Consultar mi colorimetría",
    href: "/mi-perfil#colorimetria",
  },
  {
    id: "tendencias",
    texto: "¿Ya viste lo que viene? Conoce las tendencias 2026 y 2027.",
    enlace: "Ver tendencias",
    href: "/tendencias",
  },
  {
    id: "manual",
    texto: "Con tu perfil listo armamos tu manual de estilo: tus colores, tus cortes y outfits pensados para ti.",
    enlace: "Ver mi manual",
    href: "/manual",
  },
  {
    id: "closet",
    texto: "¿Tienes una prenda y no sabes con qué ponértela? Súbela a tu clóset y te damos una combinación.",
    enlace: "Ir a mi clóset",
    href: "/mi-closet",
  },
  {
    id: "zapatos",
    texto: "¿Buscas zapatos? Ahora están en Promociones: en Filtros escoge tenis, sandalias, zapatos o botas, y tu talla.",
    enlace: "Ver filtros",
    href: "/promociones?filtros=1",
  },
  {
    id: "marcas",
    texto: "Escoge tus marcas favoritas y te mostramos primero sus promociones.",
    enlace: "Escoger marcas",
    href: HREF_MIS_MARCAS,
  },
];

const PAGINAS = ["/", "/promociones", "/buscar"];
const ESPERA_MS = 25_000;
const VISIBLE_MS = 15_000;
const CADA_MS = 12 * 3600_000;
const LLAVE_ULTIMO = "consejo_ultimo_at";
const LLAVE_VISTOS = "consejos_vistos";
const LLAVE_VISITA = "consejo_esta_visita";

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
  } catch {
    // Navegación privada sin almacenamiento: no pasa nada.
  }
}

/** El siguiente consejo que todavía no ha visto en esta vuelta. */
function siguiente(): Consejo {
  let vistos: string[] = [];
  try {
    vistos = JSON.parse(leer(LLAVE_VISTOS, localStorage) ?? "[]");
  } catch {
    vistos = [];
  }
  const pendientes = CONSEJOS.filter((c) => !vistos.includes(c.id));
  const consejo = pendientes[0] ?? CONSEJOS[0];
  guardar(LLAVE_VISTOS, JSON.stringify(pendientes.length > 0 ? [...vistos, consejo.id] : [consejo.id]), localStorage);
  return consejo;
}

export default function Acompanante() {
  const ruta = usePathname();
  const [consejo, setConsejo] = useState<Consejo | null>(null);

  useEffect(() => {
    if (!PAGINAS.includes(ruta)) return;
    if (leer(LLAVE_VISITA, sessionStorage)) return;
    // La visita en que salió "lo que te pierdes" (components/LoQueTePierdes)
    // o el aviso de Lola (components/AvisoLola) no sale consejo.
    if (leer("perdiendo_esta_visita", sessionStorage) || leer("lola_esta_visita", sessionStorage)) return;
    const ultimo = Number(leer(LLAVE_ULTIMO, localStorage) ?? 0);
    if (Date.now() - ultimo < CADA_MS) return;

    const t = setTimeout(() => {
      if (document.querySelector("[data-instalar-app]")) return;
      if (leer("perdiendo_esta_visita", sessionStorage) || leer("lola_esta_visita", sessionStorage)) return;
      const c = siguiente();
      guardar(LLAVE_VISITA, "1", sessionStorage);
      guardar(LLAVE_ULTIMO, String(Date.now()), localStorage);
      setConsejo(c);
      anotar("consejo_visto", { consejo: c.id });
    }, ESPERA_MS);
    return () => clearTimeout(t);
  }, [ruta]);

  useEffect(() => {
    if (!consejo) return;
    const t = setTimeout(() => setConsejo(null), VISIBLE_MS);
    return () => clearTimeout(t);
  }, [consejo]);

  // Si se va a otra página, la tarjeta no la sigue.
  useEffect(() => {
    setConsejo(null);
  }, [ruta]);

  if (!consejo) return null;

  return (
    <div
      role="status"
      className="fixed inset-x-3 bottom-20 z-30 mx-auto max-w-sm animate-[aparecer_.4s_ease-out] rounded-2xl border border-rosa-100 bg-white/95 p-4 pr-10 text-sm text-noche/80 shadow-suave backdrop-blur sm:inset-x-auto md:bottom-5 sm:left-5"
    >
      <p>{consejo.texto}</p>
      <Link
        href={consejo.href}
        onClick={() => {
          anotar("consejo_clic", { consejo: consejo.id });
          setConsejo(null);
        }}
        className="mt-1.5 inline-block font-medium text-rosa-600 underline"
      >
        {consejo.enlace}
      </Link>
      <button
        type="button"
        onClick={() => setConsejo(null)}
        aria-label="Cerrar"
        className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full text-noche/40 transition hover:bg-rosa-50 hover:text-noche"
      >
        ×
      </button>
    </div>
  );
}
