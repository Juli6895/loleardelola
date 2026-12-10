"use client";

import Link from "next/link";
import { useState } from "react";
import toast from "react-hot-toast";
import { fetchConDispositivo } from "@/lib/device-id";

// "Compartir mis outfits" en Mis outfits (diciembre de 2026): le comparte
// sus outfits guardados a otra persona que también tiene cuenta, por su
// correo, y enlaza a los que le compartieron a ella. Ver app/api/compartidos.
// Puede compartir todo o escoger qué outfits y qué prendas con corazón.

export type Persona = {
  id: string;
  nombre: string;
  email: string | null;
  todo?: boolean;
  outfitIds?: string[];
  prendas?: string[];
};
export type PrendaMia = { url: string; titulo: string; tienda: string; imagen: string | null };
type OutfitMio = { id: string; image_url: string; tags: string[] };

/** "Todo" o "2 outfits y 1 prenda". */
function queComparte(p: Persona): string {
  if (p.todo !== false) return "Todo";
  const o = p.outfitIds?.length ?? 0;
  const s = p.prendas?.length ?? 0;
  const partes = [o ? `${o} ${o === 1 ? "outfit" : "outfits"}` : "", s ? `${s} ${s === 1 ? "prenda" : "prendas"}` : ""].filter(Boolean);
  return partes.join(" y ") || "Nada";
}

export default function CompartirOutfits({
  conCuenta,
  listo,
  yoComparto,
  cuantosConmigo,
  onCambio,
  escoger = true,
  outfits = [],
  prendas = [],
}: {
  conCuenta: boolean;
  // false: falta la migración para escoger (solo se comparte todo).
  escoger?: boolean;
  outfits?: OutfitMio[];
  prendas?: PrendaMia[];
  // false: la migración de Supabase todavía no se ha corrido.
  listo: boolean;
  yoComparto: Persona[];
  cuantosConmigo: number;
  onCambio: () => void;
}) {
  const [email, setEmail] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [todo, setTodo] = useState(true);
  const [outfitsElegidos, setOutfitsElegidos] = useState<Set<string>>(new Set());
  const [prendasElegidas, setPrendasElegidas] = useState<Set<string>>(new Set());
  const elegidos = outfitsElegidos.size + prendasElegidas.size;
  const alternar = (s: Set<string>, v: string) => {
    const n = new Set(s);
    if (n.has(v)) n.delete(v);
    else n.add(v);
    return n;
  };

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
        body: JSON.stringify(
          todo
            ? { email: email.trim(), todo: true }
            : { email: email.trim(), todo: false, outfitIds: Array.from(outfitsElegidos), prendas: Array.from(prendasElegidas) }
        ),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? "No pudimos compartir.");
      toast.success(`Listo: ${j.persona?.nombre ?? "ella"} ya puede ver ${todo ? "tus outfits y tus prendas" : "lo que escogiste"}`);
      setEmail("");
      setTodo(true);
      setOutfitsElegidos(new Set());
      setPrendasElegidas(new Set());
      onCambio();
    } catch (err: any) {
      toast.error(err.message ?? "No pudimos compartir.", { duration: 6000 });
    } finally {
      setEnviando(false);
    }
  }

  /** Pone en el formulario lo que ya le comparte, para cambiarlo. */
  function cambiar(p: Persona) {
    setEmail(p.email ?? "");
    setTodo(p.todo !== false);
    setOutfitsElegidos(new Set(p.outfitIds ?? []));
    setPrendasElegidas(new Set(p.prendas ?? []));
    document.getElementById("correo-compartir")?.focus();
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
            Escribe el correo de una amiga que tenga cuenta: verá tus outfits guardados y tus prendas con corazón, todo o lo que escojas.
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
          <form onSubmit={compartir} className="mt-4 space-y-3">
            {escoger && (
              <div className="flex gap-2" role="radiogroup" aria-label="Qué compartir">
                {[
                  { v: true, t: "Compartir todo" },
                  { v: false, t: "Escoger qué compartir" },
                ].map((o) => (
                  <button
                    key={String(o.v)}
                    type="button"
                    role="radio"
                    aria-checked={todo === o.v}
                    onClick={() => setTodo(o.v)}
                    className={`rounded-full border px-4 py-1.5 text-xs font-medium transition ${
                      todo === o.v ? "border-noche bg-noche text-white" : "border-rosa-200 bg-white text-noche/70 hover:border-rosa-400"
                    }`}
                  >
                    {o.t}
                  </button>
                ))}
              </div>
            )}
            {escoger && !todo && (
              <div className="space-y-4 rounded-2xl border border-rosa-100 bg-rosa-50/40 p-3">
                <Escoger
                  titulo="Outfits guardados"
                  vacio="Todavía no has guardado outfits."
                  items={outfits.map((o) => ({ id: o.id, imagen: o.image_url, texto: o.tags.slice(0, 2).join(", ") || "Outfit" }))}
                  elegidos={outfitsElegidos}
                  onAlternar={(id) => setOutfitsElegidos((s) => alternar(s, id))}
                />
                <Escoger
                  titulo="Prendas con corazón"
                  vacio="Todavía no tienes prendas con corazón."
                  items={prendas.map((p) => ({ id: p.url, imagen: p.imagen, texto: p.titulo }))}
                  elegidos={prendasElegidas}
                  onAlternar={(url) => setPrendasElegidas((s) => alternar(s, url))}
                />
              </div>
            )}
          <div className="flex flex-col gap-2 sm:flex-row">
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
              disabled={enviando || !email.trim() || (!todo && elegidos === 0)}
              className="rounded-full bg-noche px-6 py-2.5 text-sm font-medium text-white transition hover:bg-rosa-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {enviando ? "Compartiendo…" : !todo && elegidos > 0 ? `Compartir ${elegidos}` : "Compartir"}
            </button>
          </div>
          </form>

          {yoComparto.length > 0 && (
            <div className="mt-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-noche/50">Los compartiste con</p>
              <ul className="mt-2 flex flex-wrap gap-2">
                {yoComparto.map((p) => (
                  <li key={p.id} className="flex items-center gap-2 rounded-full bg-rosa-50 py-1 pl-3 pr-1 text-sm text-noche/80">
                    {p.nombre}
                    {escoger && (
                      <button
                        type="button"
                        onClick={() => cambiar(p)}
                        title="Cambiar lo que le compartes"
                        className="rounded-full bg-white px-2 py-0.5 text-[11px] text-noche/55 transition hover:text-noche"
                      >
                        {queComparte(p)} · cambiar
                      </button>
                    )}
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

/** Una lista de fotos para marcar cuáles se comparten. */
function Escoger({
  titulo,
  vacio,
  items,
  elegidos,
  onAlternar,
}: {
  titulo: string;
  vacio: string;
  items: Array<{ id: string; imagen: string | null; texto: string }>;
  elegidos: Set<string>;
  onAlternar: (id: string) => void;
}) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wide text-noche/50">
        {titulo}
        {items.length > 0 && <span className="font-normal normal-case tracking-normal"> · toca para escoger</span>}
      </p>
      {items.length === 0 ? (
        <p className="mt-1 text-sm text-noche/50">{vacio}</p>
      ) : (
        <ul className="mt-2 flex gap-2 overflow-x-auto pb-1">
          {items.map((it) => {
            const si = elegidos.has(it.id);
            return (
              <li key={it.id} className="w-20 shrink-0">
                <button
                  type="button"
                  onClick={() => onAlternar(it.id)}
                  aria-pressed={si}
                  title={it.texto}
                  className={`relative block aspect-[3/4] w-full overflow-hidden rounded-xl bg-rosa-100 ring-2 transition ${
                    si ? "ring-rosa-500" : "ring-transparent opacity-70 hover:opacity-100"
                  }`}
                >
                  {it.imagen && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={it.imagen} alt="" className="h-full w-full object-cover" loading="lazy" />
                  )}
                  <span
                    aria-hidden
                    className={`absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full text-[11px] ${
                      si ? "bg-rosa-500 text-white" : "border border-white bg-white/70 text-transparent"
                    }`}
                  >
                    ✓
                  </span>
                </button>
                <p className="mt-1 line-clamp-2 text-[11px] leading-tight text-noche/60">{it.texto}</p>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
