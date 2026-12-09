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
// Parte de la prenda base (con la que empezó la conversación); de cada
// prenda van las fotos que marcó "sí", y las que marcó "no" no salen.
// =====================================================================

export type ProductoTablero = {
  titulo: string;
  imagen: string | null;
  url: string;
  tienda: string;
  dominio?: string | null;
  precioCop: number | null;
};
export type PrendaTablero = { tipo: string; color: string; productos?: ProductoTablero[]; si?: string[]; no?: string[] };

/** La prenda base: su foto si es una que sugirió Lola, o su nombre y color. */
type Base = { nombre: string; hex: string | null; foto: ProductoTablero | null };

type Pieza =
  | { clase: "foto"; p: ProductoTablero; prenda: string }
  | { clase: "color"; nombre: string; hex: string };

const GRIS_DESCONOCIDO = "#a3a3a3";
const MAX_FOTOS = 9;

const normal = (t: string) => t.trim().toLowerCase();

/** La prenda base del tablero y en qué prenda sugerida está (si está). */
function baseDelTablero(base: string | undefined, prendas: PrendaTablero[]): { base: Base | null; indice: number } {
  if (!base?.trim()) return { base: null, indice: -1 };
  const b = normal(base);
  const indice = prendas.findIndex((p) => {
    const nombre = normal(`${p.tipo} ${p.color}`);
    return nombre === b || (b.includes(normal(p.tipo)) && (!p.color || b.includes(normal(p.color))));
  });
  const pr = indice >= 0 ? prendas[indice] : null;
  const foto = pr ? fotosDe(pr)[0] ?? null : null;
  const hex = colorAHex(b);
  return { base: { nombre: base.trim(), hex: hex === GRIS_DESCONOCIDO ? null : hex, foto }, indice };
}

/** Las fotos de una prenda para el tablero: las de "sí" (si marcó alguna)
 * o las demás que no descartó, primero las que dicen su color en el nombre. */
function fotosDe(pr: PrendaTablero): ProductoTablero[] {
  const conFoto = (pr.productos ?? []).filter((x) => x.imagen && !(pr.no ?? []).includes(x.titulo));
  if (pr.si?.length) return conFoto.filter((x) => pr.si!.includes(x.titulo));
  const color = normal(pr.color).split(" ")[0];
  if (!color) return conFoto;
  const dice = (x: ProductoTablero) => x.titulo.toLowerCase().includes(color);
  return [...conFoto.filter(dice), ...conFoto.filter((x) => !dice(x))];
}

/** Las piezas del tablero: hasta 2 fotos por prenda y una tarjeta por color. */
export function piezasDelTablero(prendas: PrendaTablero[], fotoBase?: ProductoTablero | null): Pieza[] {
  const fotos: Pieza[] = [];
  const colores: Pieza[] = [];
  // La foto de la prenda base ya va aparte, de primera.
  const vistos = new Set<string>(fotoBase ? [fotoBase.url] : []);
  // Primero una foto de cada prenda; si sobra espacio, la segunda.
  const ordenadas = prendas.map(fotosDe);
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

function TarjetaBase({ base }: { base: Base }) {
  return (
    <div className="mb-2 break-inside-avoid overflow-hidden rounded-xl bg-white shadow-sm ring-2 ring-rosa-400">
      {base.foto ? (
        <a href={base.foto.url} target="_blank" rel="noopener noreferrer" className="block">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={base.foto.imagen!} alt={base.foto.titulo} className="w-full object-cover" />
        </a>
      ) : (
        <div className="aspect-[3/4] w-full" style={{ backgroundColor: base.hex ?? "#f6d5dd" }} />
      )}
      <div className="p-2">
        <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-rosa-600">Tu prenda base</p>
        <p className="text-xs capitalize text-noche">{base.nombre}</p>
      </div>
    </div>
  );
}

/** Las tarjetas del tablero (en el chat, más pequeño, o en grande). */
function ContenidoTablero({
  prendas,
  base: nombreBase,
  enChat = false,
}: {
  prendas: PrendaTablero[];
  base?: string;
  enChat?: boolean;
}) {
  const { base, indice } = baseDelTablero(nombreBase, prendas);
  // La prenda base va de primera; las demás, en el orden en que llegaron.
  const resto = indice >= 0 ? [prendas[indice], ...prendas.filter((_, i) => i !== indice)] : prendas;
  const piezas = piezasDelTablero(resto, base?.foto);
  return (
    <div className={`gap-2 ${enChat ? "columns-3 sm:columns-4" : "columns-2 sm:columns-3"}`}>
      {base && <TarjetaBase base={base} />}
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
  );
}

/**
 * El tablero dentro del chat: lo que ha aceptado ("sí") hasta ese momento,
 * desde la prenda base. Lola se lo va mandando a medida que acepta
 * (Juliana, diciembre de 2026).
 */
export function TableroEnChat({
  prendas,
  base,
  onAgrandar,
}: {
  prendas: PrendaTablero[];
  base?: string;
  onAgrandar: () => void;
}) {
  const aceptadas = prendas.filter((p) => p.si?.length);
  if (aceptadas.length === 0) return null;
  return (
    <div className="max-w-[92%] rounded-2xl rounded-bl-md bg-rosa-50 p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-sm text-noche/85">
          Así va <span className="font-display text-noche">tu tablero</span> con lo que aceptaste:
        </p>
        <button type="button" onClick={onAgrandar} className="whitespace-nowrap text-xs font-medium text-rosa-600 underline">
          Verlo grande
        </button>
      </div>
      <ContenidoTablero prendas={aceptadas} base={base} enChat />
    </div>
  );
}

export default function TableroLola({
  prendas,
  base: nombreBase,
  onCerrar,
}: {
  prendas: PrendaTablero[];
  base?: string;
  onCerrar: () => void;
}) {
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
              Parte de tu prenda base, con lo que marcaste &quot;sí&quot; y prendas que están hoy en las tiendas. Toca
              una para verla.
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
        <ContenidoTablero prendas={prendas} base={nombreBase} />
      </div>
    </div>
  );
}
