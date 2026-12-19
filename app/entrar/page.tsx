"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import toast from "react-hot-toast";
import { fetchConDispositivo } from "@/lib/device-id";
import { motivoSeguro, rutaInterna } from "@/lib/ruta-segura";
import { useAnotarUnaVez } from "@/lib/use-evento";

// Ingreso en dos pasos: correo → código de 6 dígitos. No hay contraseña
// a propósito, así que tampoco hay nada que recuperar. Si la cuenta no
// tiene celular, un tercer paso lo pide (sin código por mensaje).
//
// La petición va con fetchConDispositivo para que el servidor sepa qué
// navegador es y pueda unir lo que la usuaria ya tenía sin cuenta —el
// clóset, los outfits, el perfil— con la cuenta del correo.
// useSearchParams() obliga a renderizar en el navegador, y Next se
// niega a prerenderizar la página si eso no está envuelto en Suspense.
// El formulario va adentro; esto de afuera solo pone el límite.
export default function EntrarPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-md py-10" />}>
      <Formulario />
    </Suspense>
  );
}

function Formulario() {
  useAnotarUnaVez("entrar_visto");
  const params = useSearchParams();
  // Solo rutas de este sitio: ver lib/ruta-segura.ts.
  const volverA = rutaInterna(params.get("volver"));
  const motivo = motivoSeguro(params.get("motivo"));

  const [paso, setPaso] = useState<"correo" | "codigo" | "celular">("correo");
  const [correo, setCorreo] = useState("");
  const [codigo, setCodigo] = useState("");
  const [celular, setCelular] = useState("");
  const [cargando, setCargando] = useState(false);
  // Sin marcar por defecto: un consentimiento válido exige una acción
  // explícita, no una casilla premarcada.
  const [acepto, setAcepto] = useState(false);

  async function pedirCodigo(e: React.FormEvent) {
    e.preventDefault();
    setCargando(true);
    try {
      const res = await fetch("/api/auth/codigo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: correo }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "No pudimos enviarte el código");
      setPaso("codigo");
      toast.success("Te mandamos un código a tu correo");
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setCargando(false);
    }
  }

  async function validarCodigo(e: React.FormEvent) {
    e.preventDefault();
    setCargando(true);
    try {
      const res = await fetchConDispositivo("/api/auth/verificar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: correo, codigo, aceptaPolitica: acepto }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "No pudimos validar el código");
      if (json.pideCelular) {
        setPaso("celular");
        return;
      }
      toast.success("¡Listo! Ya estás dentro");
      // Carga completa y no router.push: la barra de arriba (y el botón
      // Admin) solo pregunta quién es al cargar la página, y con push
      // seguía diciendo "Entrar" hasta recargar a mano.
      window.location.assign(volverA);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setCargando(false);
    }
  }

  async function guardarCelular(e: React.FormEvent) {
    e.preventDefault();
    setCargando(true);
    try {
      const res = await fetchConDispositivo("/api/auth/celular", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ celular }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "No pudimos guardar tu celular");
      toast.success("¡Listo! Ya estás dentro");
      // Carga completa y no router.push: la barra de arriba (y el botón
      // Admin) solo pregunta quién es al cargar la página, y con push
      // seguía diciendo "Entrar" hasta recargar a mano.
      window.location.assign(volverA);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setCargando(false);
    }
  }

  if (paso === "celular") {
    return (
      <div className="mx-auto max-w-md py-10">
        <div className="rounded-2xl border border-rosa-100 bg-white p-7 shadow-sm sm:p-9">
          <h1 className="font-display text-3xl text-noche">Tu celular</h1>
          <p className="mt-3 text-sm text-noche/60">
            Un último dato para tu cuenta. No te mandamos ningún código: lo usamos solo para contactarte
            sobre tu cuenta y tu membresía.
          </p>
          <form onSubmit={guardarCelular} className="mt-6 space-y-4">
            <div>
              <label htmlFor="celular" className="text-sm font-medium text-noche/80">
                Celular
              </label>
              <div className="mt-1.5 flex items-center gap-2 rounded-full border border-rosa-200 bg-rosa-50/40 px-4 focus-within:border-rosa-400 focus-within:bg-white">
                <span className="text-sm text-noche/50">+57</span>
                <input
                  id="celular"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  required
                  value={celular}
                  onChange={(e) => setCelular(e.target.value.replace(/[^\d ]/g, "").slice(0, 13))}
                  placeholder="300 123 4567"
                  className="w-full bg-transparent py-2.5 text-sm outline-none"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={cargando || celular.replace(/\D/g, "").length !== 10}
              className="w-full rounded-full bg-noche px-6 py-2.5 text-sm font-medium text-white transition hover:bg-rosa-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {cargando ? "Guardando..." : "Continuar"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md py-10">
      <div className="rounded-2xl border border-rosa-100 bg-white p-7 shadow-sm sm:p-9">
        <h1 className="font-display text-3xl text-noche">
          {paso === "correo" ? "Entra con tu correo" : "Revisa tu correo"}
        </h1>

        {motivo && paso === "correo" && (
          <p className="mt-3 rounded-xl bg-rosa-50 p-3 text-sm text-noche/70">
            {motivo}
          </p>
        )}

        <p className="mt-3 text-sm text-noche/60">
          {paso === "correo"
            ? "Te mandamos un código de 6 dígitos. No tienes que crear ninguna contraseña."
            : `Escribe el código que le mandamos a ${correo}.`}
        </p>

        {paso === "correo" ? (
          <form onSubmit={pedirCodigo} className="mt-6 space-y-4">
            <div>
              <label htmlFor="correo" className="text-sm font-medium text-noche/80">
                Tu correo
              </label>
              <input
                id="correo"
                type="email"
                required
                autoComplete="email"
                value={correo}
                onChange={(e) => setCorreo(e.target.value)}
                placeholder="tucorreo@ejemplo.com"
                className="mt-1.5 w-full rounded-full border border-rosa-200 bg-rosa-50/40 px-4 py-2.5 text-sm outline-none transition focus:border-rosa-400 focus:bg-white"
              />
            </div>
            <label className="flex items-start gap-2.5 text-xs text-noche/60">
              <input
                type="checkbox"
                checked={acepto}
                onChange={(e) => setAcepto(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 rounded border-rosa-300 text-rosa-500 focus:ring-rosa-400"
              />
              <span>
                Acepto los{" "}
                <Link
                  href="/terminos"
                  target="_blank"
                  className="font-medium text-rosa-600 underline underline-offset-2"
                >
                  términos y condiciones
                </Link>{" "}
                y la{" "}
                <Link
                  href="/privacy"
                  target="_blank"
                  className="font-medium text-rosa-600 underline underline-offset-2"
                >
                  política de privacidad
                </Link>
                . Uso mi correo, mi celular y mis datos de perfil según se explica ahí.
              </span>
            </label>
            <button
              type="submit"
              disabled={cargando || !acepto}
              className="w-full rounded-full bg-noche px-6 py-2.5 text-sm font-medium text-white transition hover:bg-rosa-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {cargando ? "Enviando..." : "Mandarme el código"}
            </button>
          </form>
        ) : (
          <form onSubmit={validarCodigo} className="mt-6 space-y-4">
            <div>
              <label htmlFor="codigo" className="text-sm font-medium text-noche/80">
                Código de 6 dígitos
              </label>
              <input
                id="codigo"
                // inputMode numérico para que en el celular salga el
                // teclado de números; one-time-code deja que el sistema
                // lo autocomplete desde el correo.
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                required
                value={codigo}
                onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ""))}
                placeholder="000000"
                className="mt-1.5 w-full rounded-full border border-rosa-200 bg-rosa-50/40 px-4 py-2.5 text-center text-lg tracking-[0.5em] outline-none transition focus:border-rosa-400 focus:bg-white"
              />
            </div>
            <button
              type="submit"
              disabled={cargando || codigo.length !== 6}
              className="w-full rounded-full bg-noche px-6 py-2.5 text-sm font-medium text-white transition hover:bg-rosa-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {cargando ? "Validando..." : "Entrar"}
            </button>
            <button
              type="button"
              onClick={() => {
                setPaso("correo");
                setCodigo("");
              }}
              className="w-full text-center text-xs text-noche/50 underline"
            >
              Usar otro correo
            </button>
          </form>
        )}

        <p className="mt-6 text-xs text-noche/40">
          Usamos tu correo solo para que puedas volver a entrar, para
          avisarte de tu membresía y para contarte si baja de precio una
          prenda a la que le diste corazón. Nada más.
        </p>
      </div>
    </div>
  );
}
