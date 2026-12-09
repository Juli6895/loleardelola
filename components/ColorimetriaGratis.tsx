"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  CONTRASTES,
  ESTACIONES,
  SUBTONOS,
  inferirContraste,
  inferirEstacion,
  type Subtono,
  type TonoPiel,
} from "@/lib/image-consulting/colorimetria";
import { CABELLO_HEX, PIEL_HEX } from "@/lib/manual-colores";
import { colorAHex } from "@/lib/color-swatch";
import { tieneMembresia, useUsuario } from "@/lib/use-usuario";
import { anotar } from "@/lib/use-evento";
import { fetchConDispositivo } from "@/lib/device-id";

// Avisa (a Lola, en Mi perfil) que cambió algo del perfil.
export const PERFIL_CAMBIO = "loleardelola:perfil-cambio";

// =====================================================================
// La colorimetría gratis (diciembre de 2026, pedido de Juliana): sin
// cuenta, sin membresía y sin medidas. Tres preguntas (piel, cabello y
// qué joyas le iluminan la cara) y sale su contraste y, si se sabe el
// subtono, su estación con la paleta. Se calcula aquí mismo, sin IA.
// Las respuestas quedan en este aparato. Al final, la invitación al
// manual de estilo completo, que es de la membresía.
// =====================================================================

const GUARDADO = "loleardelola:colorimetria";

const PIELES: Array<{ valor: TonoPiel; nombre: string }> = [
  { valor: "blanca", nombre: "Clara" },
  { valor: "canela", nombre: "Canela" },
  { valor: "morena", nombre: "Morena" },
  { valor: "negra", nombre: "Oscura" },
];

const CABELLOS: Array<{ valor: string; nombre: string }> = [
  { valor: "negro", nombre: "Negro" },
  { valor: "castaño oscuro", nombre: "Castaño oscuro" },
  { valor: "castaño claro", nombre: "Castaño claro" },
  { valor: "rubio", nombre: "Rubio" },
  { valor: "cobrizo", nombre: "Cobrizo" },
  { valor: "canoso", nombre: "Canoso" },
];

const JOYAS: Array<{ valor: Subtono; nombre: string; hex: string }> = [
  { valor: "frio", nombre: "Plateadas", hex: "#c7cbd1" },
  { valor: "calido", nombre: "Doradas", hex: "#d4af5a" },
  { valor: "neutro", nombre: "Las dos por igual", hex: "#cdb98f" },
];

type Respuestas = { piel: TonoPiel | ""; cabello: string; subtono: Subtono | "" };

export default function ColorimetriaGratis({
  pielGuardada,
  cabelloGuardado,
  subtonoGuardado,
}: {
  // Lo que ya respondió en su perfil, si lo hizo.
  pielGuardada?: string | null;
  cabelloGuardado?: string | null;
  subtonoGuardado?: string | null;
}) {
  const { usuario } = useUsuario();
  const [r, setR] = useState<Respuestas>({ piel: "", cabello: "", subtono: "" });

  // Primero lo que quedó en este aparato; si no hay, lo del perfil.
  useEffect(() => {
    let previo: Partial<Respuestas> = {};
    try {
      previo = JSON.parse(localStorage.getItem(GUARDADO) ?? "{}");
    } catch {}
    setR({
      piel: (previo.piel || pielGuardada || "") as TonoPiel | "",
      cabello: previo.cabello || cabelloGuardado || "",
      subtono: (previo.subtono || subtonoGuardado || "") as Subtono | "",
    });
  }, [pielGuardada, cabelloGuardado, subtonoGuardado]);

  function responder(cambio: Partial<Respuestas>) {
    const nuevo = { ...r, ...cambio };
    setR(nuevo);
    try {
      localStorage.setItem(GUARDADO, JSON.stringify(nuevo));
    } catch {}
    if (nuevo.piel && nuevo.cabello && nuevo.subtono) {
      anotar("colorimetria_gratis", { subtono: nuevo.subtono });
      // Con cuenta, queda en su perfil (Lola la necesita para su paleta).
      if (usuario?.conSesion) {
        fetchConDispositivo("/api/perfil", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ tonoPiel: nuevo.piel, colorCabello: nuevo.cabello, subtono: nuevo.subtono }),
        })
          .then((res) => res.ok && window.dispatchEvent(new Event(PERFIL_CAMBIO)))
          .catch(() => {});
      }
    }
  }

  const contraste = r.piel && r.cabello ? inferirContraste(r.piel, r.cabello) : null;
  const estacion = contraste && r.subtono ? inferirEstacion(r.subtono, contraste) : null;
  const completa = !!(contraste && r.subtono);

  const boton = (activo: boolean) =>
    `flex items-center gap-2 rounded-full border px-3.5 py-2 text-sm transition ${
      activo ? "border-noche bg-noche text-white" : "border-rosa-200 bg-white text-noche/75 hover:border-rosa-400"
    }`;

  return (
    <section id="colorimetria" className="scroll-mt-24 rounded-2xl border border-rosa-100 bg-white p-6 shadow-sm sm:p-8">
      <p className="text-xs font-medium uppercase tracking-widest text-rosa-500">Gratis, sin cuenta</p>
      <h2 className="mt-1 font-display text-2xl text-noche">Consulta tu colorimetría</h2>
      <p className="mt-1 text-sm text-noche/60">Responde tres preguntas y te decimos qué colores te iluminan la cara.</p>

      <div className="mt-6 space-y-5">
        <fieldset>
          <legend className="text-sm font-medium text-noche/80">1. Tu tono de piel</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {PIELES.map((p) => (
              <button key={p.valor} type="button" aria-pressed={r.piel === p.valor} onClick={() => responder({ piel: p.valor })} className={boton(r.piel === p.valor)}>
                <span className="h-4 w-4 rounded-full border border-noche/10" style={{ backgroundColor: PIEL_HEX[p.valor] }} aria-hidden />
                {p.nombre}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="text-sm font-medium text-noche/80">2. Tu color de cabello natural</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {CABELLOS.map((c) => (
              <button key={c.valor} type="button" aria-pressed={r.cabello === c.valor} onClick={() => responder({ cabello: c.valor })} className={boton(r.cabello === c.valor)}>
                <span className="h-4 w-4 rounded-full border border-noche/10" style={{ backgroundColor: CABELLO_HEX[c.valor] }} aria-hidden />
                {c.nombre}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="text-sm font-medium text-noche/80">3. ¿Qué joyas te iluminan más la cara?</legend>
          <p className="mt-0.5 text-xs text-noche/45">Si no sabes: mira las venas de tu muñeca. Azules o moradas, plateadas; verdes, doradas.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {JOYAS.map((j) => (
              <button key={j.valor} type="button" aria-pressed={r.subtono === j.valor} onClick={() => responder({ subtono: j.valor })} className={boton(r.subtono === j.valor)}>
                <span className="h-4 w-4 rounded-full border border-noche/10" style={{ backgroundColor: j.hex }} aria-hidden />
                {j.nombre}
              </button>
            ))}
          </div>
        </fieldset>
      </div>

      {completa && contraste && (
        <div className="mt-7 space-y-5 border-t border-rosa-100 pt-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-noche/50">Tu resultado</p>
            <h3 className="mt-1 font-display text-2xl text-noche">
              {estacion ? `${ESTACIONES[estacion].label} · ` : ""}
              {CONTRASTES[contraste].label}
            </h3>
            <p className="mt-2 text-sm text-noche/70">{estacion ? ESTACIONES[estacion].descripcion : CONTRASTES[contraste].descripcion}</p>
          </div>

          {estacion ? (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-noche/50">Tu paleta</p>
              <div className="mt-3 flex flex-wrap gap-3">
                {ESTACIONES[estacion].paletaRecomendada.map((c) => (
                  <div key={c} className="flex w-16 flex-col items-center gap-1.5">
                    <span className="h-10 w-10 rounded-full border border-noche/10" style={{ backgroundColor: colorAHex(c) }} aria-hidden />
                    <span className="text-center text-[10px] leading-tight text-noche/60">{c}</span>
                  </div>
                ))}
              </div>
              <p className="mt-4 text-xs text-noche/50">
                Mejor lejos de tu cara: {ESTACIONES[estacion].coloresEvitar.join(", ")}. Te favorecen los metales en{" "}
                {SUBTONOS[ESTACIONES[estacion].subtono].metalesQueFavorecen.join(", ")}.
              </p>
            </div>
          ) : (
            <p className="text-sm text-noche/70">{SUBTONOS.neutro.descripcion}</p>
          )}

          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-noche/50">Cómo combinar</p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-noche/70">
              {CONTRASTES[contraste].comoVestir.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          </div>

          {/* La invitación al manual completo. */}
          <div className="rounded-2xl bg-gradient-to-br from-rosa-50 via-white to-rosa-100 p-5">
            {tieneMembresia(usuario) ? (
              <>
                <p className="font-display text-lg text-noche">Tu manual de estilo cruza este color con tu cuerpo y tu personalidad.</p>
                <Link href="/manual" className="mt-3 inline-block rounded-full bg-noche px-5 py-2.5 text-sm font-medium text-white transition hover:bg-rosa-500">
                  Ver mi manual →
                </Link>
              </>
            ) : (
              <>
                <p className="font-display text-lg text-noche">¿Quieres tu manual de estilo completo?</p>
                <p className="mt-1 text-sm text-noche/65">
                  Con la membresía cruzamos tu color con tu cuerpo, tu personalidad y tu clóset, y te decimos qué prendas y combinaciones te favorecen.
                </p>
                <Link
                  href="/membresia"
                  onClick={() => anotar("colorimetria_a_membresia")}
                  className="mt-3 inline-block rounded-full bg-noche px-5 py-2.5 text-sm font-medium text-white transition hover:bg-rosa-500"
                >
                  Ve a Membresía →
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
