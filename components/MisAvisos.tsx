"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { fetchConDispositivo } from "@/lib/device-id";
import { marcarSeguida } from "@/lib/use-avisos";

type Seguimiento = {
  url: string;
  titulo: string;
  tienda: string;
  imagen: string | null;
  precio_inicial: number;
  precio_ultimo: number;
  avisado_at: string | null;
};

const pesos = (n: number) => "$" + n.toLocaleString("es-CO");

/**
 * Cuánto suman, a precio de hoy, las prendas con corazón (diciembre de
 * 2026, pedido de Juliana), y cuánto menos que cuando las marcó.
 */
function Total({ lista }: { lista: Seguimiento[] }) {
  const hoy = lista.reduce((s, x) => s + (x.precio_ultimo || 0), 0);
  const antes = lista.reduce((s, x) => s + (x.precio_inicial || 0), 0);
  const ahorro = antes - hoy;
  return (
    <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2 rounded-2xl bg-rosa-50/70 px-4 py-3">
      <p className="text-sm text-noche/70">
        Total de tus {lista.length === 1 ? "prenda" : `${lista.length} prendas`} con corazón
      </p>
      <p className="text-right">
        <span className="font-display text-2xl tabular-nums text-noche">{pesos(hoy)}</span>
        {ahorro > 0 && <span className="block text-xs text-rosa-600">{pesos(ahorro)} menos que cuando las marcaste</span>}
      </p>
    </div>
  );
}

/** Las prendas con "Avísame si baja", con el precio de cuando las marcó y el de hoy. */
export default function MisAvisos() {
  const [lista, setLista] = useState<Seguimiento[] | null>(null);
  const [puede, setPuede] = useState(false);
  // Con cuenta gratis, de cuántas se avisa. null: de todas.
  const [limite, setLimite] = useState<number | null>(null);

  useEffect(() => {
    fetchConDispositivo("/api/seguimientos")
      .then((r) => r.json())
      .then((j) => {
        setPuede(!!j.puede);
        setLimite(j.limiteAvisos ?? null);
        setLista(j.seguimientos ?? []);
      })
      .catch(() => setLista([]));
  }, []);

  async function comprada(s: Seguimiento) {
    const res = await fetchConDispositivo("/api/seguimientos", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: s.url, comprada: true }),
    }).catch(() => null);
    if (!res?.ok) {
      toast.error("No pudimos guardarla. Intenta de nuevo.");
      return;
    }
    setLista((l) => l?.filter((x) => x.url !== s.url) ?? null);
    marcarSeguida(s.url, false);
    toast.success("¡Qué bien! La quitamos de tu lista");
  }

  async function dejar(url: string) {
    await fetchConDispositivo(`/api/seguimientos?url=${encodeURIComponent(url)}`, { method: "DELETE" });
    setLista((l) => l?.filter((s) => s.url !== url) ?? null);
    marcarSeguida(url, false);
    toast("Ya no te avisamos de esta prenda");
  }

  if (!puede || !lista) return null;

  return (
    <section>
      <h2 className="font-display text-2xl text-noche">Te avisamos si bajan</h2>
      <p className="mt-1 text-sm text-noche/60">
        Revisamos su precio todos los días. Si baja 10% o más desde que la marcaste, te llega una
        notificación en tu app, o un correo si no tienes las notificaciones activadas.
      </p>
      {limite !== null && lista.length > limite && (
        <p className="mt-2 text-sm text-noche/60">
          Con tu cuenta gratis te avisamos de las {limite} más recientes. Para recibir los avisos de todas,{" "}
          <Link href="/membresia" className="font-medium text-rosa-600 underline">
            paga la membresía
          </Link>
          .
        </p>
      )}
      {lista.length === 0 ? (
        <p className="mt-4 rounded-xl bg-rosa-50/60 p-4 text-sm text-noche/60">
          Toca el corazón en cualquier prenda de tienda (al buscar, en tu clóset o en las promociones)
          y aparece acá.
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-rosa-100 rounded-2xl border border-rosa-100 bg-white">
          {lista.map((s) => {
            const bajo = s.precio_ultimo < s.precio_inicial;
            return (
              <li key={s.url} className="flex items-center gap-3 p-3">
                {s.imagen ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={s.imagen} alt="" className="h-16 w-12 shrink-0 rounded-lg bg-rosa-50 object-cover" />
                ) : (
                  <span className="h-16 w-12 shrink-0 rounded-lg bg-rosa-50" />
                )}
                <a href={s.url} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-noche">{s.titulo}</p>
                  <p className="text-xs text-noche/50">{s.tienda}</p>
                  <p className="mt-0.5 text-xs tabular-nums">
                    <span className={bajo ? "font-semibold text-rosa-600" : "text-noche/70"}>
                      Hoy {pesos(s.precio_ultimo)}
                    </span>
                    {bajo && <span className="text-noche/40"> · la marcaste en {pesos(s.precio_inicial)}</span>}
                  </p>
                </a>
                <div className="flex shrink-0 flex-col gap-1.5 sm:flex-row">
                  <button
                    onClick={() => comprada(s)}
                    className="rounded-full bg-noche px-3 py-1 text-xs font-medium text-white transition hover:bg-rosa-500"
                  >
                    Comprada
                  </button>
                  <button
                    onClick={() => dejar(s.url)}
                    className="rounded-full border border-rosa-200 px-3 py-1 text-xs text-noche/60 transition hover:border-rosa-400 hover:text-noche"
                  >
                    Dejar de seguir
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {lista.length > 0 && <Total lista={lista} />}
    </section>
  );
}
