"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { ProductoTienda } from "@/lib/use-catalogo";
import { anotar, anotarClicComercio } from "@/lib/use-evento";
import { PRECIOS, PRECIOS_NORMALES } from "@/lib/planes";
import BotonAvisame from "@/components/BotonAvisame";
import { mezclar, numeroDe, semillaDeVisita } from "@/lib/rotar";
import {
  favoritasPrimero,
  guardarFiltroMarcas,
  marcasDelFiltro,
  marcasParaUrl,
  useFiltroMarcas,
  useMarcasFavoritas,
  type FiltroMarcas,
} from "@/lib/marcas-favoritas";
import { cargarMarcas, FiltroDeMarcas, type Marca } from "@/components/SelectorMarcas";
import { TALLAS_ZAPATO, vaEnSeccion, type SeccionPromos } from "@/lib/calzado";
import BanderaColombia from "@/components/BanderaColombia";
import { esColombiana } from "@/lib/marcas-colombianas";
import SugerirComercio from "@/components/SugerirComercio";
import { esTallaDeLetra, guardarTallas, ordenarTallas, useTallasFavoritas } from "@/lib/tallas-favoritas";
import FiltrosEstilo from "@/components/FiltrosEstilo";
import type { Estilo } from "@/lib/estilo-prenda";
import { RANGOS_PRECIO, type RangoPrecio } from "@/lib/precio-filtro";
import { esSubCalzado, GRUPOS_PRENDA, SUBTIPOS_CALZADO, valorSub, type GrupoPrenda } from "@/lib/grupos-prenda";
import {
  guardarEstilos,
  guardarPrecios,
  guardarPrendas,
  guardarVista,
  useEstilosFiltro,
  usePreciosFiltro,
  useAccesoPromos,
  useAlAbrirFiltros,
  usePrendasFiltro,
  useVistaPromos,
  type VistaPromos,
} from "@/lib/filtros-promos";

// =====================================================================
// Promociones de todas las tiendas
// =====================================================================
// Va a todo el ancho, en su propia pestaña (app/promociones). Más de 10%
// de descuento, solo con talla disponible (lo deja así la revisión
// diaria, ver lib/promos-diarias.ts).
//
// Agrupadas por marca: de cada una se ven unas pocas, y "Ver más promos
// de esta marca" despliega todas. Si buscó algo, arriba van las de esas
// prendas y abajo "Otros descuentos".
//
// Sin límite de días para todas (noviembre de 2026); el aviso de abajo solo
// saldría si lib/acceso-promos.ts volviera a poner un límite.
//
// Arriba se escoge "Solo promociones" o "Ver todo": todas las prendas
// de sus marcas, con o sin rebaja (lib/catalogo-completo.ts), para que
// les dé corazón y se le avise si después bajan.
// =====================================================================

type Grupo = { dominio: string; tienda: string; total: number; promos: ProductoTienda[] };
type Facetas = {
  tipos: Array<{ tipo: string; n: number }>;
  tallas: Array<{ talla: string; n: number }>;
  estilos?: Array<{ estilo: Estilo; n: number }>;
  calzados?: Array<{ sub: string; n: number }>;
};
type Acceso = { permitido: boolean; plan: "anonimo" | "gratis" | "membresia"; hasta: string | null };

const pesos = (n: number) => "$" + n.toLocaleString("es-CO", { maximumFractionDigits: 0 });
// Cuántas prendas de cada marca se ven antes de "Ver más".
const MOSTRAR_POR_MARCA = 4;

function descuento(p: ProductoTienda): number | null {
  if (!p.precioCop || !p.precioAntesCop) return null;
  return Math.round((1 - p.precioCop / p.precioAntesCop) * 100);
}

// Cuántas marcas se ven de entrada en cada parte.
const MARCAS_RELACIONADAS = 6;
const MARCAS_OTRAS = 8;

export default function Promociones({ tipos = [], seccion = "ropa" }: { tipos?: string[]; seccion?: SeccionPromos }) {
  const clave = tipos.join("|");
  // Las favoritas (corazón, en el menú) solo ordenan: salen primero. Qué
  // marcas se ven lo decide el filtro de marcas del panel.
  const favoritas = useMarcasFavoritas();
  const filtroMarcas = useFiltroMarcas();
  const marcasVisibles = marcasDelFiltro(filtroMarcas, favoritas);
  const marcas = marcasParaUrl(marcasVisibles);
  // Filtros: el tipo de prenda es de esta visita; la talla se guarda
  // para la próxima ("Mi talla", ver lib/tallas-favoritas.ts). El panel
  // lo abre el botón de rayitas de la barra (lib/filtros-promos.ts).
  // El filtro de prenda se comparte entre Promociones y Zapatos: aquí
  // cuentan solo los tipos de esta sección (un "vestido" no deja Zapatos vacía).
  const prendas = usePrendasFiltro().filter((t) => vaEnSeccion(t, seccion));
  // Una sola lista guardada ("Mi talla"), con las de ropa y las de zapato
  // (35 a 42): a cada prenda le aplican las suyas (lib/calzado.ts).
  const misTallas = useTallasFavoritas();
  // Clima, momento y ocasión (lib/estilo-prenda.ts), también de esta visita.
  const estilos = useEstilosFiltro();
  // El precio (lib/precio-filtro.ts), también de esta visita.
  const precios = usePreciosFiltro();
  // El buscador (lib/buscar-texto.ts): por el nombre de la prenda o la
  // tienda, sin IA. Se busca cuando deja de escribir.
  const [escrito, setEscrito] = useState("");
  const [busqueda, setBusqueda] = useState("");
  useEffect(() => {
    const t = setTimeout(() => {
      const q = escrito.trim();
      setBusqueda(q);
      if (q.length >= 3) anotar("promos_busqueda", { q: q.slice(0, 60), seccion });
    }, 500);
    return () => clearTimeout(t);
  }, [escrito, seccion]);
  const filtros = `${busqueda ? `&q=${encodeURIComponent(busqueda)}` : ""}&prendas=${encodeURIComponent(prendas.join(","))}&tallas=${encodeURIComponent(misTallas.join(","))}&estilos=${encodeURIComponent(estilos.join(","))}${precios.length > 0 ? `&precios=${encodeURIComponent(precios.join(","))}` : ""}${seccion === "zapatos" ? "&seccion=zapatos" : ""}`;
  const conFiltros = !!busqueda || marcasVisibles !== null || prendas.length > 0 || misTallas.length > 0 || estilos.length > 0 || precios.length > 0;
  const acceso = useAccesoPromos();
  const vista = useVistaPromos();
  const [panelAbierto, setPanelAbierto] = useState(false);
  // "Filtrar marcas" (y "Mis marcas favoritas", ?filtros=1) abre solo la
  // elección de marcas: todas, favoritas o escoger (Juliana, dic. 2026).
  const [soloMarcas, setSoloMarcas] = useState(false);
  const abrirFiltros = useCallback((marcas = false) => {
    setSoloMarcas(marcas);
    setPanelAbierto(true);
  }, []);
  useAlAbrirFiltros(useCallback(() => abrirFiltros(false), [abrirFiltros]));
  // Desde otra página, la barra trae aquí con ?filtros=1. Se quita de la
  // dirección al abrir: si no, cada vez que recargaba la página le salía
  // otra vez el panel con la lista de marcas.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("filtros") !== "1") return;
    abrirFiltros(true);
    params.delete("filtros");
    const resto = params.toString();
    window.history.replaceState(null, "", window.location.pathname + (resto ? `?${resto}` : ""));
  }, []);
  const cerrarPanel = useCallback(() => setPanelAbierto(false), []);
  const [datos, setDatos] = useState<{ relacionadas: Grupo[]; marcas: Grupo[]; facetas: Facetas | null } | null>(null);
  // La semilla de esta visita (lib/rotar.ts). Se lee al montar: en el
  // servidor no hay sessionStorage, y las promos llegan después igual.
  const [semilla, setSemilla] = useState(1);
  useEffect(() => setSemilla(semillaDeVisita()), []);

  useEffect(() => {
    if (!acceso?.permitido) return;
    let vigente = true;
    setDatos(null);
    fetch(`/api/promos?tipos=${encodeURIComponent(clave)}&marcas=${encodeURIComponent(marcas)}${filtros}`)
      .then((r) => r.json())
      .then((j) => vigente && setDatos({ relacionadas: j.relacionadas ?? [], marcas: j.marcas ?? [], facetas: j.facetas ?? null }))
      .catch(() => vigente && setDatos({ relacionadas: [], marcas: [], facetas: null }));
    return () => {
      vigente = false;
    };
  }, [clave, marcas, filtros, acceso?.permitido]);

  // Los nombres de las marcas, para decir cuáles de las escogidas no
  // tienen promociones hoy (si no, parece que el filtro no las tomó).
  const [nombres, setNombres] = useState<Map<string, string>>(new Map());
  useEffect(() => {
    cargarMarcas().then((ms) => setNombres(new Map(ms.map((m) => [m.dominio, m.nombre]))));
  }, []);

  if (acceso && !acceso.permitido) return <Bloqueo plan={acceso.plan} />;
  const vacio = datos && datos.relacionadas.length === 0 && datos.marcas.length === 0;
  // Sin promos de ninguna tienda no se muestra nada; si es por un filtro
  // (marcas, prenda o talla), se le dice, para que no crea que la app
  // falla.
  if (vacio && !conFiltros && vista === "promos") return null;

  const sinPromos = !!vacio;
  // Un orden distinto en cada visita (lib/rotar.ts): las marcas se mezclan
  // (sus favoritas siguen primero) y de cada una se muestran 4 de sus 12
  // más rebajadas, escogidas al azar y puestas de la más rebajada a la menos.
  const rotar = (grupos: Grupo[]) => {
    const conPromos = grupos.map((g) => ({
      ...g,
      promos: mezclar(g.promos, semilla ^ numeroDe(g.dominio))
        .slice(0, MOSTRAR_POR_MARCA)
        .sort((a, b) => (descuento(b) ?? 0) - (descuento(a) ?? 0)),
    }));
    return favoritasPrimero(mezclar(conPromos, semilla), favoritas, (g) => g.dominio);
  };
  const relacionadas = datos ? rotar(datos.relacionadas) : null;
  // Las de arriba no se repiten en la vista previa de abajo.
  const yaArriba = new Set(relacionadas?.flatMap((g) => g.promos.map((p) => p.url)) ?? []);
  const otras = datos ? rotar(datos.marcas.map((g) => ({ ...g, promos: g.promos.filter((p) => !yaArriba.has(p.url)) }))) : null;

  return (
    <section aria-labelledby="promos-titulo" className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 id="promos-titulo" className="font-display text-3xl text-noche sm:text-4xl">
            {seccion === "zapatos" ? "Zapatos" : "Promociones"}
          </h2>
          <p className="mt-1 text-sm text-noche/60">
            {vista === "promos"
              ? "Más del 10% de descuento, en tallas disponibles."
              : "Todo lo de las tiendas, de lo más nuevo a lo más viejo."}
          </p>
          <SelectorVista vista={vista} />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {acceso && acceso.plan !== "membresia" && acceso.hasta && <QuedaPrueba hasta={acceso.hasta} />}
          {/* Tendencias, con su botón (Juliana, dic. 2026: quedó sin botón con el menú de 4 pestañas). */}
          <Link
            href="/tendencias"
            onClick={() => anotar("servicio_clic", { servicio: "Tendencias", desde: "promociones" })}
            className="inline-flex items-center gap-1.5 rounded-full border border-rosa-200 bg-white px-4 py-2 text-sm font-medium text-noche transition hover:border-rosa-400 hover:bg-rosa-50"
          >
            <span aria-hidden>✦</span> Tendencias 2027
          </Link>
        </div>
      </div>

      <div className="flex items-center gap-2">
      <form role="search" onSubmit={(e) => e.preventDefault()} className="relative flex-1">
        <svg aria-hidden="true" viewBox="0 0 24 24" className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-noche/40" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" strokeLinecap="round" />
        </svg>
        <input
          type="search"
          value={escrito}
          onChange={(e) => setEscrito(e.target.value)}
          placeholder={seccion === "zapatos" ? "Busca: botas negras, tenis blancos, sandalias..." : "Busca: blusa de lino, jean wide leg, vestido negro..."}
          aria-label={seccion === "zapatos" ? "Buscar zapatos" : "Buscar prendas"}
          className="w-full rounded-full border border-rosa-200 bg-white py-3 pl-12 pr-11 text-sm text-noche placeholder:text-noche/40 focus:border-rosa-400 focus:outline-none focus:ring-2 focus:ring-rosa-100"
        />
        {escrito && (
          <button
            type="button"
            onClick={() => setEscrito("")}
            aria-label="Borrar búsqueda"
            className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full px-2 py-1 text-noche/50 hover:text-noche"
          >
            ✕
          </button>
        )}
      </form>
      {/* Los filtros (prenda, talla, precio, ocasión y marcas favoritas):
          antes se abrían desde la barra de arriba. */}
      <button
        type="button"
        onClick={() => abrirFiltros(false)}
        className="flex shrink-0 items-center gap-2 rounded-full border border-rosa-200 bg-white px-4 py-3 text-sm font-medium text-noche transition hover:border-rosa-400"
      >
        <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M4 6h16M7 12h10M10 18h4" />
        </svg>
        <span className="hidden sm:inline">Filtros</span>
        {conFiltros && <span className="h-2 w-2 rounded-full bg-rosa-500" aria-label="con filtros" />}
      </button>
      </div>

      {panelAbierto && (
        <PanelFiltros onCerrar={cerrarPanel} titulo={soloMarcas ? "Marcas" : "Filtros"}>
          {soloMarcas ? (
            <FiltroDeMarcas filtro={filtroMarcas} favoritas={favoritas} onCambiar={guardarFiltroMarcas} />
          ) : (
          <>
          <Filtros
            facetas={vista === "promos" ? (datos?.facetas ?? null) : facetasDeTodo(datos?.facetas ?? null, seccion)}
            conNumeros={vista === "promos"}
            prendas={prendas}
            onPrendas={guardarPrendas}
            tallas={misTallas}
            onTallas={guardarTallas}
            seccion={seccion}
          />
          <FiltroPrecio precios={precios} onPrecios={guardarPrecios} />
          <div className="mt-4">
            <FiltrosEstilo
              estilos={estilos}
              onEstilos={guardarEstilos}
              cuantos={vista === "promos" && datos?.facetas?.estilos ? new Map(datos.facetas.estilos.map((x) => [x.estilo, x.n])) : null}
            />
          </div>
          <p className="mb-2 mt-4 text-xs font-semibold uppercase tracking-wide text-noche/50">Marcas</p>
          <FiltroDeMarcas filtro={filtroMarcas} favoritas={favoritas} onCambiar={guardarFiltroMarcas} />
          </>
          )}
        </PanelFiltros>
      )}

      {vista === "todo" && (
        <VerTodo
          marcasVisibles={marcasVisibles}
          favoritas={favoritas}
          filtroMarcas={filtroMarcas}
          filtros={filtros}
          onEscoger={() => abrirFiltros(true)}
          seccion={seccion}
          conPromos={new Set((datos?.marcas ?? []).map((g) => g.dominio))}
        />
      )}

      {vista === "promos" && vacio && busqueda && (
        <p className="rounded-xl bg-rosa-50/70 px-4 py-2.5 text-sm text-noche/70">
          Hoy no hay promociones de “{busqueda}”.{" "}
          <button type="button" onClick={() => guardarVista("todo")} className="font-medium text-rosa-600 underline-offset-2 hover:underline">
            Búscalo en Ver todo
          </button>
        </p>
      )}
      {vista === "promos" && vacio && !busqueda && (prendas.length > 0 || misTallas.length > 0 || estilos.length > 0 || precios.length > 0) && (
        <p className="rounded-xl bg-rosa-50/70 px-4 py-2.5 text-sm text-noche/70">
          No hay promociones con esos filtros hoy. Prueba con otra prenda, talla, precio u ocasión.
        </p>
      )}

      {/* "Filtrar marcas" también en Solo promociones (Juliana, dic. 2026). */}
      {vista === "promos" && marcasVisibles === null && (
        <p className="rounded-xl bg-rosa-50/70 px-4 py-2.5 text-sm text-noche/70">
          {favoritas.length > 0 ? "Todas las marcas, con tus favoritas primero. " : "Estás viendo todas las marcas. "}
          <button type="button" onClick={() => abrirFiltros(true)} className="font-medium text-rosa-600 underline-offset-2 hover:underline">
            Filtrar marcas
          </button>
        </p>
      )}
      {vista === "promos" && marcasVisibles !== null && (
        <p className="rounded-xl bg-rosa-50/70 px-4 py-2.5 text-sm text-noche/70">
          {avisoFiltro(filtroMarcas, marcasVisibles, !!vacio, "promociones")}
          {datos && !vacio && marcasVisibles.length > 0 && (() => {
            const conPromos = new Set(datos.marcas.map((g) => g.dominio));
            const sinHoy = marcasVisibles.filter((d) => !conPromos.has(d)).map((d) => nombres.get(d) ?? d);
            return sinHoy.length > 0 ? `Hoy no hay promociones de ${sinHoy.join(", ")}. ` : null;
          })()}
          <button type="button" onClick={() => abrirFiltros(true)} className="font-medium text-rosa-600 underline-offset-2 hover:underline">
            Filtrar marcas
          </button>
          {" · "}
          <button
            type="button"
            onClick={() => guardarFiltroMarcas({ modo: "todas" })}
            className="font-medium text-rosa-600 underline-offset-2 hover:underline"
          >
            Ver todas las marcas
          </button>
        </p>
      )}

      {vista === "promos" && !sinPromos && clave && (datos === null || datos.relacionadas.length > 0) && (
        <Parte titulo="De lo que buscaste" grupos={relacionadas} tipos={clave} filtros={filtros} marcasALaVista={MARCAS_RELACIONADAS} />
      )}
      {vista === "promos" && !sinPromos && (
      <Parte
        titulo={clave ? "Otros descuentos" : "Descuentos de hoy"}
        grupos={otras}
        tipos=""
        filtros={filtros}
        marcasALaVista={MARCAS_OTRAS}
      />
      )}

      <SugerirComercio origen="promociones" />
    </section>
  );
}

/** Qué dice el aviso cuando el filtro deja ver solo algunas marcas. */
function avisoFiltro(filtro: FiltroMarcas, visibles: string[], vacio: boolean, que: "promociones" | "prendas"): string {
  if (visibles.length === 0) {
    return filtro.modo === "favoritas"
      ? "Todavía no tienes marcas favoritas: márcalas con el corazón en Filtrar marcas, Escoger marcas. "
      : "Desactivaste todas las marcas: escoge alguna en Filtros. ";
  }
  const cuales = filtro.modo === "favoritas" ? "tus favoritas" : "las marcas que escogiste";
  if (vacio) return `${cuales === "tus favoritas" ? "Tus favoritas no tienen" : "Las marcas que escogiste no tienen"} ${que} hoy. `;
  return `Solo ${que} de ${cuales} (${visibles.length}). `;
}

/** Cuánto le queda de prueba gratis, con el enlace a la membresía. */
function QuedaPrueba({ hasta }: { hasta: string }) {
  const horas = Math.max(1, Math.round((new Date(hasta).getTime() - Date.now()) / 3_600_000));
  const n = horas >= 24 ? Math.round(horas / 24) : horas;
  const unidad = horas >= 24 ? (n === 1 ? "día" : "días") : n === 1 ? "hora" : "horas";
  return (
    <p className="rounded-full bg-rosa-50 px-3 py-1.5 text-xs text-noche/70">
      {n === 1 ? "Te queda" : "Te quedan"} {n} {unidad} de promociones gratis.{" "}
      <Link href="/membresia" className="font-medium text-rosa-600 underline-offset-2 hover:underline">
        Verlas siempre
      </Link>
    </p>
  );
}

function Parte({
  titulo,
  grupos,
  tipos,
  filtros,
  marcasALaVista,
}: {
  titulo: string;
  grupos: Grupo[] | null;
  tipos: string;
  filtros: string;
  marcasALaVista: number;
}) {
  const [todasLasMarcas, setTodasLasMarcas] = useState(false);
  const visibles = grupos && !todasLasMarcas ? grupos.slice(0, marcasALaVista) : grupos;
  return (
    <div>
      <h3 className="text-lg font-semibold text-noche">{titulo}</h3>
      <div className="mt-3 space-y-6">
        {visibles === null
          ? Array.from({ length: 2 }).map((_, i) => (
              <div key={i} className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {Array.from({ length: 4 }).map((_, j) => (
                  <div key={j} className="aspect-[3/4] animate-pulse rounded-xl bg-rosa-50" />
                ))}
              </div>
            ))
          : visibles.filter((g) => g.promos.length > 0 || g.total > 0).map((g) => <Marca key={g.dominio + filtros} grupo={g} tipos={tipos} filtros={filtros} />)}
      </div>
      {grupos && grupos.length > marcasALaVista && (
        <button
          type="button"
          onClick={() => setTodasLasMarcas((v) => !v)}
          className="mt-4 rounded-full border border-rosa-200 px-4 py-2 text-sm font-medium text-rosa-600 hover:bg-rosa-50"
        >
          {todasLasMarcas ? "Ver menos marcas" : `Ver más marcas (${grupos.length})`}
        </button>
      )}
    </div>
  );
}

/** Una marca: su vista previa y, al abrirla, todas sus promos. */
function Marca({ grupo, tipos, filtros }: { grupo: Grupo; tipos: string; filtros: string }) {
  const [todas, setTodas] = useState<ProductoTienda[] | null>(null);
  const [cargando, setCargando] = useState(false);

  async function cargar(desde: number) {
    setCargando(true);
    try {
      const r = await fetch(
        `/api/promos?marca=${encodeURIComponent(grupo.dominio)}&tipos=${encodeURIComponent(tipos)}&desde=${desde}${filtros}`
      );
      const j = await r.json();
      setTodas((antes) => [...(desde === 0 ? [] : (antes ?? [])), ...(j.promos ?? [])]);
    } finally {
      setCargando(false);
    }
  }

  const abierta = todas !== null;
  const lista = abierta ? todas : grupo.promos;
  const faltan = abierta && todas.length < grupo.total;

  return (
    <div>
      <p className="flex items-baseline gap-2 text-sm">
        <span className="inline-flex items-center gap-1.5 font-semibold text-noche">
          {grupo.tienda}
          {esColombiana(grupo.dominio) && <BanderaColombia />}
        </span>
        <span className="text-noche/40">
          {grupo.total} {grupo.total === 1 ? "promo" : "promos"}
        </span>
      </p>
      <div className={`mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4 ${abierta ? "lg:grid-cols-5" : ""}`}>
        {lista.map((p) => (
          <Tarjeta key={p.url} p={p} />
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
        {!abierta && grupo.total > grupo.promos.length && (
          <button
            type="button"
            disabled={cargando}
            onClick={() => {
              anotar("promo_marca_abierta", { tienda: grupo.tienda });
              cargar(0);
            }}
            className="text-sm font-medium text-rosa-600 underline-offset-2 hover:underline disabled:opacity-50"
          >
            {cargando ? "Cargando..." : `Ver más promos de ${grupo.tienda} (${grupo.total})`}
          </button>
        )}
        {faltan && (
          <button
            type="button"
            disabled={cargando}
            onClick={() => cargar(todas.length)}
            className="text-sm font-medium text-rosa-600 underline-offset-2 hover:underline disabled:opacity-50"
          >
            {cargando ? "Cargando..." : `Cargar más (${grupo.total - todas.length})`}
          </button>
        )}
        {abierta && (
          <button type="button" onClick={() => setTodas(null)} className="text-sm text-noche/50 underline-offset-2 hover:underline">
            Ver menos
          </button>
        )}
      </div>
    </div>
  );
}

/** "Solo promociones" o "Ver todo". */
function SelectorVista({ vista }: { vista: VistaPromos }) {
  const opciones: Array<{ valor: VistaPromos; texto: string }> = [
    { valor: "promos", texto: "Solo promociones" },
    { valor: "todo", texto: "Ver todo" },
  ];
  return (
    <div role="group" aria-label="Qué ver" className="mt-3 inline-flex rounded-full border border-rosa-200 bg-white p-0.5">
      {opciones.map((o) => (
        <button
          key={o.valor}
          type="button"
          aria-pressed={vista === o.valor}
          onClick={() => {
            if (vista === o.valor) return;
            anotar("promos_vista", { vista: o.valor });
            guardarVista(o.valor);
          }}
          className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
            vista === o.valor ? "bg-noche text-white" : "text-noche/60 hover:text-noche"
          }`}
        >
          {o.texto}
        </button>
      ))}
    </div>
  );
}

/** En "Ver todo", el filtro ofrece todos los tipos (no solo los que hoy tienen promo). */
function facetasDeTodo(f: Facetas | null, seccion: SeccionPromos = "ropa"): Facetas {
  return {
    tipos: Object.keys(NOMBRE_TIPO)
      .filter((tipo) => tipo !== "cinturon" && vaEnSeccion(tipo, seccion))
      .map((tipo) => ({ tipo, n: 0 })),
    tallas: f?.tallas ?? [],
  };
}

// De cada marca se ven estas de entrada; "Ver más" muestra el resto.
const VISTA_PREVIA_TODO = 8;

/**
 * "Ver todo": las marcas que deja ver el filtro, con las favoritas
 * primero. Cada marca trae sus prendas cuando la usuaria llega a ella
 * (ver MarcaTodo); las favoritas, de una.
 */
function VerTodo({
  marcasVisibles,
  favoritas,
  filtroMarcas,
  filtros,
  onEscoger,
  seccion,
  conPromos,
}: {
  marcasVisibles: string[] | null;
  favoritas: string[];
  filtroMarcas: FiltroMarcas;
  filtros: string;
  onEscoger: () => void;
  seccion: SeccionPromos;
  // Las marcas con promociones de esta sección hoy.
  conPromos: Set<string>;
}) {
  const [marcas, setMarcas] = useState<Marca[] | null>(null);
  useEffect(() => {
    // En Promociones van todas, también las de solo zapatos.
    cargarMarcas().then((ms) =>
      setMarcas(
        ms.filter((m) =>
          seccion === "zapatos" ? m.calzado || m.soloCalzado || conPromos.has(m.dominio) : true
        )
      )
    );
    // conPromos cambia de identidad en cada render: se mira su contenido.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seccion, Array.from(conPromos).sort().join(",")]);
  const fav = new Set(favoritas);
  const lista =
    marcas &&
    favoritasPrimero(
      marcasVisibles === null ? marcas : marcas.filter((m) => marcasVisibles.includes(m.dominio)),
      favoritas,
      (m) => m.dominio
    );

  return (
    <div className="space-y-6">
      <p className="rounded-xl bg-rosa-50/70 px-4 py-2.5 text-sm text-noche/70">
        {marcasVisibles !== null
          ? avisoFiltro(filtroMarcas, marcasVisibles, false, "prendas")
          : favoritas.length > 0
            ? "Todas las marcas, con tus favoritas primero. "
            : "Estás viendo todas las marcas. "}
        <button type="button" onClick={onEscoger} className="font-medium text-rosa-600 underline-offset-2 hover:underline">
          Filtrar marcas
        </button>
      </p>
      {lista === null
        ? Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {Array.from({ length: 4 }).map((_, j) => (
                <div key={j} className="aspect-[3/4] animate-pulse rounded-xl bg-rosa-50" />
              ))}
            </div>
          ))
        : lista.map((m) => (
            <MarcaTodo key={m.dominio + filtros} marca={m} filtros={filtros} deUna={fav.has(m.dominio) || marcasVisibles !== null} />
          ))}
    </div>
  );
}

/**
 * Una marca en "Ver todo". Pide sus prendas a la tienda (en vivo, ver
 * app/api/promos/todo) solo cuando está por aparecer en la pantalla: con
 * más de 40 marcas, pedirlas todas de entrada sería lento y pesado. Las
 * favoritas (pocas) se piden de una (`deUna`).
 */
function MarcaTodo({ marca, filtros, deUna }: { marca: Marca; filtros: string; deUna: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [prendas, setPrendas] = useState<ProductoTienda[] | null>(null);
  const [siguiente, setSiguiente] = useState<number | null>(null);
  const [abierta, setAbierta] = useState(false);
  const [cargando, setCargando] = useState(false);
  // Los filtros vigentes. Al cambiarlos se borra lo de antes (si no, una
  // marca que ya se había cargado seguía mostrando la ropa después de
  // escoger Zapatos), y una respuesta que llega tarde, de los filtros
  // anteriores, se descarta.
  const filtrosVigentes = useRef(filtros);
  useEffect(() => {
    filtrosVigentes.current = filtros;
    setPrendas(null);
    setSiguiente(null);
    setAbierta(false);
  }, [filtros]);

  const cargar = useCallback(
    async (desde: number) => {
      setCargando(true);
      const pedidoCon = filtros;
      try {
        const r = await fetch(`/api/promos/todo?marca=${encodeURIComponent(marca.dominio)}&desde=${desde}${filtros}`);
        const j = await r.json();
        if (filtrosVigentes.current !== pedidoCon) return;
        const nuevas = (j.prendas ?? []) as ProductoTienda[];
        setPrendas((antes) => {
          // La primera página reemplaza (puede pedirse dos veces); las
          // siguientes se suman sin repetir.
          if (desde === 1) return nuevas;
          const ya = new Set((antes ?? []).map((p) => p.url));
          return [...(antes ?? []), ...nuevas.filter((p) => !ya.has(p.url))];
        });
        setSiguiente(j.siguiente ?? null);
      } catch {
        if (filtrosVigentes.current !== pedidoCon) return;
        setPrendas((antes) => antes ?? []);
        setSiguiente(null);
      } finally {
        if (filtrosVigentes.current === pedidoCon) setCargando(false);
      }
    },
    [marca.dominio, filtros]
  );

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (deUna || typeof IntersectionObserver === "undefined") {
      cargar(1);
      return;
    }
    const obs = new IntersectionObserver(
      (entradas) => {
        if (entradas.some((e) => e.isIntersecting)) {
          obs.disconnect();
          cargar(1);
        }
      },
      { rootMargin: "600px 0px" }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [cargar, deUna]);

  // Sin nada con talla disponible (o con esos filtros): la marca no se muestra.
  if (prendas && prendas.length === 0 && !cargando) return null;
  const visibles = prendas ? (abierta ? prendas : prendas.slice(0, VISTA_PREVIA_TODO)) : null;
  const hayMas = prendas && (prendas.length > VISTA_PREVIA_TODO || siguiente !== null);

  return (
    <div ref={ref}>
      <p className="flex items-center gap-1.5 text-sm font-semibold text-noche">
        {marca.nombre}
        {esColombiana(marca.dominio) && <BanderaColombia />}
      </p>
      <div className={`mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4 ${abierta ? "lg:grid-cols-5" : ""}`}>
        {visibles
          ? visibles.map((p) => <Tarjeta key={p.url} p={p} />)
          : Array.from({ length: 4 }).map((_, j) => <div key={j} className="aspect-[3/4] animate-pulse rounded-xl bg-rosa-50" />)}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
        {!abierta && hayMas && (
          <button
            type="button"
            onClick={() => {
              anotar("promo_marca_abierta", { tienda: marca.nombre, vista: "todo" });
              setAbierta(true);
              if (prendas!.length <= VISTA_PREVIA_TODO && siguiente !== null) cargar(siguiente);
            }}
            className="text-sm font-medium text-rosa-600 underline-offset-2 hover:underline"
          >
            Ver más de {marca.nombre}
          </button>
        )}
        {abierta && siguiente !== null && (
          <button
            type="button"
            disabled={cargando}
            onClick={() => cargar(siguiente)}
            className="text-sm font-medium text-rosa-600 underline-offset-2 hover:underline disabled:opacity-50"
          >
            {cargando ? "Cargando..." : "Cargar más"}
          </button>
        )}
        {abierta && (
          <button type="button" onClick={() => setAbierta(false)} className="text-sm text-noche/50 underline-offset-2 hover:underline">
            Ver menos
          </button>
        )}
      </div>
    </div>
  );
}

/** Se acabó la prueba: el aviso de la membresía, con unas promos borrosas detrás. */
function Bloqueo({ plan }: { plan: Acceso["plan"] }) {
  const [muestra, setMuestra] = useState<ProductoTienda[]>([]);
  useEffect(() => {
    anotar("promo_bloqueada", { plan });
    fetch("/api/promos?muestra=1")
      .then((r) => r.json())
      .then((j) => setMuestra(j.promos ?? []))
      .catch(() => {});
  }, [plan]);

  const sinCuenta = plan === "anonimo";
  return (
    <div className="space-y-3">
    <section aria-labelledby="promos-titulo" className="relative overflow-hidden rounded-3xl border border-rosa-100 bg-white">
      <div aria-hidden className="pointer-events-none grid select-none grid-cols-2 gap-3 p-4 opacity-60 blur-sm sm:grid-cols-4">
        {muestra.slice(0, 8).map((p) => (
          <div key={p.url} className="aspect-[3/4] overflow-hidden rounded-xl bg-rosa-50">
            {p.imagen && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={p.imagen} alt="" className="h-full w-full object-cover" />
            )}
          </div>
        ))}
        {muestra.length === 0 &&
          Array.from({ length: 8 }).map((_, i) => <div key={i} className="aspect-[3/4] rounded-xl bg-rosa-100" />)}
      </div>
      <div className="absolute inset-0 flex items-center justify-center bg-white/60 p-6">
        <div className="max-w-md rounded-2xl bg-white p-6 text-center shadow-suave">
          <h2 id="promos-titulo" className="font-display text-2xl text-noche">
            {sinCuenta ? "Mira las promociones 2 días más" : "Las promociones son de la membresía"}
          </h2>
          <p className="mt-2 text-sm text-noche/65">
            {sinCuenta
              ? "Crea tu cuenta gratis con tu correo y sigue viendo las rebajas de todas las tiendas, en tallas disponibles."
              : "Tu prueba gratis terminó. Con la membresía ves todos los días las rebajas de todas las tiendas, y te avisamos cuando baja lo que te gusta."}
          </p>
          {!sinCuenta && (
            <p className="mt-3 text-sm text-noche">
              <span className="font-semibold">{pesos(PRECIOS.mensual)} al mes</span>{" "}
              <span className="text-noche/40 line-through">{pesos(PRECIOS_NORMALES.mensual)}</span>
            </p>
          )}
          <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-center">
            {sinCuenta && (
              <Link
                href="/entrar?volver=/&motivo=Crea tu cuenta gratis y ve las promociones 2 días más."
                className="rounded-full bg-noche px-5 py-2.5 text-sm font-medium text-white transition hover:bg-rosa-500"
              >
                Crear mi cuenta gratis
              </Link>
            )}
            <Link
              href="/membresia"
              className={
                sinCuenta
                  ? "rounded-full border border-noche/20 px-5 py-2.5 text-sm font-medium text-noche transition hover:border-rosa-400"
                  : "rounded-full bg-noche px-5 py-2.5 text-sm font-medium text-white transition hover:bg-rosa-500"
              }
            >
              Ver la membresía
            </Link>
          </div>
        </div>
      </div>
    </section>
    </div>
  );
}

function Tarjeta({ p }: { p: ProductoTienda }) {
  return (
    <a
      href={p.url}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => anotarClicComercio({ tienda: p.tienda, dominio: p.dominio, origen: "promo", prenda: p.titulo })}
      className="group relative flex flex-col overflow-hidden rounded-xl border border-rosa-100 bg-white transition hover:border-rosa-300 hover:shadow-md"
    >
      <div className="relative aspect-[3/4] overflow-hidden bg-rosa-50">
        {p.imagen && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={p.imagen}
            alt={p.titulo}
            loading="lazy"
            className="h-full w-full object-cover transition group-hover:scale-105"
          />
        )}
        {descuento(p) && (
          <span className="absolute left-1.5 top-1.5 rounded-full bg-noche px-2 py-0.5 text-[11px] font-semibold text-white">
            -{descuento(p)}%
          </span>
        )}
        <BotonAvisame prenda={{ url: p.url, titulo: p.titulo, imagen: p.imagen, precioCop: p.precioCop }} />
      </div>
      <div className="flex flex-1 flex-col gap-0.5 p-2.5">
        <p className="line-clamp-2 text-xs leading-snug text-noche/80">{p.titulo}</p>
        {p.precioCop && (
          <p className="mt-auto text-sm font-semibold text-noche">
            {pesos(p.precioCop)}{" "}
            {p.precioAntesCop && (
              <span className="text-[11px] font-normal text-noche/40 line-through">{pesos(p.precioAntesCop)}</span>
            )}
          </p>
        )}
        <p className="text-[11px] text-noche/40">{p.tienda}</p>
      </div>
    </a>
  );
}

/**
 * El panel de Filtros (tipo de prenda, Mi talla y Mis marcas favoritas).
 * Lo abre el botón de rayitas de la barra de arriba, al lado de
 * "Promociones" (ver lib/filtros-promos.ts). Va fijo debajo de la barra:
 * en celular de borde a borde, en computador a la derecha.
 */
function PanelFiltros({ onCerrar, children, titulo = "Filtros" }: { onCerrar: () => void; children: React.ReactNode; titulo?: string }) {
  useEffect(() => {
    const conEsc = (e: KeyboardEvent) => e.key === "Escape" && onCerrar();
    window.addEventListener("keydown", conEsc);
    return () => window.removeEventListener("keydown", conEsc);
  }, [onCerrar]);
  return (
    <>
      {/* Tocar afuera lo cierra. */}
      <div className="fixed inset-0 z-30 bg-noche/10" onClick={onCerrar} aria-hidden />
      <div
        role="dialog"
        aria-label={titulo}
        className="fixed inset-x-4 top-20 z-40 max-h-[75vh] overflow-y-auto rounded-2xl border border-rosa-100 bg-white p-4 shadow-suave lg:inset-x-auto lg:right-8 lg:w-[30rem]"
      >
        <div className="mb-3 flex items-center justify-between">
          <p className="text-sm font-semibold text-noche">{titulo}</p>
          <button type="button" onClick={onCerrar} className="text-xs text-noche/50 underline">
            Listo
          </button>
        </div>
        {children}
      </div>
    </>
  );
}

// Cómo se ve cada tipo en los botones (en plural). Es también la lista de
// opciones de "Ver todo" (facetasDeTodo), según la sección: la ropa en
// Promociones y el calzado en Zapatos (lib/calzado.ts).
const NOMBRE_TIPO: Record<string, string> = {
  blusa: "Blusas", camisa: "Camisas", camiseta: "Camisetas", top: "Tops", body: "Bodys", buzo: "Buzos",
  sueter: "Suéteres", cardigan: "Cárdigans", chaqueta: "Chaquetas", blazer: "Blazers", abrigo: "Abrigos",
  chaleco: "Chalecos", pantalon: "Pantalones", jean: "Jeans", falda: "Faldas", short: "Shorts",
  vestido: "Vestidos", enterizo: "Enterizos", conjunto: "Conjuntos", cinturon: "Cinturones",
  tenis: "Tenis", sandalia: "Sandalias", zapato: "Zapatos", bota: "Botas",
};

function Boton({ activo, onClick, children }: { activo: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={activo}
      className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
        activo ? "border-noche bg-noche text-white" : "border-rosa-200 bg-white text-noche/70 hover:border-rosa-400"
      }`}
    >
      {children}
    </button>
  );
}

/**
 * El filtro por precio (lib/precio-filtro.ts), para ropa y zapatos. Se
 * puede escoger más de un rango; dura lo que dure la visita.
 */
function FiltroPrecio({ precios, onPrecios }: { precios: RangoPrecio[]; onPrecios: (p: RangoPrecio[]) => void }) {
  const alternar = (r: RangoPrecio) => onPrecios(precios.includes(r) ? precios.filter((x) => x !== r) : [...precios, r]);
  return (
    <div className="mt-4">
      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-noche/50">Precio</p>
      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 sm:flex-wrap">
        <Boton activo={precios.length === 0} onClick={() => onPrecios([])}>
          Todos
        </Boton>
        {RANGOS_PRECIO.map((r) => (
          <Boton key={r.rango} activo={precios.includes(r.rango)} onClick={() => alternar(r.rango)}>
            {r.nombre}
          </Boton>
        ))}
      </div>
    </div>
  );
}

/**
 * Filtros de tipo de prenda y talla. La prenda se escoge para esta
 * visita; la talla queda guardada ("Mi talla") y se cambia aquí mismo
 * cuando quiera. Los números dicen cuántas promos hay con cada uno.
 */
function Filtros({
  facetas,
  conNumeros = true,
  prendas,
  onPrendas,
  tallas,
  onTallas,
  seccion = "ropa",
}: {
  facetas: Facetas | null;
  // En "Ver todo" los números (que cuentan promos) no aplican.
  conNumeros?: boolean;
  prendas: string[];
  onPrendas: (p: string[]) => void;
  // Las tallas de esta sección y cómo guardarlas (sin tocar las de la otra).
  tallas: string[];
  onTallas: (t: string[]) => void;
  seccion?: SeccionPromos;
}) {
  const [masTallas, setMasTallas] = useState(false);
  // Mientras llegan, el lugar de los filtros (si no, el panel abre solo
  // con la lista de marcas y los filtros aparecen después encima).
  if (!facetas) {
    return (
      <div className="space-y-4" aria-busy="true">
        {["Tipo de prenda", "Mi talla"].map((t) => (
          <div key={t}>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-noche/50">{t}</p>
            <div className="flex gap-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <span key={i} className="h-7 w-16 animate-pulse rounded-full bg-rosa-50" />
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  }
  const alternar = (lista: string[], x: string) => (lista.includes(x) ? lista.filter((y) => y !== x) : [...lista, x]);
  const cuantasTalla = new Map(facetas.tallas.map((t) => [t.talla, t.n]));
  // Tipo de prenda por grupos (lib/grupos-prenda.ts): "Blusas" son blusas,
  // camisas, tops y bodys. Sale el grupo si hay algo de él.
  const cuantosTipo = new Map(facetas.tipos.map((t) => [t.tipo, t.n]));
  const grupos = GRUPOS_PRENDA.filter((g) => g.tipos.some((t) => cuantosTipo.has(t)));
  const cuantosDe = (g: GrupoPrenda) => g.tipos.reduce((s, t) => s + (cuantosTipo.get(t) ?? 0), 0);
  const subsEscogidos = prendas.filter(esSubCalzado);
  const grupoActivo = (g: GrupoPrenda) =>
    g.tipos.some((t) => prendas.includes(t)) || (g.id === "zapatos" && subsEscogidos.length > 0);
  const alternarGrupo = (g: GrupoPrenda) => {
    const sinGrupo = prendas.filter((t) => !g.tipos.includes(t) && !(g.id === "zapatos" && esSubCalzado(t)));
    onPrendas(grupoActivo(g) ? sinGrupo : [...sinGrupo, ...g.tipos]);
  };
  // El segundo filtro de Zapatos: con alguno escogido, reemplaza a "todos
  // los zapatos"; sin ninguno, vuelven todos.
  const zapatos = GRUPOS_PRENDA.find((g) => g.id === "zapatos");
  const cuantosSub = new Map((facetas.calzados ?? []).map((c) => [c.sub, c.n]));
  const escogerSubs = (subs: string[]) => {
    const sinZapatos = prendas.filter((t) => !esSubCalzado(t) && !zapatos?.tipos.includes(t));
    onPrendas(subs.length > 0 ? [...sinZapatos, ...subs] : [...sinZapatos, ...(zapatos?.tipos ?? [])]);
  };
  // Las escogidas siempre se ven, aunque hoy no tengan promos.
  // Las de zapato van aparte y siempre del 35 al 42 (pedido de Juliana),
  // haya o no promos de esa talla hoy. Las de ropa, las que traen las promos.
  const deRopa = (t: string) => !TALLAS_ZAPATO.includes(t);
  const todasTallas = ordenarTallas(Array.from(new Set([...facetas.tallas.map((t) => t.talla), ...tallas].filter(deRopa))));
  const letras = seccion === "zapatos" ? [] : todasTallas.filter(esTallaDeLetra);
  const numeros = seccion === "zapatos" ? [] : todasTallas.filter((t) => !esTallaDeLetra(t));
  const numeroEscogido = tallas.some((t) => deRopa(t) && !esTallaDeLetra(t));

  return (
    <div className="space-y-4">
      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-noche/50">Tipo de prenda</p>
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 sm:flex-wrap">
          <Boton activo={prendas.length === 0} onClick={() => onPrendas([])}>
            Todas
          </Boton>
          {grupos.map((g) => (
            <Boton key={g.id} activo={grupoActivo(g)} onClick={() => alternarGrupo(g)}>
              {g.nombre} {conNumeros && <span className="opacity-60">{cuantosDe(g)}</span>}
            </Boton>
          ))}
        </div>
        {zapatos && grupoActivo(zapatos) && (
          <div className="mt-3 rounded-xl bg-rosa-50/60 p-2.5">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-noche/50">¿Qué zapatos?</p>
            <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 sm:flex-wrap">
              <Boton activo={subsEscogidos.length === 0} onClick={() => escogerSubs([])}>
                Todos
              </Boton>
              {SUBTIPOS_CALZADO.map((s) => {
                const v = valorSub(s.sub);
                return (
                  <Boton key={s.sub} activo={subsEscogidos.includes(v)} onClick={() => escogerSubs(alternar(subsEscogidos, v))}>
                    {s.nombre} {conNumeros && <span className="opacity-60">{cuantosSub.get(v) ?? 0}</span>}
                  </Boton>
                );
              })}
            </div>
          </div>
        )}
      </div>
      <div>
        <p className="mb-2 flex flex-wrap items-baseline gap-x-2 text-xs font-semibold uppercase tracking-wide text-noche/50">
          Mi talla
          <span className="font-normal normal-case tracking-normal text-noche/40">
            {tallas.length > 0
              ? "Guardada para la próxima vez. Tócala para cambiarla."
              : "Escógela y la guardamos para la próxima vez."}
          </span>
        </p>
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 sm:flex-wrap">
          <Boton activo={tallas.length === 0} onClick={() => onTallas([])}>
            Todas
          </Boton>
          {letras.map((t) => (
            <Boton key={t} activo={tallas.includes(t)} onClick={() => onTallas(alternar(tallas, t))}>
              {t} {conNumeros && <span className="opacity-60">{cuantasTalla.get(t) ?? 0}</span>}
            </Boton>
          ))}
          {numeros.length > 0 && !masTallas && !numeroEscogido && (
            <button
              type="button"
              onClick={() => setMasTallas(true)}
              className="shrink-0 px-2 py-1.5 text-xs font-medium text-rosa-600 underline-offset-2 hover:underline"
            >
              Tallas en número ({numeros.length})
            </button>
          )}
        </div>
        {numeros.length > 0 && (masTallas || numeroEscogido) && (
          <div className="-mx-1 mt-2 flex gap-2 overflow-x-auto px-1 pb-1 sm:flex-wrap">
            {numeros.map((t) => (
              <Boton key={t} activo={tallas.includes(t)} onClick={() => onTallas(alternar(tallas, t))}>
                {t} {conNumeros && <span className="opacity-60">{cuantasTalla.get(t) ?? 0}</span>}
              </Boton>
            ))}
          </div>
        )}
      </div>
      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-noche/50">Talla de zapato</p>
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 sm:flex-wrap">
          {TALLAS_ZAPATO.map((t) => (
            <Boton key={t} activo={tallas.includes(t)} onClick={() => onTallas(alternar(tallas, t))}>
              {t} {conNumeros && <span className="opacity-60">{cuantasTalla.get(t) ?? 0}</span>}
            </Boton>
          ))}
        </div>
      </div>
    </div>
  );
}
