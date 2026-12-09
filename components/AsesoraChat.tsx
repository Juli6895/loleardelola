"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { fetchConDispositivo } from "@/lib/device-id";
import { anotar, anotarClicComercio } from "@/lib/use-evento";
import type { PerfilSilueta } from "@/types";
import TableroLola, { TableroEnChat } from "@/components/TableroLola";
import { PERFIL_CAMBIO } from "@/components/ColorimetriaGratis";
import type { Requisito } from "@/lib/requisitos-lola";
import BotonAvisame from "@/components/BotonAvisame";

// =====================================================================
// Lola, la asesora, en Mi perfil (lib/asesora.ts). Toma lo que llenó en
// el formulario y todo lo que la app sabe de ella, arranca la asesoría,
// propone prendas reales de las tiendas y pregunta lo que haga falta.
// La conversación se guarda en su cuenta (lola_memoria) y en este
// navegador, para seguirla donde quedó. Solo con membresía.
// =====================================================================

type Producto = {
  titulo: string;
  precioCop: number | null;
  imagen: string | null;
  url: string;
  tienda: string;
  dominio?: string | null;
};
// productos: undefined mientras se buscan en las tiendas.
// si / no: los títulos de las fotos que marcó "con esta sí" o "con esta no".
type Prenda = { tipo: string; color: string; porQue: string; productos?: Producto[]; si?: string[]; no?: string[] };
// rol "tablero": el tablero que Lola le manda en el chat cuando acepta
// prendas nuevas (siCuantas: cuántas había aceptado en ese momento). Se
// queda en este navegador; a Lola no le va.
type Mensaje = { rol: "lola" | "clienta" | "tablero"; texto: string; prendas?: Prenda[]; siCuantas?: number };
type Hilo = { base?: string; ultima?: string };
type Guardado = { mensajes: Mensaje[]; opciones: string[]; hilo?: Hilo; calificada?: boolean };
type Eleccion = "si" | "no";

const LLAVE = "loleardelola:lola";

// Lola va sin foto, con su inicial (Juliana, diciembre de 2026).
function FotoLola({ tamano, letra }: { tamano: string; letra: string }) {
  return (
    <span
      aria-hidden
      className={`${tamano} ${letra} flex shrink-0 items-center justify-center rounded-full bg-noche font-display text-white`}
    >
      L
    </span>
  );
}
const pesos = (n: number) => "$" + n.toLocaleString("es-CO");

function leer(): Guardado | null {
  try {
    const g = JSON.parse(localStorage.getItem(LLAVE) ?? "null");
    return g && Array.isArray(g.mensajes) ? g : null;
  } catch {
    return null;
  }
}

function guardar(g: Guardado) {
  try {
    localStorage.setItem(LLAVE, JSON.stringify(g));
  } catch {}
}

function TarjetasPrendas({
  prendas,
  onElegir,
}: {
  prendas: Prenda[];
  onElegir: (prenda: number, titulo: string, eleccion: Eleccion) => void;
}) {
  // Las que no se encontraron en ninguna tienda no se muestran.
  const visibles = prendas
    .map((p, k) => ({ p, k }))
    .filter(({ p }) => p.productos === undefined || p.productos.length > 0);
  if (visibles.length === 0) return null;
  return (
    <div className="mt-2 space-y-3">
      {visibles.map(({ p, k }) => (
        <div key={k}>
          <p className="mb-1.5 text-xs text-noche/60">
            <span className="font-medium capitalize text-noche">
              {p.tipo}
              {p.color ? ` ${p.color}` : ""}
            </span>
            {p.porQue ? ` · ${p.porQue}` : ""}
            {p.productos && p.productos.length > 2 && (
              <span className="ml-1 whitespace-nowrap text-rosa-600">
                · {p.productos.length} en tiendas, desliza →
              </span>
            )}
          </p>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {p.productos === undefined &&
              [0, 1].map((k) => (
                <div key={k} className="h-[11.5rem] w-32 shrink-0 animate-pulse rounded-xl bg-rosa-50" />
              ))}
            {/* Las descartadas pasan al final, apagadas. */}
            {[...(p.productos ?? [])]
              .sort((a, b) => Number(p.no?.includes(a.titulo) ?? false) - Number(p.no?.includes(b.titulo) ?? false))
              .map((x) => {
                const si = p.si?.includes(x.titulo) ?? false;
                const no = p.no?.includes(x.titulo) ?? false;
                return (
                  <div
                    key={x.url}
                    className={`relative w-32 shrink-0 overflow-hidden rounded-xl border bg-white transition ${
                      si ? "border-rosa-500 ring-2 ring-rosa-300" : "border-rosa-100"
                    } ${no ? "opacity-40 grayscale" : ""}`}
                  >
                    {/* El corazón, igual que en Promociones: te avisamos cuando baje. */}
                    <BotonAvisame prenda={{ url: x.url, titulo: x.titulo, imagen: x.imagen ?? null, precioCop: x.precioCop ?? null }} />
                    <a
                      href={x.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() =>
                        anotarClicComercio({ tienda: x.tienda, dominio: x.dominio ?? null, origen: "lola", prenda: x.titulo })
                      }
                      className="block"
                    >
                      {x.imagen && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={x.imagen} alt={x.titulo} className="h-36 w-full object-cover" loading="lazy" />
                      )}
                      <div className="px-2 pt-2">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-noche">{x.tienda}</p>
                        {x.precioCop != null && <p className="text-xs text-noche/70">{pesos(x.precioCop)}</p>}
                      </div>
                    </a>
                    <div className="flex gap-1 p-2">
                      <button
                        type="button"
                        onClick={() => onElegir(k, x.titulo, "si")}
                        aria-pressed={si}
                        className={`flex-1 rounded-full py-1 text-[11px] font-medium transition ${
                          si ? "bg-rosa-500 text-white" : "bg-rosa-50 text-noche hover:bg-rosa-100"
                        }`}
                      >
                        ✓ Sí
                      </button>
                      <button
                        type="button"
                        onClick={() => onElegir(k, x.titulo, "no")}
                        aria-pressed={no}
                        className={`flex-1 rounded-full py-1 text-[11px] font-medium transition ${
                          no ? "bg-noche text-white" : "bg-rosa-50 text-noche hover:bg-rosa-100"
                        }`}
                      >
                        ✕ No
                      </button>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      ))}
    </div>
  );
}

/** Calificar la asesoría: estrellas y, si quiere, observaciones. */
function CalificarAsesoria({ mensajes, onListo }: { mensajes: number; onListo: () => void }) {
  const [estrellas, setEstrellas] = useState(0);
  const [encima, setEncima] = useState(0);
  const [observacion, setObservacion] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [gracias, setGracias] = useState(false);

  async function enviarCalificacion() {
    if (!estrellas || enviando) return;
    setEnviando(true);
    await fetchConDispositivo("/api/asesora/calificar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ estrellas, observacion, mensajes }),
    }).catch(() => null);
    setEnviando(false);
    setGracias(true);
    setTimeout(onListo, 2500);
  }

  if (gracias) {
    return (
      <div className="rounded-xl bg-rosa-50 px-4 py-3 text-center text-sm text-noche/80">
        ¡Gracias! Con lo que nos cuentas, Lola te asesora cada vez mejor.
      </div>
    );
  }
  const mostrar = encima || estrellas;
  return (
    <div className="rounded-xl border border-rosa-100 bg-white px-4 py-3">
      <p className="text-sm text-noche">¿Cómo te pareció tu asesoría con Lola?</p>
      <div className="mt-1 flex gap-1" onMouseLeave={() => setEncima(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => setEstrellas(n)}
            onMouseEnter={() => setEncima(n)}
            aria-label={`${n} de 5 estrellas`}
            aria-pressed={estrellas === n}
            className={`text-2xl leading-none transition ${n <= mostrar ? "text-rosa-500" : "text-rosa-200"}`}
          >
            ★
          </button>
        ))}
      </div>
      {estrellas > 0 && (
        <>
          <textarea
            value={observacion}
            onChange={(e) => setObservacion(e.target.value)}
            maxLength={600}
            rows={2}
            placeholder="Observaciones (opcional): qué te gustó, qué mejorarías…"
            className="mt-2 w-full resize-none rounded-lg border border-rosa-200 px-3 py-2 text-sm outline-none focus:border-noche"
          />
          <button
            type="button"
            onClick={enviarCalificacion}
            disabled={enviando}
            className="mt-2 rounded-full bg-noche px-4 py-1.5 text-xs font-medium text-white transition hover:bg-rosa-500 disabled:opacity-50"
          >
            {enviando ? "Enviando…" : "Enviar calificación"}
          </button>
        </>
      )}
    </div>
  );
}

export default function AsesoraChat({
  onPerfil,
  perfil,
}: {
  onPerfil: (p: PerfilSilueta) => void;
  // El perfil de la página: cuando lo guarda, se revisa otra vez si ya
  // puede hablar con Lola.
  perfil?: PerfilSilueta | null;
}) {
  const [abierta, setAbierta] = useState(false);
  const [mensajes, setMensajes] = useState<Mensaje[]>([]);
  const [opciones, setOpciones] = useState<string[]>([]);
  const [texto, setTexto] = useState("");
  const [pensando, setPensando] = useState(false);
  const [tablero, setTablero] = useState(false);
  const [hilo, setHilo] = useState<Hilo>({});
  const [calificada, setCalificada] = useState(false);
  // Marcó "sí" o "no" en alguna foto desde la última vez que le escribió.
  const [marcasNuevas, setMarcasNuevas] = useState(false);
  const cerrarTablero = useCallback(() => setTablero(false), []);
  const [error, setError] = useState<{ texto: string; membresia: boolean } | null>(null);
  // null mientras se averigua.
  const [conMembresia, setConMembresia] = useState<boolean | null>(null);
  // Lo que le falta del formulario para hablar con Lola (lib/requisitos-lola).
  const [falta, setFalta] = useState<Requisito[]>([]);
  // Lola trabaja desde su manual de estilo. Si no lo tiene, se lo armamos
  // antes de empezar (Juliana, diciembre de 2026). null: no se sabe aún.
  const [tieneManual, setTieneManual] = useState<boolean | null>(null);
  const [armandoManual, setArmandoManual] = useState<"no" | "armando" | "error">("no");
  const [errorManual, setErrorManual] = useState("");

  const revisarFalta = useCallback(() => {
    fetchConDispositivo("/api/asesora")
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (!j) return;
        setFalta(Array.isArray(j.falta) ? j.falta : []);
        if (typeof j.tieneManual === "boolean") setTieneManual(j.tieneManual);
      })
      .catch(() => {});
  }, []);

  const armarManual = useCallback(async () => {
    setArmandoManual("armando");
    setErrorManual("");
    try {
      const res = await fetchConDispositivo("/api/manual", { method: "POST" });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || !j?.manual) throw new Error(j?.error ?? "No pudimos armar tu manual. Intenta en un momento.");
      setTieneManual(true);
      setArmandoManual("no");
      anotar("lola_manual_armado", {});
    } catch (e) {
      setErrorManual(e instanceof Error ? e.message : "No pudimos armar tu manual.");
      setArmandoManual("error");
    }
  }, []);

  // Con el perfil completo y sin manual: se arma solo, una vez.
  useEffect(() => {
    if (conMembresia && falta.length === 0 && tieneManual === false && armandoManual === "no") armarManual();
  }, [conMembresia, falta.length, tieneManual, armandoManual, armarManual]);
  // Cuando guarda el formulario o responde la colorimetría, se revisa otra vez.
  const primeraVez = useRef(true);
  useEffect(() => {
    if (primeraVez.current) {
      primeraVez.current = false;
      return;
    }
    revisarFalta();
  }, [perfil, revisarFalta]);
  useEffect(() => {
    window.addEventListener(PERFIL_CAMBIO, revisarFalta);
    return () => window.removeEventListener(PERFIL_CAMBIO, revisarFalta);
  }, [revisarFalta]);
  const abajo = useRef<HTMLDivElement>(null);

  // Si dejó una conversación a medias, se retoma: primero la de este
  // navegador (al instante) y luego la de su cuenta, si va más adelante
  // (la empezó en otro dispositivo).
  useEffect(() => {
    const g = leer();
    const enLocal = g?.mensajes.length ?? 0;
    if (g && enLocal > 0) {
      // Las que quedaron buscándose cuando se fue, ya no llegan: fuera.
      g.mensajes = g.mensajes.map((m) =>
        m.prendas ? { ...m, prendas: m.prendas.map((p) => ({ ...p, productos: p.productos ?? [] })) } : m
      );
      setMensajes(g.mensajes);
      setOpciones(g.opciones ?? []);
      setHilo(g.hilo ?? {});
      setCalificada(!!g.calificada);
      setAbierta(true);
    }
    // Si llegó desde el banner o el aviso (#lola), se la muestra (otra vez
    // cuando termina de cargar, porque lo de arriba mueve la página).
    const mostrar = () => {
      if (window.location.hash === "#lola") {
        document.getElementById("lola")?.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    };
    setTimeout(mostrar, 400);
    fetchConDispositivo("/api/asesora")
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        setTimeout(mostrar, 600);
        if (!j) return;
        setConMembresia(!!j.conMembresia);
        setFalta(Array.isArray(j.falta) ? j.falta : []);
        if (typeof j.tieneManual === "boolean") setTieneManual(j.tieneManual);
        if (!j.conMembresia) {
          setAbierta(false);
          return;
        }
        const delServidor: Mensaje[] = Array.isArray(j.mensajes) ? j.mensajes : [];
        if (delServidor.length <= enLocal) return;
        setHilo(j.hilo ?? {});
        // Fotos solo de las últimas sugerencias; las viejas quedan en texto.
        const desde = delServidor.length - 4;
        const restaurada = delServidor.map((m, i) =>
          m.prendas
            ? { ...m, prendas: m.prendas.map((p) => ({ ...p, productos: i >= desde ? undefined : [] })) }
            : m
        );
        setMensajes(restaurada);
        setOpciones([]);
        setAbierta(true);
        guardar({ mensajes: restaurada, opciones: [], hilo: j.hilo ?? {} });
        restaurada.forEach((m, i) => {
          if (m.prendas?.length && i >= desde) buscarFotos(i, m.prendas, []);
        });
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (mensajes.length > 0 || pensando) abajo.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [mensajes, pensando]);

  async function enviar(lista: Mensaje[]) {
    setPensando(true);
    setError(null);
    setOpciones([]);
    setMarcasNuevas(false);
    try {
      const res = await fetchConDispositivo("/api/asesora", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // A Lola le va el texto y qué prendas sugirió (para no perder el
        // hilo); las fotos no le hacen falta.
        body: JSON.stringify({
          mensajes: lista.filter((m) => m.rol !== "tablero").map((m) => ({
            rol: m.rol,
            texto: m.texto,
            ...(m.prendas?.length
              ? {
                  prendas: m.prendas.map((p) => ({ tipo: p.tipo, color: p.color, porQue: p.porQue, si: p.si, no: p.no })),
                }
              : {}),
          })),
        }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 402) setConMembresia(false);
        if (res.status === 409 && j.destrabaCon === "manual") {
          setTieneManual(false);
          return;
        }
        if (res.status === 409 && Array.isArray(j.falta)) {
          setFalta(j.falta);
          return;
        }
        setError({ texto: j.error ?? "Lola no pudo responder. Intenta de nuevo.", membresia: j.destrabaCon === "membresia" });
        return;
      }
      const prendas: Prenda[] = (j.prendas ?? []).map((p: Prenda) => ({ ...p, productos: undefined }));
      const nueva: Mensaje[] = [...lista, { rol: "lola", texto: j.mensaje, prendas }];
      const hiloNuevo: Hilo = j.hilo ?? hilo;
      setMensajes(nueva);
      setOpciones(j.opciones ?? []);
      setHilo(hiloNuevo);
      guardar({ mensajes: nueva, opciones: j.opciones ?? [], hilo: hiloNuevo, calificada });
      if (j.perfil) onPerfil(j.perfil);
      buscarFotos(nueva.length - 1, prendas, j.opciones ?? []);
    } catch {
      setError({ texto: "Lola no pudo responder. Intenta de nuevo.", membresia: false });
    } finally {
      setPensando(false);
    }
  }

  // Las fotos de las prendas que propuso Lola: cada una por aparte, y
  // se van mostrando a medida que llegan.
  function buscarFotos(indice: number, prendas: Prenda[], opcionesDelMensaje: string[]) {
    prendas.forEach((p, k) => {
      const params = new URLSearchParams({ tipo: p.tipo, color: p.color ?? "" });
      fetchConDispositivo(`/api/asesora/prendas?${params}`)
        .then((r) => (r.ok ? r.json() : { productos: [] }))
        .catch(() => ({ productos: [] }))
        .then((j) => {
          setMensajes((actuales) => {
            const m = actuales[indice];
            if (!m?.prendas) return actuales;
            // Lo que marcó "no" antes en la conversación no vuelve a salir,
            // y lo que ya vio va al final: primero las opciones nuevas
            // (Juliana: "le digo que no, luego me sale con las mismas").
            const antes = actuales.slice(0, indice).flatMap((x) => x.prendas ?? []);
            const descartadas = new Set(antes.flatMap((x) => x.no ?? []));
            const vistas = new Set(antes.flatMap((x) => (x.productos ?? []).map((p) => p.titulo)));
            const encontradas: Producto[] = (j.productos ?? []).filter((p: Producto) => !descartadas.has(p.titulo));
            const productos = [
              ...encontradas.filter((p) => !vistas.has(p.titulo)),
              ...encontradas.filter((p) => vistas.has(p.titulo)),
            ];
            const copia = [...actuales];
            copia[indice] = {
              ...m,
              prendas: m.prendas.map((x, n) => (n === k ? { ...x, productos } : x)),
            };
            const g = leer();
            guardar({ ...g, mensajes: copia, opciones: g?.opciones ?? opcionesDelMensaje });
            return copia;
          });
        });
    });
  }

  function empezar() {
    try {
      localStorage.removeItem(LLAVE);
    } catch {}
    setAbierta(true);
    setMensajes([]);
    setHilo({});
    setCalificada(false);
    enviar([]);
  }

  // "Con esta sí" / "con esta no" en una foto (otra vez lo mismo: se quita).
  function elegir(indice: number, prenda: number, titulo: string, eleccion: Eleccion) {
    // Al tablero de su cuenta (se pega en su manual): "sí" la agrega;
    // quitar el "sí" o marcar "no", la saca.
    const p0 = mensajes[indice]?.prendas?.[prenda];
    const producto = p0?.productos?.find((x) => x.titulo === titulo);
    if (p0 && producto) {
      const yaEraSi = p0.si?.includes(titulo) ?? false;
      const accion = eleccion === "si" && !yaEraSi ? "si" : yaEraSi ? "quitar" : null;
      if (accion) {
        fetchConDispositivo("/api/asesora/tablero", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ accion, pieza: { ...producto, tipo: p0.tipo, color: p0.color } }),
        }).catch(() => {});
      }
    }
    setMensajes((actuales) => {
      const m = actuales[indice];
      const p = m?.prendas?.[prenda];
      if (!p) return actuales;
      const yaEstaba = (eleccion === "si" ? p.si : p.no)?.includes(titulo) ?? false;
      const sin = (l?: string[]) => (l ?? []).filter((t) => t !== titulo);
      const nuevaPrenda: Prenda = {
        ...p,
        si: eleccion === "si" && !yaEstaba ? [...sin(p.si), titulo] : sin(p.si),
        no: eleccion === "no" && !yaEstaba ? [...sin(p.no), titulo] : sin(p.no),
      };
      const copia = [...actuales];
      copia[indice] = { ...m, prendas: m.prendas!.map((x, n) => (n === prenda ? nuevaPrenda : x)) };
      const g = leer();
      guardar({ ...g, mensajes: copia, opciones: g?.opciones ?? [] });
      return copia;
    });
    setMarcasNuevas(true);
    anotar("lola_eleccion", { eleccion });
  }

  function alCalificar() {
    setCalificada(true);
    const g = leer();
    if (g) guardar({ ...g, calificada: true });
  }

  function responder(t: string) {
    const limpio = t.trim();
    if (!limpio || pensando) return;
    const lista: Mensaje[] = [...mensajes, { rol: "clienta", texto: limpio }];
    // Si aceptó prendas nuevas desde el último tablero, Lola le manda el
    // tablero como va, antes de seguir.
    const aceptadas = mensajes.reduce((n, m) => n + (m.prendas ?? []).reduce((k, p) => k + (p.si?.length ?? 0), 0), 0);
    const ultimoTablero = [...mensajes].reverse().find((m) => m.rol === "tablero")?.siCuantas ?? 0;
    if (aceptadas > ultimoTablero) lista.push({ rol: "tablero", texto: "", siCuantas: aceptadas });
    setMensajes(lista);
    setTexto("");
    enviar(lista);
  }

  // Las prendas que sugirió en la conversación y ya tienen fotos de tiendas.
  const conFotos = mensajes.flatMap((m) => (m.prendas ?? []).filter((p) => (p.productos?.length ?? 0) > 0));
  // Calificar cuando ya hubo asesoría de verdad (unas cuantas respuestas de Lola).
  const respuestasDeLola = mensajes.filter((m) => m.rol === "lola").length;

  if (conMembresia === false) {
    return (
      <div className="flex flex-col gap-4 rounded-2xl border border-rosa-100 bg-gradient-to-br from-rosa-50 to-white p-6 shadow-sm sm:flex-row sm:items-center sm:p-8">
        <FotoLola tamano="h-14 w-14" letra="text-2xl" />
        <div className="flex-1">
          <p className="font-display text-xl text-noche">Habla con Lola, tu asesora virtual</p>
          <p className="mt-1 text-sm text-noche/70">
            Te dice qué ponerte, desde tu manual. Se activa con la membresía.
          </p>
        </div>
        <Link
          href="/membresia"
          className="whitespace-nowrap rounded-full bg-noche px-5 py-2.5 text-center text-sm font-medium text-white transition hover:bg-rosa-500"
        >
          Activar con membresía
        </Link>
      </div>
    );
  }

  if (falta.length === 0 && tieneManual === false) {
    return (
      <div className="flex flex-col gap-4 rounded-2xl border border-rosa-100 bg-gradient-to-br from-rosa-50 to-white p-6 shadow-sm sm:flex-row sm:items-start sm:p-8">
        <FotoLola tamano="h-14 w-14" letra="text-2xl" />
        <div className="flex-1">
          <p className="font-display text-xl text-noche">Lola está armando tu manual de estilo</p>
          <p className="mt-1 text-sm text-noche/70">
            Antes de asesorarte, Lola arma tu manual con tu silueta, tu paleta y tu estilo: todo lo que te
            recomiende sale de ahí. Toma unos segundos.
          </p>
          {armandoManual === "error" ? (
            <div className="mt-3">
              <p className="text-sm text-red-600">{errorManual}</p>
              <button
                type="button"
                onClick={armarManual}
                className="mt-2 rounded-full bg-noche px-5 py-2 text-sm font-medium text-white transition hover:bg-rosa-500"
              >
                Intentar de nuevo
              </button>
            </div>
          ) : (
            <p className="mt-3 animate-pulse text-sm text-rosa-600">Armando tu manual…</p>
          )}
        </div>
      </div>
    );
  }

  if (falta.length > 0) {
    return (
      <div className="flex flex-col gap-4 rounded-2xl border border-rosa-100 bg-gradient-to-br from-rosa-50 to-white p-6 shadow-sm sm:flex-row sm:items-start sm:p-8">
        <FotoLola tamano="h-14 w-14" letra="text-2xl" />
        <div className="flex-1">
          <p className="font-display text-xl text-noche">Antes de hablar con Lola, completa tu perfil</p>
          <p className="mt-1 text-sm text-noche/70">
            Así Lola arranca sabiendo tu cuerpo, tu color, tu edad y lo que quieres proyectar, y te asesora sin
            suponer. Te falta:
          </p>
          <ul className="mt-3 space-y-1.5">
            {falta.map((f) => (
              <li key={f.campo}>
                <a
                  href={`/mi-perfil#${f.ancla}`}
                  onClick={(e) => {
                    const el = document.getElementById(f.ancla);
                    if (!el) return;
                    e.preventDefault();
                    el.scrollIntoView({ behavior: "smooth", block: "center" });
                    if (el instanceof HTMLInputElement || el instanceof HTMLSelectElement) el.focus({ preventScroll: true });
                  }}
                  className="text-sm text-rosa-600 underline underline-offset-2 hover:text-noche"
                >
                  → {f.texto.charAt(0).toUpperCase() + f.texto.slice(1)}
                </a>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-noche/50">
            Cuando lo llenes, toca &quot;Calcular mi silueta&quot; para guardarlo y aquí te aparece Lola.
          </p>
        </div>
      </div>
    );
  }

  if (!abierta) {
    return (
      <div className="flex flex-col gap-4 rounded-2xl border border-rosa-100 bg-gradient-to-br from-rosa-50 to-white p-6 shadow-sm sm:flex-row sm:items-center sm:p-8">
        <FotoLola tamano="h-14 w-14" letra="text-2xl" />
        <div className="flex-1">
          <p className="font-display text-xl text-noche">Habla con Lola, tu asesora virtual</p>
          <p className="mt-1 text-sm text-noche/70">
            Lola mira tu perfil, lo que te gusta, tu clóset y tus outfits guardados, y te asesora con prendas que
            están hoy en las tiendas.
          </p>
        </div>
        <button
          type="button"
          onClick={empezar}
          className="whitespace-nowrap rounded-full bg-noche px-5 py-2.5 text-sm font-medium text-white transition hover:bg-rosa-500"
        >
          Empezar mi asesoría
        </button>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-rosa-100 bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-rosa-100 bg-rosa-50/60 px-5 py-3">
        <div className="flex items-center gap-3">
          <FotoLola tamano="h-9 w-9" letra="text-base" />
          <div>
            <p className="font-display text-base text-noche">Lola</p>
            <p className="text-xs text-noche/50">{pensando ? "Escribiendo…" : "Asesora virtual de LoleardLola"}</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {conFotos.length >= 1 && (
            <button
              type="button"
              onClick={() => {
                setTablero(true);
                anotar("lola_tablero", { prendas: conFotos.length });
              }}
              className="rounded-full bg-noche px-3 py-1.5 text-xs font-medium text-white transition hover:bg-rosa-500"
            >
              Ver mi tablero
            </button>
          )}
          {mensajes.length > 1 && !pensando && (
            <button type="button" onClick={empezar} className="text-xs text-noche/50 underline hover:text-noche">
              Nueva asesoría
            </button>
          )}
        </div>
      </div>
      {tablero && <TableroLola base={hilo.base} prendas={conFotos} onCerrar={cerrarTablero} />}

      <div className="max-h-[32rem] space-y-3 overflow-y-auto px-4 py-5 sm:px-6">
        {mensajes.map((m, i) =>
          m.rol === "tablero" ? (
            <TableroEnChat
              key={i}
              base={hilo.base}
              prendas={mensajes.slice(0, i).flatMap((x) => x.prendas ?? [])}
              onAgrandar={() => setTablero(true)}
            />
          ) : m.rol === "clienta" ? (
            <div key={i} className="flex justify-end">
              <p className="max-w-[85%] whitespace-pre-line rounded-2xl rounded-br-md bg-noche px-4 py-2.5 text-sm text-white">
                {m.texto}
              </p>
            </div>
          ) : (
            <div key={i} className="max-w-[92%]">
              <p className="whitespace-pre-line rounded-2xl rounded-bl-md bg-rosa-50 px-4 py-2.5 text-sm text-noche/85">
                {m.texto}
              </p>
              {m.prendas && m.prendas.length > 0 && (
                <TarjetasPrendas prendas={m.prendas} onElegir={(k, titulo, e) => elegir(i, k, titulo, e)} />
              )}
            </div>
          )
        )}
        {pensando && (
          <div className="flex justify-start">
            <p className="flex items-center gap-2 rounded-2xl rounded-bl-md bg-rosa-50 px-4 py-3 text-xs text-noche/50">
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  className="h-2 w-2 animate-bounce rounded-full bg-rosa-300"
                  style={{ animationDelay: `${i * 150}ms` }}
                />
              ))}
              {mensajes.length === 0 && <span>Lola está mirando tu perfil…</span>}
            </p>
          </div>
        )}
        {error && (
          <div className="rounded-xl bg-rosa-50 px-4 py-3 text-sm text-noche/80">
            {error.texto}{" "}
            {error.membresia ? (
              <Link href="/membresia" className="font-medium text-rosa-600 underline">
                Ve a Membresía
              </Link>
            ) : (
              <button type="button" onClick={() => enviar(mensajes)} className="font-medium underline">
                Intentar de nuevo
              </button>
            )}
          </div>
        )}
        {!calificada && !pensando && respuestasDeLola >= 3 && (
          <CalificarAsesoria mensajes={mensajes.length} onListo={alCalificar} />
        )}
        <div ref={abajo} />
      </div>

      <div className="border-t border-rosa-100 px-4 py-3 sm:px-6">
        {marcasNuevas && !pensando && (
          <button
            type="button"
            onClick={() => responder("Ya marqué las que me gustan y las que no.")}
            className="mb-2 rounded-full bg-rosa-500 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-noche"
          >
            Listo, ya marqué: sigue, Lola →
          </button>
        )}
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
            placeholder="Pregúntale a Lola…"
            disabled={pensando}
            className="min-w-0 flex-1 rounded-full border border-rosa-200 px-4 py-2 text-sm outline-none focus:border-noche disabled:opacity-60"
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
    </div>
  );
}
