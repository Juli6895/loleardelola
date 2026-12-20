"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import BotonAvisame from "@/components/BotonAvisame";
import { fetchConDispositivo } from "@/lib/device-id";
import { anotar, anotarClicComercio, useAnotarUnaVez } from "@/lib/use-evento";
import { usePreciosTableros } from "@/lib/use-precios-tableros";
import type { Tablero } from "@/lib/tableros";

// Un tablero de look (lib/tableros.ts), en una sola imagen: a la derecha
// la modelo con el outfit; a la izquierda las prendas con su comercio.
// Tocar una prenda abre la tienda para comprarla, cada una tiene su
// corazón ("avísame si baja") y el tablero tiene el suyo.

const pesos = (n: number) => "$" + n.toLocaleString("es-CO");

// compacto: solo el corazón, redondo, para ponerlo encima de una foto
// (el banner de looks de la página principal).
export function MeGustaDelTablero({ slug, compacto = false }: { slug: string; compacto?: boolean }) {
  const [estado, setEstado] = useState<{ total: number; mio: boolean; listo: boolean } | null>(null);
  const [ocupado, setOcupado] = useState(false);

  // En el banner hay muchas tarjetas de lado: el estado se pide solo
  // cuando la tarjeta se ve, para no gastar el freno de la API (middleware.ts).
  const ref = useRef<HTMLButtonElement>(null);
  const [visible, setVisible] = useState(!compacto);
  useEffect(() => {
    if (visible || !ref.current || typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver((es) => {
      if (es.some((e) => e.isIntersecting)) {
        setVisible(true);
        io.disconnect();
      }
    });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    fetchConDispositivo(`/api/tableros/me-gusta?slug=${encodeURIComponent(slug)}`)
      .then((r) => r.json())
      .then((j) => setEstado({ total: j.total ?? 0, mio: !!j.mio, listo: j.listo !== false }))
      .catch(() => setEstado({ total: 0, mio: false, listo: true }));
  }, [slug, visible]);

  async function alTocar() {
    if (ocupado || !estado) return;
    const nuevo = !estado.mio;
    setOcupado(true);
    try {
      const res = await fetchConDispositivo("/api/tableros/me-gusta", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, megusta: nuevo }),
      });
      const j = await res.json().catch(() => ({}));
      if (res.status === 401) {
        toast(
          (t) => (
            <span className="text-sm">
              Para dar me gusta al tablero, entra con tu correo.{" "}
              <Link href={`/entrar?volver=/tablero/${slug}`} onClick={() => toast.dismiss(t.id)} className="font-medium text-rosa-600 underline">
                Entrar
              </Link>
            </span>
          ),
          { duration: 8000 }
        );
        return;
      }
      if (!res.ok) throw new Error(j.error ?? "No pudimos guardar tu me gusta.");
      setEstado({ ...estado, mio: nuevo, total: Math.max(0, estado.total + (nuevo ? 1 : -1)) });
    } catch (e: any) {
      toast.error(e.message ?? "No pudimos guardar tu me gusta.");
    } finally {
      setOcupado(false);
    }
  }

  const mio = !!estado?.mio;
  if (compacto) {
    return (
      <button
        ref={ref}
        type="button"
        onClick={alTocar}
        aria-pressed={mio}
        aria-label={mio ? "Quitar el me gusta de este look" : "Me gusta este look"}
        className={`flex h-10 w-10 items-center justify-center rounded-full bg-white/90 shadow-sm backdrop-blur transition ${
          mio ? "text-red-500" : "text-noche/70 hover:text-red-500"
        } ${ocupado ? "opacity-60" : ""}`}
      >
        <svg viewBox="0 0 24 24" fill={mio ? "currentColor" : "none"} className="h-5 w-5" aria-hidden>
          <path
            d="M12 20s-7.5-4.6-9.2-9.3C1.7 7.4 3.9 4.5 7 4.5c2 0 3.4 1.2 5 3 1.6-1.8 3-3 5-3 3.1 0 5.3 2.9 4.2 6.2C19.5 15.4 12 20 12 20Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={alTocar}
      aria-pressed={mio}
      aria-label={mio ? "Quitar el me gusta de este tablero" : "Me gusta este tablero"}
      className={`flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition ${
        mio ? "border-red-200 bg-white text-red-500" : "border-rosa-200 bg-white text-noche/70 hover:border-rosa-400 hover:text-red-500"
      } ${ocupado ? "opacity-60" : ""}`}
    >
      <svg viewBox="0 0 24 24" fill={mio ? "currentColor" : "none"} className="h-5 w-5" aria-hidden>
        <path
          d="M12 20s-7.5-4.6-9.2-9.3C1.7 7.4 3.9 4.5 7 4.5c2 0 3.4 1.2 5 3 1.6-1.8 3-3 5-3 3.1 0 5.3 2.9 4.2 6.2C19.5 15.4 12 20 12 20Z"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {mio ? "Te gusta" : "Me gusta"}
      {estado && estado.total > 0 && <span className="tabular-nums text-noche/50">{estado.total}</span>}
    </button>
  );
}

export default function TableroLook({ tablero, incrustado = false }: { tablero: Tablero; incrustado?: boolean }) {
  const precios = usePreciosTableros();
  // incrustado: dentro de otra página (Tendencias), donde el título es un h3.
  useAnotarUnaVez("tablero_visto", { tablero: tablero.slug, desde: incrustado ? "tendencias" : "pagina" });
  const Titulo = incrustado ? "h3" : "h1";

  return (
    <article className="overflow-hidden rounded-3xl border border-rosa-100 bg-white shadow-suave">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-rosa-100 px-4 py-3 sm:px-6">
        <div className="min-w-0">
          <Titulo className="font-display text-2xl leading-tight text-noche sm:text-3xl">{tablero.titulo}</Titulo>
          <p className="text-sm text-noche/60">{tablero.frase}</p>
        </div>
        <MeGustaDelTablero slug={tablero.slug} />
      </header>

      <div className="grid grid-cols-[2fr_3fr] items-start gap-3 bg-rosa-50/40 p-3 sm:grid-cols-[1fr_2fr] sm:gap-5 sm:p-5">
        {/* Las prendas, con su comercio. */}
        <ul className="space-y-3 sm:space-y-4">
          {tablero.prendas.map((p) => (
            <li key={p.url}>
              <div className="relative overflow-hidden rounded-xl border border-rosa-100 bg-white">
                <a
                  href={p.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Comprar ${p.titulo} en ${p.tienda}`}
                  onClick={() => anotarClicComercio({ tienda: p.tienda, dominio: p.dominio, origen: "tablero", prenda: p.titulo })}
                  className="block"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.foto} alt={p.titulo} loading="lazy" className="aspect-square w-full object-contain" />
                </a>
                <BotonAvisame prenda={{ url: p.url, titulo: p.titulo, imagen: p.fotoTienda, precioCop: precios[p.url] ?? p.precioCop }} />
              </div>
              <a
                href={p.url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => anotarClicComercio({ tienda: p.tienda, dominio: p.dominio, origen: "tablero", prenda: p.titulo })}
                className="group mt-1.5 block leading-tight"
              >
                <span className="block text-[11px] font-semibold uppercase tracking-wide text-rosa-600 sm:text-xs">{p.tienda}</span>
                <span className="block text-xs text-noche sm:text-sm">{p.titulo}</span>
                <span className="block text-xs tabular-nums text-noche/60">{pesos(precios[p.url] ?? p.precioCop)}</span>
                <span className="mt-0.5 block text-[11px] font-medium text-noche/50 group-hover:text-rosa-600 sm:text-xs">Comprar →</span>
              </a>
            </li>
          ))}
        </ul>

        {/* La modelo con el outfit. */}
        {/* Se queda a la vista mientras se miran las prendas. */}
        {/* Con dos fotos (el mismo outfit con otros zapatos) van una
            debajo de la otra y ya no se quedan fijas: no cabrían. */}
        <div className={tablero.modeloExtra ? "space-y-3" : "sticky top-20"}>
          <div className="overflow-hidden rounded-2xl bg-rosa-100">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={tablero.modelo.foto} alt={tablero.modelo.alt} className="block h-auto w-full" />
          </div>
          {tablero.modeloExtra && (
            <div className="overflow-hidden rounded-2xl bg-rosa-100">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={tablero.modeloExtra.foto} alt={tablero.modeloExtra.alt} loading="lazy" className="block h-auto w-full" />
            </div>
          )}
        </div>
      </div>

      <p className="px-4 pb-4 pt-1 text-center text-xs text-noche/50 sm:px-6">
        Toca una prenda para comprarla en su tienda. El corazón de cada prenda te avisa cuando baje de precio.
      </p>
    </article>
  );
}
