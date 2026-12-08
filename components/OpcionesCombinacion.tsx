"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { fetchConDispositivo } from "@/lib/device-id";
import { anotarClicComercio } from "@/lib/use-evento";
import BotonAvisame from "@/components/BotonAvisame";
import type { ComboConFotos } from "@/lib/combinaciones";
import type { ProductoTienda } from "@/lib/catalogo-tiendas";

// =====================================================================
// Las opciones de UNA prenda de la combinación (diciembre de 2026,
// pedido de Juliana): cada una con su tienda y su precio, y "me gusta" /
// "no me gusta". La que no le gusta se cambia por otra de las que
// quedaron de repuesto. Cada voto se guarda (app/api/estilo-propio) y va
// armando su estilo propio para las próximas sugerencias.
// =====================================================================

const VISIBLES = 3;
const pesos = (n: number) => "$" + n.toLocaleString("es-CO");

type Voto = "si" | "no";

function votar(f: ProductoTienda, c: ComboConFotos, voto: Voto) {
  fetchConDispositivo("/api/estilo-propio", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      voto,
      url: f.url,
      titulo: f.titulo,
      tienda: f.tienda,
      imagen: f.imagen,
      precioCop: f.precioCop,
      tipo: c.tipo,
      color: c.color,
    }),
  }).catch(() => {
    // Si no se pudo guardar, igual se cambia en pantalla.
  });
}

export default function OpcionesCombinacion({
  combo,
  onPrincipal,
}: {
  combo: ComboConFotos;
  // La que va en "Tu look": la que le gustó, o si no la primera.
  onPrincipal?: (f: ProductoTienda | null) => void;
}) {
  const [visibles, setVisibles] = useState<ProductoTienda[]>(combo.fotos.slice(0, VISIBLES));
  const [repuesto, setRepuesto] = useState<ProductoTienda[]>(combo.fotos.slice(VISIBLES));
  const [gustan, setGustan] = useState<Set<string>>(new Set());

  const principal = visibles.find((v) => gustan.has(v.url)) ?? visibles[0] ?? null;
  useEffect(() => {
    onPrincipal?.(principal);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [principal?.url]);

  function meGusta(f: ProductoTienda) {
    const ya = gustan.has(f.url);
    if (ya) return;
    setGustan(new Set(gustan).add(f.url));
    votar(f, combo, "si");
  }

  function noMeGusta(f: ProductoTienda) {
    votar(f, combo, "no");
    const [otra, ...resto] = repuesto;
    setVisibles((vs) => (otra ? vs.map((v) => (v.url === f.url ? otra : v)) : vs.filter((v) => v.url !== f.url)));
    setRepuesto(resto);
    if (!otra) toast("Por hoy no tenemos más opciones de esta prenda.");
  }

  if (visibles.length === 0) {
    return <p className="mt-2 rounded-xl bg-rosa-50/60 px-3 py-2 text-xs text-noche/55">Descartaste todas las opciones de esta prenda por hoy.</p>;
  }

  return (
    <div className="mt-2 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
      {visibles.map((f) => {
        const leGusta = gustan.has(f.url);
        return (
          <div
            key={f.url}
            className={`relative flex flex-col overflow-hidden rounded-xl border bg-white transition animate-[aparecer_.3s_ease-out] ${
              leGusta ? "border-rosa-400 ring-2 ring-rosa-200" : "border-rosa-100"
            }`}
          >
            <a
              href={f.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => anotarClicComercio({ tienda: f.tienda, dominio: f.dominio, origen: "closet", prenda: f.titulo })}
              className="relative block"
            >
              <BotonAvisame prenda={{ url: f.url, titulo: f.titulo, imagen: f.imagen, precioCop: f.precioCop }} />
              {f.imagen ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={f.imagen} alt={f.titulo} className="aspect-[3/4] w-full object-cover" loading="lazy" />
              ) : (
                <div className="aspect-[3/4] w-full bg-rosa-50" />
              )}
              <div className="px-2 pt-2">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-rosa-600">{f.tienda}</p>
                <p className="mt-0.5 line-clamp-2 text-xs leading-tight text-noche/75">{f.titulo}</p>
                {f.precioCop ? (
                  <p className="mt-1 text-sm font-semibold text-noche">
                    {pesos(f.precioCop)}
                    {f.precioAntesCop && f.precioAntesCop > f.precioCop && (
                      <span className="ml-1.5 text-[11px] font-normal text-noche/40 line-through">{pesos(f.precioAntesCop)}</span>
                    )}
                  </p>
                ) : (
                  <p className="mt-1 text-xs text-noche/45">Precio en la tienda</p>
                )}
              </div>
            </a>
            <div className="mt-auto flex flex-col gap-1.5 p-2">
              <button
                type="button"
                onClick={() => meGusta(f)}
                aria-pressed={leGusta}
                className={`flex items-center justify-center gap-1 whitespace-nowrap rounded-full px-2 py-1.5 text-[11px] font-medium transition ${
                  leGusta ? "bg-rosa-500 text-white" : "bg-rosa-50 text-noche/75 hover:bg-rosa-100"
                }`}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-3.5 w-3.5" aria-hidden>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M7 11v9H4v-9h3Zm0 0 4-7a2 2 0 0 1 2 2v4h5a2 2 0 0 1 2 2.3l-1.2 6A2 2 0 0 1 16.8 20H7" />
                </svg>
                {leGusta ? "Te gusta" : "Me gusta"}
              </button>
              {!leGusta && (
                <button
                  type="button"
                  onClick={() => noMeGusta(f)}
                  className="flex items-center justify-center gap-1 whitespace-nowrap rounded-full bg-noche/5 px-2 py-1.5 text-[11px] font-medium text-noche/60 transition hover:bg-noche/10"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-3.5 w-3.5" aria-hidden>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M17 13V4h3v9h-3Zm0 0-4 7a2 2 0 0 1-2-2v-4H6a2 2 0 0 1-2-2.3l1.2-6A2 2 0 0 1 7.2 4H17" />
                  </svg>
                  No me gusta
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
