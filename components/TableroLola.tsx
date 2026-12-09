"use client";

import { useEffect } from "react";
import { colorAHex } from "@/lib/color-swatch";
import { anotarClicComercio } from "@/lib/use-evento";

// =====================================================================
// El tablero de Lola (diciembre de 2026, idea de Juliana con un tablero
// de Pinterest de ejemplo): las prendas que Lola le sugirió en la
// conversación, con las fotos reales de las tiendas, mezcladas con
// tarjetas de los colores, como un tablero de inspiración. No genera
// imágenes: usa lo que ya está en las tiendas, así que no cuesta nada.
// =====================================================================

export type ProductoTablero = {
  titulo: string;
  imagen: string | null;
  url: string;
  tienda: string;
  dominio?: string | null;
  precioCop: number | null;
};
export type PrendaTablero = { tipo: string; color: string; productos?: ProductoTablero[] };

type Pieza =
  | { clase: "foto"; p: ProductoTablero; prenda: string }
  | { clase: "color"; nombre: string; hex: string };

const GRIS_DESCONOCIDO = "#a3a3a3";
const MAX_FOTOS = 9;

/** Las piezas del tablero: hasta 2 fotos por prenda y una tarjeta por color. */
export function piezasDelTablero(prendas: PrendaTablero[]): Pieza[] {
  const fotos: Pieza[] = [];
  const colores: Pieza[] = [];
  const vistos = new Set<string>();
  // Primero una foto de cada prenda; si sobra espacio, la segunda. De
  // cada prenda, primero las que dicen su color en el nombre (el tablero
  // es para ver los colores juntos).
  const delColor = (pr: PrendaTablero) => {
    const color = pr.color.trim().toLowerCase().split(" ")[0];
    const conFoto = (pr.productos ?? []).filter((x) => x.imagen);
    if (!color) return conFoto;
    const dice = (x: ProductoTablero) => x.titulo.toLowerCase().includes(color);
    return [...conFoto.filter(dice), ...conFoto.filter((x) => !dice(x))];
  };
  const ordenadas = prendas.map(delColor);
  for (const ronda of [0, 1]) {
    for (let k = 0; k < prendas.length; k++) {
      const pr = prendas[k];
      const p = ordenadas[k][ronda];
      if (p && fotos.length < MAX_FOTOS && !vistos.has(p.url)) {
        vistos.add(p.url);
        fotos.push({ clase: "foto", p, prenda: `${pr.tipo} ${pr.color}`.trim() });
      }
    }
  }
  const nombres = new Set<string>();
  for (const pr of prendas) {
    const nombre = pr.color.trim().toLowerCase();
    if (!nombre || nombres.has(nombre)) continue;
    const hex = colorAHex(nombre);
    if (hex === GRIS_DESCONOCIDO) continue;
    nombres.add(nombre);
    colores.push({ clase: "color", nombre, hex });
  }
  // Intercaladas en escalera (el tablero llena columna por columna), para
  // que los colores no queden todos en la misma fila.
  const DESPUES_DE = [0, 4, 7];
  const r: Pieza[] = [];
  let c = 0;
  fotos.forEach((f, i) => {
    r.push(f);
    if (DESPUES_DE.includes(i) && c < colores.length) r.push(colores[c++]);
  });
  return [...r, ...colores.slice(c)];
}

function TarjetaColor({ nombre, hex }: { nombre: string; hex: string }) {
  return (
    <div className="mb-2 break-inside-avoid rounded-xl bg-white p-2 shadow-sm ring-1 ring-rosa-100">
      <div className="aspect-square w-full rounded-md" style={{ backgroundColor: hex }} />
      <p className="mt-2 text-[10px] font-bold uppercase tracking-[0.15em] text-noche">LoleardLola</p>
      <p className="text-xs capitalize text-noche/80">{nombre}</p>
      <p className="text-[10px] uppercase text-noche/40">{hex}</p>
    </div>
  );
}

export default function TableroLola({ prendas, onCerrar }: { prendas: PrendaTablero[]; onCerrar: () => void }) {
  const piezas = piezasDelTablero(prendas);

  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => e.key === "Escape" && onCerrar();
    window.addEventListener("keydown", alTeclear);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", alTeclear);
      document.body.style.overflow = "";
    };
  }, [onCerrar]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Tu tablero de Lola"
      className="fixed inset-0 z-50 flex items-end justify-center bg-noche/60 p-0 backdrop-blur-sm sm:items-center sm:p-6"
      onClick={onCerrar}
    >
      <div
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl bg-rosa-50 p-4 shadow-suave sm:rounded-3xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <p className="font-display text-xl text-noche">Tu tablero</p>
            <p className="text-xs text-noche/60">
              Lo que Lola te sugirió, con prendas que están hoy en las tiendas. Toca una para verla.
            </p>
          </div>
          <button
            type="button"
            onClick={onCerrar}
            aria-label="Cerrar"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-lg text-noche/50 transition hover:bg-white hover:text-noche"
          >
            ×
          </button>
        </div>
        <div className="columns-2 gap-2 sm:columns-3">
          {piezas.map((x, i) =>
            x.clase === "color" ? (
              <TarjetaColor key={`c${i}`} nombre={x.nombre} hex={x.hex} />
            ) : (
              <a
                key={x.p.url}
                href={x.p.url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() =>
                  anotarClicComercio({ tienda: x.p.tienda, dominio: x.p.dominio ?? null, origen: "lola_tablero", prenda: x.p.titulo })
                }
                className="group relative mb-2 block break-inside-avoid overflow-hidden rounded-xl bg-white"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={x.p.imagen!} alt={x.p.titulo} loading="lazy" className="w-full object-cover" />
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-noche/70 to-transparent px-2 pb-1.5 pt-6 text-[10px] font-semibold uppercase tracking-wide text-white opacity-0 transition group-hover:opacity-100">
                  {x.p.tienda}
                </span>
              </a>
            )
          )}
        </div>
      </div>
    </div>
  );
}
