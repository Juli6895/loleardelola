"use client";

import { useEffect, useMemo, useState } from "react";
import { fetchConDispositivo } from "@/lib/device-id";
import { SQL_COMERCIOS } from "@/lib/sql-comercios";

// /admin → "Comercios de la app": agregar un comercio a mano (la app
// prueba que pueda leer su catálogo) y quitar o volver a poner los que hay.
// Ver app/api/admin/comercios/route.ts y lib/comercios-admin.ts.

type Comercio = {
  dominio: string;
  nombre: string;
  plataforma: string | null;
  origen: "codigo" | "admin";
  activo: boolean;
  calzado: boolean;
  soloCalzado: boolean;
  colombiana: boolean;
};

const PLATAFORMA: Record<string, string> = {
  shopify: "Shopify",
  vtex: "VTEX",
  woo: "WooCommerce",
  storefront: "Tienda propia",
};

export default function AdminComercios() {
  const [lista, setLista] = useState<Comercio[] | null>(null);
  const [faltaTabla, setFaltaTabla] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [buscar, setBuscar] = useState("");
  const [ocupado, setOcupado] = useState<string | null>(null);

  // Formulario
  const [url, setUrl] = useState("");
  const [nombre, setNombre] = useState("");
  const [tipo, setTipo] = useState<"ropa" | "ropa_y_zapatos" | "solo_zapatos">("ropa");
  const [colombiana, setColombiana] = useState(true);
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null);
  const [agregando, setAgregando] = useState(false);

  const cargar = () =>
    fetchConDispositivo("/api/admin/comercios")
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j.error ?? "No pudimos cargar los comercios.");
        setLista(j.comercios);
        setFaltaTabla(!!j.faltaTabla);
        setError(null);
      })
      .catch((e) => setError(e.message));

  useEffect(() => {
    cargar();
  }, []);

  async function enviar(cuerpo: Record<string, unknown>) {
    const r = await fetchConDispositivo("/api/admin/comercios", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(cuerpo),
    });
    const j = await r.json().catch(() => ({}));
    return { ok: r.ok, j };
  }

  async function agregar(e: React.FormEvent) {
    e.preventDefault();
    setAgregando(true);
    setAviso(null);
    const { ok, j } = await enviar({ accion: "agregar", url, nombre, tipo, colombiana });
    setAgregando(false);
    if (!ok) {
      setAviso({ ok: false, texto: j.error ?? "No pudimos agregar el comercio." });
      return;
    }
    const muestra = (j.prendas as string[] | undefined)?.length ? ` Por ejemplo: ${j.prendas.join(", ")}.` : "";
    setAviso({
      ok: true,
      texto: `Listo: ${nombre} quedó agregado (${PLATAFORMA[j.plataforma] ?? j.plataforma}). Leímos su catálogo.${muestra} En un par de minutos sale en toda la app.`,
    });
    setUrl("");
    setNombre("");
    setTipo("ropa");
    cargar();
  }

  async function cambiar(c: Comercio, accion: "quitar" | "restaurar") {
    if (accion === "quitar" && !window.confirm(`¿Quitar ${c.nombre} de la app? Sus prendas dejan de salir en búsquedas, promociones y marcas.`)) return;
    setOcupado(c.dominio);
    const { ok, j } = await enviar({ accion, dominio: c.dominio });
    setOcupado(null);
    if (!ok) {
      setError(j.error ?? "No pudimos guardar el cambio.");
      return;
    }
    cargar();
  }

  const filtrada = useMemo(() => {
    const q = buscar.trim().toLowerCase();
    const l = lista ?? [];
    return q ? l.filter((c) => c.nombre.toLowerCase().includes(q) || c.dominio.includes(q)) : l;
  }, [lista, buscar]);

  const activos = (lista ?? []).filter((c) => c.activo).length;

  return (
    <section className="rounded-2xl border border-rosa-100 bg-white p-5 shadow-sm sm:p-6">
      <h2 className="font-display text-xl text-noche">Comercios de la app</h2>
      <p className="mt-0.5 text-xs text-noche/50">
        Agrega un comercio a mano o quita uno. Los cambios salen en búsquedas, promociones, marcas y avisos de rebaja en un par de minutos.
      </p>

      {faltaTabla && <FaltaTabla />}

      <form onSubmit={agregar} className="mt-4 space-y-3 rounded-2xl bg-rosa-50 p-4">
        <p className="text-sm font-semibold text-noche">Agregar un comercio</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm">
            <span className="text-noche/70">Página de la tienda</span>
            <input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="tienda.com.co"
              inputMode="url"
              autoCapitalize="none"
              className="mt-1 w-full rounded-xl border border-rosa-200 bg-white px-3 py-2"
              required
            />
          </label>
          <label className="block text-sm">
            <span className="text-noche/70">Nombre como se verá</span>
            <input
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Nombre de la marca"
              maxLength={60}
              className="mt-1 w-full rounded-xl border border-rosa-200 bg-white px-3 py-2"
              required
            />
          </label>
        </div>
        <div className="flex flex-wrap gap-2 text-sm">
          {(
            [
              ["ropa", "Ropa"],
              ["ropa_y_zapatos", "Ropa y zapatos"],
              ["solo_zapatos", "Solo zapatos"],
            ] as const
          ).map(([v, t]) => (
            <button
              key={v}
              type="button"
              onClick={() => setTipo(v)}
              className={`rounded-full border px-3 py-1.5 ${tipo === v ? "border-rosa-500 bg-rosa-500 text-white" : "border-rosa-200 bg-white text-noche/70"}`}
            >
              {t}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-2 text-sm text-noche/80">
          <input type="checkbox" checked={colombiana} onChange={(e) => setColombiana(e.target.checked)} />
          Marca colombiana (lleva la banderita)
        </label>
        <button
          type="submit"
          disabled={agregando || faltaTabla}
          className="rounded-full bg-noche px-5 py-2 text-sm font-semibold text-white disabled:opacity-50"
        >
          {agregando ? "Probando su catálogo…" : "Agregar comercio"}
        </button>
        <p className="text-xs text-noche/50">
          La app revisa que pueda leer su catálogo (Shopify, VTEX o WooCommerce). Si no puede, no lo agrega.
        </p>
        {aviso && <p className={`text-sm ${aviso.ok ? "text-green-700" : "text-red-600"}`}>{aviso.texto}</p>}
      </form>

      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}

      <div className="mt-5 flex items-center justify-between gap-3">
        <p className="text-sm text-noche/70">
          {lista ? `${activos} comercios activos de ${lista.length}` : "Cargando…"}
        </p>
        <input
          value={buscar}
          onChange={(e) => setBuscar(e.target.value)}
          placeholder="Buscar comercio"
          className="w-40 rounded-xl border border-rosa-200 px-3 py-1.5 text-sm"
        />
      </div>

      <ul className="mt-3 divide-y divide-rosa-100">
        {filtrada.map((c) => (
          <li key={c.dominio} className={`flex items-center justify-between gap-3 py-2.5 ${c.activo ? "" : "opacity-50"}`}>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-noche">
                {c.nombre}
                {c.colombiana && <span className="ml-1" aria-label="Marca colombiana">🇨🇴</span>}
                {c.origen === "admin" && (
                  <span className="ml-2 rounded-full bg-rosa-100 px-2 py-0.5 text-[10px] font-semibold text-rosa-600">Agregado a mano</span>
                )}
                {!c.activo && <span className="ml-2 text-[11px] text-noche/60">(quitado)</span>}
              </p>
              <p className="truncate text-xs text-noche/50">
                {c.dominio} · {PLATAFORMA[c.plataforma ?? ""] ?? c.plataforma}
                {c.soloCalzado ? " · solo zapatos" : c.calzado ? " · ropa y zapatos" : ""}
              </p>
            </div>
            {c.activo ? (
              <button
                type="button"
                disabled={ocupado === c.dominio || faltaTabla}
                onClick={() => cambiar(c, "quitar")}
                className="shrink-0 rounded-full border border-red-200 px-3 py-1 text-xs font-medium text-red-600 disabled:opacity-50"
              >
                {c.origen === "admin" ? "Eliminar" : "Quitar"}
              </button>
            ) : (
              <button
                type="button"
                disabled={ocupado === c.dominio}
                onClick={() => cambiar(c, "restaurar")}
                className="shrink-0 rounded-full border border-rosa-200 px-3 py-1 text-xs font-medium text-rosa-600 disabled:opacity-50"
              >
                Volver a poner
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function FaltaTabla() {
  const [copiado, setCopiado] = useState(false);
  async function copiar() {
    try {
      await navigator.clipboard.writeText(SQL_COMERCIOS);
      setCopiado(true);
    } catch {
      setCopiado(false);
    }
  }
  return (
    <div className="mt-4 rounded-2xl border border-rosa-200 bg-rosa-50 px-4 py-4 text-sm text-noche/80">
      <p className="font-semibold text-noche">Falta un paso para poder agregar y quitar comercios</p>
      <ol className="mt-2 list-decimal space-y-1 pl-5">
        <li>Toca &quot;Copiar SQL&quot;.</li>
        <li>
          En Supabase (proyecto de LoleardLola) abre <b>SQL Editor</b>, pega y dale <b>Run</b>.
        </li>
        <li>Recarga esta página.</li>
      </ol>
      <button type="button" onClick={copiar} className="mt-3 rounded-full bg-noche px-4 py-1.5 text-xs font-semibold text-white">
        {copiado ? "¡Copiado!" : "Copiar SQL"}
      </button>
    </div>
  );
}
