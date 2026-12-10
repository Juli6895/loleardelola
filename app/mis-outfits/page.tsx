"use client";

import { useEffect, useState } from "react";
import SubNavCuenta from "@/components/SubNavCuenta";
import EncabezadoSeccion from "@/components/EncabezadoSeccion";
import toast from "react-hot-toast";
import OutfitCard from "@/components/OutfitCard";
import { fetchConDispositivo } from "@/lib/device-id";
import type { Outfit, TiendaInstagram } from "@/types";
import MisAvisos from "@/components/MisAvisos";
import { useAnotarUnaVez } from "@/lib/use-evento";
import CompartirOutfits, { type Persona, type PrendaMia } from "@/components/CompartirOutfits";
import { PulgarAbajo, PulgarArriba } from "@/components/Pulgares";

type Compartidos = {
  conCuenta: boolean;
  listo?: boolean;
  escoger?: boolean;
  misPrendas?: PrendaMia[];
  yoComparto: Persona[];
  conmigo: Array<{ id: string; outfits: unknown[]; prendas?: unknown[] }>;
  reacciones: Record<string, { si: number; no: number }>;
};

// Página "Mis Outfits": outfits guardados en este dispositivo.
// La sección de boards de Pinterest quedó para la fase del login.
export default function MisOutfitsPage() {
  useAnotarUnaVez("outfits_visto");
  const [outfits, setOutfits] = useState<Outfit[] | null>(null);
  // Config de administración (config/*.txt). Se pasa a OutfitCard para que
  // las URLs de Google Shopping respeten exclusiones y/o la restricción a
  // una lista cerrada de comercios.
  const [excludedMerchants, setExcludedMerchants] = useState<string[]>([]);
  const [allowedMerchants, setAllowedMerchants] = useState<string[]>([]);
  const [tiendasInstagram, setTiendasInstagram] = useState<TiendaInstagram[]>([]);
  // Compartir con otras cuentas y los me gusta que recibieron sus outfits.
  const [compartidos, setCompartidos] = useState<Compartidos | null>(null);
  function cargarCompartidos() {
    fetchConDispositivo("/api/compartidos")
      .then((r) => r.json())
      .then(setCompartidos)
      .catch(() => setCompartidos(null));
  }
  useEffect(cargarCompartidos, []);

  useEffect(() => {
    fetchConDispositivo("/api/outfits")
      .then((r) => r.json())
      .then((j) => setOutfits(j.outfits ?? []))
      .catch(() => setOutfits([]));
  }, []);

  // Carga la lista de exclusiones una sola vez al montar (cacheable a nivel
  // de browser por /api/config/route.ts).
  useEffect(() => {
    fetch("/api/config")
      .then((r) => r.json())
      .then((j) => {
        setExcludedMerchants(j.excludedMerchants ?? []);
        setAllowedMerchants(j.allowedMerchants ?? []);
        setTiendasInstagram(j.tiendasInstagram ?? []);
      })
      .catch(() => {
        setExcludedMerchants([]);
        setAllowedMerchants([]);
      });
  }, []);

  async function handleDelete(id: string) {
    if (!confirm("¿Seguro que quieres eliminar este outfit?")) return;
    try {
      const res = await fetchConDispositivo(`/api/outfits?id=${id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Error al eliminar");
      setOutfits((prev) => prev?.filter((o) => o.id !== id) ?? null);
      toast.success("Outfit eliminado");
    } catch {
      toast.error("No se pudo eliminar");
    }
  }

  return (
    <div className="space-y-12">
      <EncabezadoSeccion titulo="Mis" destacado="outfits" frase="Los looks que guardaste y las prendas que te gustan." />

      <MisAvisos />

      {compartidos && (
        <CompartirOutfits
          conCuenta={compartidos.conCuenta}
          listo={compartidos.listo !== false}
          yoComparto={compartidos.yoComparto}
          cuantosConmigo={compartidos.conmigo.reduce((n, p) => n + p.outfits.length + (p.prendas?.length ?? 0), 0)}
          onCambio={cargarCompartidos}
          escoger={compartidos.escoger !== false}
          outfits={outfits ?? []}
          prendas={compartidos.misPrendas ?? []}
        />
      )}

      <section>
        <h2 className="font-display text-2xl text-noche">
          Tus outfits guardados
        </h2>

        {outfits === null ? (
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className="aspect-[3/4] animate-pulse-rosa rounded-2xl bg-rosa-100"
              />
            ))}
          </div>
        ) : outfits.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-rosa-200 bg-white p-10 text-center">
            <p className="text-noche/60">
              Todavía no has guardado ningún outfit.
            </p>
            <a
              href="/buscar"
              className="mt-4 inline-block rounded-full bg-noche px-6 py-2.5 text-sm font-medium text-white hover:bg-rosa-500"
            >
              Buscar mi primer outfit
            </a>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {outfits.map((o) => (
              <OutfitCard
                key={o.id}
                outfit={o}
                onDelete={handleDelete}
                excludeMerchants={excludedMerchants}
                includeMerchants={allowedMerchants}
                tiendasInstagram={tiendasInstagram}
                pie={<ReaccionesRecibidas r={compartidos?.reacciones[o.id]} />}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

/** Cuántas de las personas a las que se los compartió les dieron me gusta. */
function ReaccionesRecibidas({ r }: { r?: { si: number; no: number } }) {
  if (!r || r.si + r.no === 0) return null;
  return (
    <p className="flex items-center gap-3 rounded-xl bg-rosa-50/70 px-3 py-2 text-xs text-noche/70">
      <span className="flex items-center gap-1 font-semibold text-rosa-600">
        <PulgarArriba className="h-4 w-4" /> {r.si}
      </span>
      <span className="flex items-center gap-1 text-noche/50">
        <PulgarAbajo className="h-4 w-4" /> {r.no}
      </span>
      <span>de a quienes se lo compartiste</span>
    </p>
  );
}
