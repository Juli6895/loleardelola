"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import EncabezadoSeccion from "@/components/EncabezadoSeccion";
import OutfitCard from "@/components/OutfitCard";
import { PulgarAbajo, PulgarArriba } from "@/components/Pulgares";
import { fetchConDispositivo } from "@/lib/device-id";
import { useAnotarUnaVez } from "@/lib/use-evento";
import type { Outfit, TiendaInstagram } from "@/types";

// Outfits que otras personas le compartieron (diciembre de 2026). A cada
// uno le da me gusta o no me gusta, y quien lo compartió ve cuántas le
// dieron cada uno (app/api/compartidos).

type Reaccion = "si" | "no" | null;
type OutfitCompartido = Outfit & { miReaccion: Reaccion };
type Prenda = { url: string; titulo: string; tienda: string; imagen: string | null; precio_ultimo: number; precio_inicial: number };
type Persona = { id: string; nombre: string; outfits: OutfitCompartido[]; prendas?: Prenda[] };

const pesos = (n: number) => "$" + n.toLocaleString("es-CO");

export default function OutfitsCompartidosPage() {
  useAnotarUnaVez("compartidos_visto");
  const [datos, setDatos] = useState<{ conCuenta: boolean; conmigo: Persona[] } | null>(null);
  const [tiendasInstagram, setTiendasInstagram] = useState<TiendaInstagram[]>([]);
  const [listas, setListas] = useState<{ excluded: string[]; allowed: string[] }>({ excluded: [], allowed: [] });

  useEffect(() => {
    fetchConDispositivo("/api/compartidos")
      .then((r) => r.json())
      .then((j) => setDatos({ conCuenta: !!j.conCuenta, conmigo: j.conmigo ?? [] }))
      .catch(() => setDatos({ conCuenta: false, conmigo: [] }));
    fetch("/api/config")
      .then((r) => r.json())
      .then((j) => {
        setTiendasInstagram(j.tiendasInstagram ?? []);
        setListas({ excluded: j.excludedMerchants ?? [], allowed: j.allowedMerchants ?? [] });
      })
      .catch(() => {});
  }, []);

  async function reaccionar(outfitId: string, actual: Reaccion, nueva: "si" | "no") {
    // Tocar la misma otra vez la quita.
    const reaccion: Reaccion = actual === nueva ? null : nueva;
    const cambiar = (r: Reaccion) =>
      setDatos((d) =>
        d && {
          ...d,
          conmigo: d.conmigo.map((p) => ({
            ...p,
            outfits: p.outfits.map((o) => (o.id === outfitId ? { ...o, miReaccion: r } : o)),
          })),
        }
      );
    cambiar(reaccion);
    const res = await fetchConDispositivo("/api/compartidos", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ outfitId, reaccion }),
    }).catch(() => null);
    if (!res?.ok) {
      cambiar(actual);
      toast.error("No pudimos guardar tu reacción.");
    }
  }

  return (
    <div className="space-y-10">
      <EncabezadoSeccion titulo="Outfits" destacado="compartidos" frase="Los looks y las prendas que tus amigas guardaron y te compartieron." />

      <p>
        <Link href="/mis-outfits" className="text-sm font-medium text-rosa-600 underline-offset-2 hover:underline">
          ← Volver a mis outfits
        </Link>
      </p>

      {datos === null ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="aspect-[3/4] animate-pulse-rosa rounded-2xl bg-rosa-100" />
          ))}
        </div>
      ) : !datos.conCuenta ? (
        <div className="rounded-2xl border border-dashed border-rosa-200 bg-white p-10 text-center">
          <p className="text-noche/60">Entra con tu correo para ver los outfits que te comparten.</p>
          <Link
            href="/entrar?volver=/mis-outfits/compartidos"
            className="mt-4 inline-block rounded-full bg-noche px-6 py-2.5 text-sm font-medium text-white hover:bg-rosa-500"
          >
            Entrar con mi correo
          </Link>
        </div>
      ) : datos.conmigo.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-rosa-200 bg-white p-10 text-center">
          <p className="text-noche/60">
            Todavía nadie te ha compartido sus outfits. Cuando una amiga te los comparta con tu correo, aparecen aquí.
          </p>
        </div>
      ) : (
        datos.conmigo.map((p) => (
          <section key={p.id}>
            <h2 className="font-display text-2xl text-noche">Lo que te compartió {p.nombre}</h2>
            {(p.prendas?.length ?? 0) > 0 && (
              <div className="mt-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-noche/50">Sus prendas con corazón</p>
                <ul className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
                  {p.prendas!.map((s) => (
                    <li key={s.url}>
                      <a href={s.url} target="_blank" rel="noopener noreferrer" className="group block">
                        <span className="block aspect-[3/4] overflow-hidden rounded-xl bg-rosa-50">
                          {s.imagen && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={s.imagen} alt="" className="h-full w-full object-cover transition group-hover:scale-105" loading="lazy" />
                          )}
                        </span>
                        <span className="mt-1 block truncate text-xs font-medium text-noche">{s.titulo}</span>
                        <span className="block text-[11px] text-noche/50">
                          {s.tienda} · <span className={s.precio_ultimo < s.precio_inicial ? "font-semibold text-rosa-600" : ""}>{pesos(s.precio_ultimo)}</span>
                        </span>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {p.outfits.length === 0 ? (
              (p.prendas?.length ?? 0) === 0 && <p className="mt-3 text-sm text-noche/55">{p.nombre} todavía no ha guardado outfits.</p>
            ) : (
              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {p.outfits.map((o) => (
                  <OutfitCard
                    key={o.id}
                    outfit={o}
                    excludeMerchants={listas.excluded}
                    includeMerchants={listas.allowed}
                    tiendasInstagram={tiendasInstagram}
                    pie={
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => reaccionar(o.id, o.miReaccion, "si")}
                          aria-pressed={o.miReaccion === "si"}
                          className={`flex flex-1 items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs font-medium transition ${
                            o.miReaccion === "si" ? "bg-rosa-500 text-white" : "bg-rosa-50 text-noche/75 hover:bg-rosa-100"
                          }`}
                        >
                          <PulgarArriba /> {o.miReaccion === "si" ? "Te gusta" : "Me gusta"}
                        </button>
                        <button
                          type="button"
                          onClick={() => reaccionar(o.id, o.miReaccion, "no")}
                          aria-pressed={o.miReaccion === "no"}
                          aria-label="No me gusta"
                          title="No me gusta"
                          className={`flex items-center justify-center rounded-full px-4 py-2 transition ${
                            o.miReaccion === "no" ? "bg-noche text-white" : "bg-noche/5 text-noche/60 hover:bg-noche/10"
                          }`}
                        >
                          <PulgarAbajo />
                        </button>
                      </div>
                    }
                  />
                ))}
              </div>
            )}
          </section>
        ))
      )}
    </div>
  );
}
