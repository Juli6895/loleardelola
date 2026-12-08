"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import TagChip from "./TagChip";
import {
  abrirOutfitEnGoogleShopping,
  googleShoppingUrl,
  type ShoppingItem,
} from "@/lib/shopping";
import { colorAHex } from "@/lib/color-swatch";
import TiendasInstagram from "./TiendasInstagram";
import ProductosSugeridos from "./ProductosSugeridos";
import { useCatalogo } from "@/lib/use-catalogo";
import type { ClosetCategory } from "@/types";
import { fetchConDispositivo } from "@/lib/device-id";
import type { SearchResult as Result } from "./SearchBox";

// Renderiza los resultados del análisis: imagen, chips de búsqueda,
// botón "buscar todo el outfit" y botón "guardar outfit"
export default function SearchResult({ data, onGuardado }: { data: Result; onGuardado?: () => void }) {
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  // Índices de prendas que la usuaria quitó con la "x" del chip.
  const [removed, setRemoved] = useState<Set<number>>(new Set());

  const terms = data.result.searchTerms;
  const prices = data.result.priceMaxCop ?? [];
  const prendas = data.result.prendas ?? [];
  const excluded = data.excludedMerchants ?? [];
  // Lista cerrada de comercios permitidos (ajuste de administración). Si
  // tiene datos, restringe la búsqueda y le gana a `excluded`.
  const allowed = data.allowedMerchants ?? [];

  // Índices visibles: todas las prendas detectadas menos las que se quitaron.
  const visibleIndices = terms
    .map((_, i) => i)
    .filter((i) => !removed.has(i));

  function removeTerm(index: number) {
    setRemoved((prev) => new Set(prev).add(index));
  }

  // Prendas de verdad, con foto, sacadas del catálogo de las tiendas.
  // Se pide acá y no dentro de cada sección porque el resultado lo usan
  // dos: la fila de prendas parecidas y las tarjetas de Instagram.
  const { grupos, flexibles, cargando: cargandoCatalogo } = useCatalogo(
    visibleIndices.map((i) => {
      const p = prendas[i];
      return {
        etiqueta: terms[i],
        // Si la IA no pudo decir el tipo, el término corto empieza por
        // la prenda igual ("vestido floral rojo").
        tipo: p?.tipo || terms[i].split(" ")[0],
        color: p?.color ?? null,
        // Todo lo que la distingue cuenta para encontrar la más parecida:
        // el estampado ("cerezas rojas..."), y detalles como "volantes"
        // o "botones dorados" suben en el orden a las que los tienen.
        rasgos: [
          p?.detalle,
          p?.estampado,
          p?.largo,
          p?.corte,
          p?.escote,
          p?.manga,
          p?.abertura,
          p?.tela,
          ...(p?.detalles ?? []),
        ].filter((r): r is string => !!r),
      };
    })
  );

  // Items para el opener multi-tab. Cada uno con su priceMaxCop si existe.
  const items: ShoppingItem[] = visibleIndices.map((i) => ({
    q: terms[i],
    priceMaxCop: prices[i] ?? null,
  }));

  // Total estimado por la IA (suma de los priceMaxCop de las prendas que
  // siguen visibles). Lo mostramos como confirmación visual del presupuesto.
  const totalEstimado: number = visibleIndices.reduce<number>(
    (acc, i) => (typeof prices[i] === "number" ? acc + (prices[i] as number) : acc),
    0
  );

  async function saveOutfit() {
    setSaving(true);
    try {
      const res = await fetchConDispositivo("/api/outfits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageUrl: data.imageUrl,
          tags: items.map((it) => it.q),
          pinterestUrl: data.pinterestUrl ?? null,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Error al guardar");
      setSaved(true);
      onGuardado?.();
      toast.success("¡Outfit guardado en tu perfil!");
    } catch (e: any) {
      toast.error(e.message ?? "No se pudo guardar");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-5">
      <div className="lg:col-span-2">
        <div className="overflow-hidden rounded-2xl border border-rosa-100 bg-white shadow-sm">
          {data.texto ? (
            // Búsqueda escrita: en vez de la foto, lo que escribió.
            <div className="flex min-h-[220px] flex-col justify-center gap-3 bg-gradient-to-br from-rosa-50 via-white to-rosa-100 p-6 sm:min-h-[320px] sm:p-8">
              <p className="text-xs font-semibold uppercase tracking-widest text-rosa-500">Lo que escribiste</p>
              <p className="font-display text-2xl leading-snug text-noche sm:text-3xl">“{data.texto}”</p>
            </div>
          ) : (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={data.imageUrl}
                alt="Outfit analizado"
                className="h-auto w-full object-cover"
              />
            </>
          )}
        </div>
      </div>

      <div className="lg:col-span-3">
        <div className="rounded-2xl border border-rosa-100 bg-white p-6 shadow-sm">
          <h2 className="font-display text-2xl text-noche">
            {data.texto ? "Esto fue lo que entendimos" : "Esto fue lo que vimos en la foto"}
          </h2>
          <p className="mt-1 text-sm text-noche/60">
            Toca cada prenda en <strong className="font-semibold text-noche">negrilla</strong> para ver su
            búsqueda en Google Imágenes, solo en las tiendas de la lista.
          </p>

          {terms.length === 0 ? (
            <p className="mt-5 rounded-xl bg-rosa-50 p-4 text-sm text-noche/70">
              No pudimos detectar prendas claras. Prueba con otra foto que
              enfoque mejor el outfit.
            </p>
          ) : visibleIndices.length > 0 ? (
            <div className="mt-5 flex flex-wrap gap-4">
              {visibleIndices.map((i) => {
                const p = prendas[i];
                // Facetas descriptivas que sí se pudieron determinar, sin
                // repetir: es común que Claude devuelva lo mismo en dos
                // campos (ej. detalle="cuero" y tela="cuero" en un bolso),
                // y mostrarlo dos veces se ve a error.
                const facetas = p
                  ? Array.from(
                      new Map(
                        [
                          p.largo,
                          p.corte,
                          p.escote,
                          p.manga,
                          p.abertura,
                          p.detalle,
                          p.tela,
                          p.ocasion,
                        ]
                          .filter((f): f is string => !!f)
                          .map((f) => [f.toLowerCase(), f])
                      ).values()
                    )
                  : [];
                return (
                  <div key={i} className="flex flex-col items-start gap-1.5">
                    <TagChip
                      term={terms[i]}
                      priceMaxCop={prices[i] ?? null}
                      excludeMerchants={excluded}
                      includeMerchants={allowed}
                      onRemove={() => removeTerm(i)}
                    />
                    {p && (
                      <div className="flex flex-col gap-0.5 pl-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-noche/50">
                          {p.tipo && (
                            <span className="font-medium text-noche/70">
                              {p.tipo}
                            </span>
                          )}
                          {[p.color, ...(p.coloresSecundarios ?? [])]
                            .filter((c): c is string => !!c)
                            .map((c) => (
                              <span key={c} className="inline-flex items-center gap-1">
                                <span
                                  className="h-2.5 w-2.5 rounded-full border border-noche/10"
                                  style={{ backgroundColor: colorAHex(c) }}
                                  aria-hidden
                                />
                                {c}
                              </span>
                            ))}
                          {/* Con la descripción completa, las facetas sueltas
                              sobran: ya están dichas abajo, en una frase. */}
                          {!p.descripcion &&
                            facetas.map((f) => <span key={f}>· {f}</span>)}
                        </div>
                        {p.descripcion && (
                          <p className="max-w-sm text-xs leading-relaxed text-noche/70">
                            {p.descripcion}
                          </p>
                        )}
                        {p.searchTermEspecifico && (
                          <a
                            href={googleShoppingUrl(p.searchTermEspecifico, {
                              excludeMerchants: excluded,
                              includeMerchants: allowed,
                            })}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[11px] text-rosa-600 underline-offset-2 hover:underline"
                            title={`Buscar exactamente "${p.searchTermEspecifico}" — más preciso, pero puede dar menos resultados`}
                          >
                            Búsqueda específica →
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="mt-5 rounded-xl bg-rosa-50 p-4 text-sm text-noche/70">
              Quitaste todas las prendas detectadas. Recarga la búsqueda si
              quieres empezar de nuevo.
            </p>
          )}

          {totalEstimado > 0 && (
            <p className="mt-4 text-xs text-rosa-600">
              Repartimos tu presupuesto: total estimado{" "}
              <strong>${totalEstimado.toLocaleString("es-CO")} COP</strong>.
            </p>
          )}

          {data.result.dominantColors.length > 0 && (
            <p className="mt-2 text-xs text-noche/40">
              Colores dominantes: {data.result.dominantColors.join(", ")}
            </p>
          )}

          {allowed.length > 0 ? (
            <p className="mt-1 text-xs text-noche/40">
              Buscando solo en: {allowed.join(", ")}
            </p>
          ) : (
            excluded.length > 0 && (
              <p className="mt-1 text-xs text-noche/40">
                Excluyendo: {excluded.join(", ")}
              </p>
            )
          )}

          <div className="mt-6 flex flex-wrap gap-3">
            {items.length > 0 && (
              <button
                onClick={() =>
                  abrirOutfitEnGoogleShopping(items, {
                    excludeMerchants: excluded,
                    includeMerchants: allowed,
                  })
                }
                className="rounded-full bg-noche px-5 py-2.5 text-sm font-medium text-white transition hover:bg-rosa-500"
                title="Abre una pestaña por cada prenda detectada"
              >
                Buscar todo el outfit ({items.length})
              </button>
            )}
            <button
              onClick={saveOutfit}
              disabled={saving || saved || items.length === 0}
              className="rounded-full border border-rosa-300 bg-white px-5 py-2.5 text-sm font-medium text-noche transition hover:border-rosa-400 hover:bg-rosa-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saved ? "Guardado ✓" : saving ? "Guardando..." : "Guardar outfit"}
            </button>
          </div>

          <TiendasInstagram
            tiendas={data.tiendasInstagram ?? []}
            categorias={
              // Solo las categorías de las prendas que siguen visibles —
              // si quitó el vestido, no tiene sentido seguir mostrando
              // tiendas de vestidos.
              visibleIndices
                .map((i) => prendas[i]?.categoria)
                .filter((c): c is ClosetCategory => !!c)
            }
            grupos={grupos}
            flexibles={flexibles}
          />
        </div>
      </div>

      {/* Prendas reales con foto y precio, del catálogo de las tiendas.
          Va después de la tarjeta principal y se pide aparte, para que
          bajar los catálogos no demore los resultados. Ocupa las 5
          columnas: es una fila propia debajo, no una columna al lado. */}
      <div className="lg:col-span-5">
        <ProductosSugeridos grupos={grupos} cargando={cargandoCatalogo} />
      </div>
    </div>
  );
}
