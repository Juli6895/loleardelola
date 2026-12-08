"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { fetchConDispositivo } from "@/lib/device-id";
import type { PerfilSilueta } from "@/types";

// =====================================================================
// La asesora que conversa, en Mi perfil (lib/asesora.ts). En vez del
// formulario, la clienta responde conversando y al final queda su
// perfil guardado. La conversación vive en este navegador (localStorage)
// para que no se pierda si cambia de página; se borra al terminar.
// =====================================================================

type Mensaje = { rol: "asesora" | "clienta"; texto: string };
type Guardado = { mensajes: Mensaje[]; datos: Record<string, unknown>; opciones: string[] };

const LLAVE = "loleardelola:asesora";

function leer(): Guardado | null {
  try {
    const g = JSON.parse(localStorage.getItem(LLAVE) ?? "null");
    return g && Array.isArray(g.mensajes) ? g : null;
  } catch {
    return null;
  }
}

export default function AsesoraChat({ onPerfil }: { onPerfil: (p: PerfilSilueta) => void }) {
  const [abierta, setAbierta] = useState(false);
  const [mensajes, setMensajes] = useState<Mensaje[]>([]);
  const [datos, setDatos] = useState<Record<string, unknown>>({});
  const [opciones, setOpciones] = useState<string[]>([]);
  const [texto, setTexto] = useState("");
  const [pensando, setPensando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [terminada, setTerminada] = useState<{ conMembresia: boolean } | null>(null);
  const abajo = useRef<HTMLDivElement>(null);

  // Si dejó una conversación a medias, se retoma.
  useEffect(() => {
    const g = leer();
    if (g && g.mensajes.length > 0) {
      setMensajes(g.mensajes);
      setDatos(g.datos ?? {});
      setOpciones(g.opciones ?? []);
      setAbierta(true);
    }
  }, []);

  useEffect(() => {
    abajo.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [mensajes, pensando]);

  async function enviar(lista: Mensaje[], datosAntes: Record<string, unknown>) {
    setPensando(true);
    setError(null);
    setOpciones([]);
    try {
      const res = await fetchConDispositivo("/api/asesora", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mensajes: lista, datos: datosAntes }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error ?? "La asesora no pudo responder. Intenta de nuevo.");
      const nueva = [...lista, { rol: "asesora" as const, texto: j.mensaje as string }];
      setMensajes(nueva);
      setDatos(j.datos ?? {});
      setOpciones(j.opciones ?? []);
      if (j.terminado) {
        try {
          localStorage.removeItem(LLAVE);
        } catch {}
        setTerminada({ conMembresia: !!j.conMembresia });
        if (j.perfil) onPerfil(j.perfil);
      } else {
        try {
          localStorage.setItem(LLAVE, JSON.stringify({ mensajes: nueva, datos: j.datos ?? {}, opciones: j.opciones ?? [] }));
        } catch {}
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Algo salió mal");
    } finally {
      setPensando(false);
    }
  }

  function empezar() {
    setAbierta(true);
    setTerminada(null);
    setMensajes([]);
    setDatos({});
    enviar([], {});
  }

  function responder(t: string) {
    const limpio = t.trim();
    if (!limpio || pensando) return;
    const lista = [...mensajes, { rol: "clienta" as const, texto: limpio }];
    setMensajes(lista);
    setTexto("");
    enviar(lista, datos);
  }

  function empezarDeNuevo() {
    try {
      localStorage.removeItem(LLAVE);
    } catch {}
    empezar();
  }

  if (!abierta) {
    return (
      <div className="flex flex-col gap-4 rounded-2xl border border-rosa-100 bg-gradient-to-br from-rosa-50 to-white p-6 shadow-sm sm:flex-row sm:items-center sm:p-8">
        <div className="flex-1">
          <p className="font-display text-xl text-noche">¿Prefieres conversarlo?</p>
          <p className="mt-1 text-sm text-noche/70">
            Tu asesora te hace las preguntas una por una, como en una cita de asesoría. Al final queda tu perfil
            listo para tu manual de estilo.
          </p>
        </div>
        <button
          type="button"
          onClick={empezar}
          className="whitespace-nowrap rounded-full bg-noche px-5 py-2.5 text-sm font-medium text-white transition hover:bg-rosa-500"
        >
          Conversar con mi asesora
        </button>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-rosa-100 bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-rosa-100 bg-rosa-50/60 px-5 py-3">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-noche font-display text-white">L</span>
          <div>
            <p className="font-display text-base text-noche">Tu asesora</p>
            <p className="text-xs text-noche/50">{pensando ? "Escribiendo…" : "LoleardLola"}</p>
          </div>
        </div>
        {mensajes.length > 1 && !pensando && (
          <button type="button" onClick={empezarDeNuevo} className="text-xs text-noche/50 underline hover:text-noche">
            Empezar de nuevo
          </button>
        )}
      </div>

      <div className="max-h-[26rem] space-y-3 overflow-y-auto px-4 py-5 sm:px-6">
        {mensajes.map((m, i) => (
          <div key={i} className={`flex ${m.rol === "clienta" ? "justify-end" : "justify-start"}`}>
            <p
              className={`max-w-[85%] whitespace-pre-line rounded-2xl px-4 py-2.5 text-sm ${
                m.rol === "clienta" ? "rounded-br-md bg-noche text-white" : "rounded-bl-md bg-rosa-50 text-noche/85"
              }`}
            >
              {m.texto}
            </p>
          </div>
        ))}
        {pensando && (
          <div className="flex justify-start">
            <p className="flex gap-1 rounded-2xl rounded-bl-md bg-rosa-50 px-4 py-3">
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  className="h-2 w-2 animate-bounce rounded-full bg-rosa-300"
                  style={{ animationDelay: `${i * 150}ms` }}
                />
              ))}
            </p>
          </div>
        )}
        {error && (
          <div className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}{" "}
            <button
              type="button"
              onClick={() => enviar(mensajes, datos)}
              className="font-medium underline"
            >
              Intentar de nuevo
            </button>
          </div>
        )}
        <div ref={abajo} />
      </div>

      {terminada ? (
        <div className="border-t border-rosa-100 bg-rosa-50/40 px-5 py-4 text-sm text-noche/75">
          <p className="font-medium text-noche">Tu perfil quedó guardado.</p>
          {terminada.conMembresia ? (
            <p className="mt-1">
              Ya puedes{" "}
              <a href="#manual" className="font-medium text-rosa-600 underline">
                armar tu manual de estilo
              </a>{" "}
              con todo lo que me contaste.
            </p>
          ) : (
            <p className="mt-1">
              Con la membresía armo tu manual de estilo completo con todo lo que me contaste.{" "}
              <Link href="/membresia" className="font-medium text-rosa-600 underline">
                Ve a Membresía
              </Link>
            </p>
          )}
        </div>
      ) : (
        <div className="border-t border-rosa-100 px-4 py-3 sm:px-6">
          {opciones.length > 0 && !pensando && (
            <div className="mb-3 flex flex-wrap gap-2">
              {opciones.map((o) => (
                <button
                  key={o}
                  type="button"
                  onClick={() => responder(o)}
                  className="rounded-full border border-rosa-200 bg-white px-3 py-1.5 text-xs text-noche transition hover:border-noche"
                >
                  {o}
                </button>
              ))}
            </div>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              responder(texto);
            }}
            className="flex gap-2"
          >
            <input
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              maxLength={500}
              placeholder="Escribe tu respuesta…"
              disabled={pensando}
              className="flex-1 rounded-full border border-rosa-200 px-4 py-2 text-sm outline-none focus:border-noche disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={pensando || !texto.trim()}
              className="rounded-full bg-noche px-4 py-2 text-sm font-medium text-white transition hover:bg-rosa-500 disabled:opacity-40"
            >
              Enviar
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
