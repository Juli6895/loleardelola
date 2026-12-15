"use client";

import Link from "next/link";
import { MeGustaDelTablero } from "@/components/TableroLook";
import { anotar } from "@/lib/use-evento";
import { TABLEROS } from "@/lib/tableros";

// Banner de looks en la página principal (diciembre de 2026, pedido de
// Juliana): cada tablero de lib/tableros.ts es una tarjeta vertical con
// la modelo, que se desliza de lado. Tocarla abre el tablero completo
// (/tablero/[slug]) con las prendas y sus tiendas; el corazón de arriba
// es el mismo "me gusta" del tablero.

const pesos = (n: number) => "$" + n.toLocaleString("es-CO");

export default function BannerLooks() {
  if (TABLEROS.length === 0) return null;

  return (
    <section aria-labelledby="banner-looks-titulo" className="mb-8">
      <div className="mb-3 flex items-end justify-between gap-3 px-1">
        <div>
          <h2 id="banner-looks-titulo" className="font-display text-2xl leading-tight text-noche sm:text-3xl">
            Looks de la <span className="italic text-rosa-500">temporada</span>
          </h2>
          <p className="text-sm text-noche/60">Toca un look y compra cada prenda en su tienda.</p>
        </div>
        <Link
          href="/tendencias#looks"
          onClick={() => anotar("banner_looks_ver_todos")}
          className="shrink-0 text-sm font-medium text-rosa-600 underline-offset-4 hover:underline"
        >
          Ver todos
        </Link>
      </div>

      <ul className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-3 [scrollbar-width:none] sm:mx-0 sm:px-1 [&::-webkit-scrollbar]:hidden">
        {TABLEROS.map((tb, i) => {
          const total = tb.prendas.reduce((suma, p) => suma + p.precioCop, 0);
          return (
            <li key={tb.slug} className="relative w-[62vw] max-w-[260px] shrink-0 snap-start sm:w-[230px]">
              <Link
                href={`/tablero/${tb.slug}`}
                onClick={() => anotar("banner_looks_clic", { tablero: tb.slug, posicion: i + 1 })}
                className="group block overflow-hidden rounded-3xl bg-rosa-50 shadow-suave"
              >
                <div className="relative aspect-[9/16]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={tb.modelo.foto}
                    alt={tb.modelo.alt}
                    loading={i < 2 ? "eager" : "lazy"}
                    className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent px-3 pb-3 pt-16 text-white">
                    <p className="font-display text-xl leading-tight">{tb.titulo}</p>
                    <p className="mt-0.5 text-xs text-white/80">
                      {tb.prendas.length} {tb.prendas.length === 1 ? "prenda" : "prendas"} · todo por {pesos(total)}
                    </p>
                    <ul className="mt-2 flex gap-1.5" aria-hidden>
                      {tb.prendas.map((p) => (
                        <li key={p.url} className="h-11 w-11 overflow-hidden rounded-lg bg-white">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={p.foto} alt="" loading="lazy" className="h-full w-full object-contain" />
                        </li>
                      ))}
                    </ul>
                    <span className="mt-2 inline-block rounded-full bg-white px-3 py-1 text-xs font-semibold text-noche">
                      Ver el look →
                    </span>
                  </div>
                </div>
              </Link>
              {/* Fuera del enlace, para que tocar el corazón no abra el tablero. */}
              <div className="absolute right-2.5 top-2.5">
                <MeGustaDelTablero slug={tb.slug} compacto />
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
