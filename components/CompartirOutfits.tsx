"use client";

import Link from "next/link";
import { useState } from "react";
import toast from "react-hot-toast";
import { fetchConDispositivo } from "@/lib/device-id";

// "Compartir mis outfits" en Mis outfits (diciembre de 2026): le comparte
// sus outfits guardados a otra persona que también tiene cuenta, por su
// correo, y enlaza a los que le compartieron a ella. Ver app/api/compartidos.

export type Persona = { id: string; nombre: string; email: string | null };

export default function CompartirOutfits({
  conCuenta,
  listo,
  yoComparto,
  cuantosConmigo,
  onCambio,
}: {
  conCuenta: boolean;
  // false: la migración de Supabase todavía no se ha corrido.
  listo: boolean;
  yoComparto: Persona[];
  cuantosConmigo: number;
  onCambio: () => void;
}) {
  const [email, setEmail] = useState("");
  const [enviando, setEnviando] = useState(false);

  if (!conCuenta) {
    return (
      <section className="rounded-2xl border border-rosa-100 bg-white p-6 shadow-sm">
        <h2 className="font-display text-2xl text-noche">Comparte tus outfits</h2>
        <p className="mt-1 text-sm text-noche/65">
          Entra con tu correo para compartir tus outfits guardados con tus amigas y ver los que ellas te comparten. Las dos
          necesitan tener cuenta en LoleardLola.
        </p>
        <Link
          href="/entrar?volver=/mis-outfits"
          className="mt-4 inline-block rounded-full bg-noche px-5 py-2.5 text-sm font-medium text-white transition hover:bg-rosa-500"
        >
          Entrar con mi correo
        </Link>
      </section>
    );
  }

  async function compartir(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) return;
    setEnviando(true);
    try {
      const res = await fetchConDispositivo("/api/compartidos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? "No pudimos compartir.");
      toast.success(`Listo: ${j.persona?.nombre ?? "ella"} ya puede ver tus outfits`);
      setEmail("");
      onCambio();
    } catch (err: any) {
      toast.error(err.message ?? "No pudimos compartir.", { duration: 6000 });
    } finally {
      setEnviando(false);
    }
  }

  async function dejarDeCompartir(p: Persona) {
    if (!confirm(`¿Dejar de compartirle tus outfits a ${p.nombre}?`)) return;
    await fetchConDispositivo(`/api/compartidos?para=${encodeURIComponent(p.id)}`, { method: "DELETE" }).catch(() => null);
    onCambio();
  }

  return (
    <section className="rounded-2xl border border-rosa-100 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl text-noche">Comparte tus outfits</h2>
          <p className="mt-1 text-sm text-noche/65">
            Escribe el correo de una amiga que tenga cuenta: verá tus outfits guardados y te dirá cuáles le gustan.
          </p>
        </div>
        <Link
          href="/mis-outfits/compartidos"
          className="shrink-0 rounded-full border border-rosa-200 px-4 py-2 text-sm font-medium text-noche transition hover:border-rosa-400 hover:bg-rosa-50"
        >
          Outfits compartidos conmigo{cuantosConmigo > 0 ? ` (${cuantosConmigo})` : ""} →
        </Link>
      </div>

      {!listo ? (
        <p className="mt-4 rounded-xl bg-rosa-50/70 px-4 py-3 text-sm text-noche/60">Compartir outfits estará listo muy pronto.</p>
      ) : (
        <>
          <form onSubmit={compartir} className="mt-4 flex flex-col gap-2 sm:flex-row">
            <label htmlFor="correo-compartir" className="sr-only">
              Correo de la persona
            </label>
            <input
              id="correo-compartir"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="correo@ejemplo.com"
              disabled={enviando}
              className="flex-1 rounded-full border border-rosa-200 bg-rosa-50/40 px-5 py-2.5 text-sm outline-none transition placeholder:text-noche/35 focus:border-rosa-400 focus:bg-white disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={enviando || !email.trim()}
              className="rounded-full bg-noche px-6 py-2.5 text-sm font-medium text-white transition hover:bg-rosa-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {enviando ? "Compartiendo…" : "Compartir"}
            </button>
          </form>

          {yoComparto.length > 0 && (
            <div className="mt-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-noche/50">Los compartiste con</p>
              <ul className="mt-2 flex flex-wrap gap-2">
                {yoComparto.map((p) => (
                  <li key={p.id} className="flex items-center gap-2 rounded-full bg-rosa-50 py-1 pl-3 pr-1 text-sm text-noche/80">
                    {p.nombre}
                    <button
                      type="button"
                      onClick={() => dejarDeCompartir(p)}
                      aria-label={`Dejar de compartir con ${p.nombre}`}
                      className="flex h-6 w-6 items-center justify-center rounded-full text-noche/40 transition hover:bg-white hover:text-noche"
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </section>
  );
}
