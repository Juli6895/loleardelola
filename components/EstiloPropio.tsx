"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { fetchConDispositivo } from "@/lib/device-id";
import { colorAHex } from "@/lib/color-swatch";
import type { ResumenEstilo } from "@/lib/estilo-propio";

// "Tu estilo propio" en Mi perfil (diciembre de 2026): lo que se va
// armando con sus me gusta y no me gusta en las combinaciones del clóset
// (lib/estilo-propio.ts).

const pesos = (n: number) => "$" + n.toLocaleString("es-CO");
const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

export default function EstiloPropio() {
  const [r, setR] = useState<ResumenEstilo | null>(null);

  useEffect(() => {
    fetchConDispositivo("/api/estilo-propio")
      .then((res) => res.json())
      .then((j) => setR(j.resumen ?? null))
      .catch(() => setR(null));
  }, []);

  if (!r) return null;

  return (
    <section className="rounded-2xl border border-rosa-100 bg-white p-6 shadow-sm sm:p-8">
      <p className="text-xs font-medium uppercase tracking-widest text-rosa-500">Se arma con tus votos</p>
      <h2 className="mt-1 font-display text-2xl text-noche">Tu estilo propio</h2>

      {r.total === 0 ? (
        <p className="mt-2 text-sm text-noche/65">
          Cuando busques combinaciones en{" "}
          <Link href="/mi-closet" className="font-medium text-rosa-600 underline">
            Mi clóset
          </Link>
          , dale me gusta o no me gusta a las prendas que te sugerimos. Con cada voto aprendemos lo que te gusta y aquí se va
          armando tu estilo, para sugerirte cada vez mejor.
        </p>
      ) : (
        <div className="mt-4 space-y-5">
          {r.colores.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-noche/50">Los colores que más te gustan</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {r.colores.map((c) => (
                  <span key={c.nombre} className="flex items-center gap-1.5 rounded-full bg-rosa-50 px-3 py-1 text-xs text-noche/75">
                    <span className="h-3.5 w-3.5 rounded-full border border-noche/10" style={{ backgroundColor: colorAHex(c.nombre) }} aria-hidden />
                    {mayuscula(c.nombre)}
                  </span>
                ))}
              </div>
            </div>
          )}

          {r.tipos.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-noche/50">Las prendas que más eliges</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {r.tipos.map((t) => (
                  <span key={t.nombre} className="rounded-full bg-rosa-50 px-3 py-1 text-xs text-noche/75">
                    {mayuscula(t.nombre)}
                  </span>
                ))}
              </div>
            </div>
          )}

          {r.coloresQueEvita.length > 0 && (
            <p className="text-xs text-noche/55">
              Casi nunca te gusta: {r.coloresQueEvita.map((c) => c.nombre).join(", ")}. No te los sugerimos tanto.
            </p>
          )}

          {r.leGustan.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-noche/50">Lo que te ha gustado</p>
              <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-6">
                {r.leGustan.map((v) => (
                  <a key={v.url} href={v.url} target="_blank" rel="noopener noreferrer" className="overflow-hidden rounded-lg border border-rosa-100">
                    {v.imagen ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={v.imagen} alt={v.titulo} className="aspect-[3/4] w-full object-cover" loading="lazy" />
                    ) : (
                      <div className="aspect-[3/4] w-full bg-rosa-50" />
                    )}
                    <p className="truncate px-1.5 pt-1 text-[10px] font-semibold uppercase text-rosa-600">{v.tienda}</p>
                    <p className="px-1.5 pb-1.5 text-[11px] font-semibold text-noche">{v.precioCop ? pesos(v.precioCop) : ""}</p>
                  </a>
                ))}
              </div>
            </div>
          )}

          <p className="text-xs text-noche/45">
            Llevas {r.total} {r.total === 1 ? "voto" : "votos"}. Lo usamos en tus combinaciones y en tu manual de estilo.
          </p>
        </div>
      )}
    </section>
  );
}
