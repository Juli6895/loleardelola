"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import AsesoraChat from "@/components/AsesoraChat";
import EncabezadoSeccion from "@/components/EncabezadoSeccion";
import { fetchConDispositivo } from "@/lib/device-id";
import { useAnotarUnaVez } from "@/lib/use-evento";
import type { PerfilSilueta } from "@/types";

// =====================================================================
// Lola en su propia pestaña (Fase 1 de la propuesta de experiencia,
// diciembre de 2026). Antes vivía al final de Mi perfil. Lo que Lola
// aprende en la conversación se guarda en su perfil igual que antes.
// =====================================================================
export default function LolaPage() {
  useAnotarUnaVez("lola_pagina_vista");
  const [perfil, setPerfil] = useState<PerfilSilueta | null>(null);

  useEffect(() => {
    fetchConDispositivo("/api/perfil")
      .then((r) => r.json())
      .then((j) => j.perfil && setPerfil(j.perfil))
      .catch(() => {});
  }, []);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <EncabezadoSeccion titulo="Habla con" destacado="Lola" frase="Pídele un look: te recomienda desde tu manual, con prendas de hoy." />
      <div id="lola" className="scroll-mt-24">
        <AsesoraChat onPerfil={setPerfil} perfil={perfil} />
      </div>
      <p className="text-center text-sm text-noche/55">
        Lo que aceptas queda en tu{" "}
        <Link href="/manual" className="font-medium text-rosa-600 underline-offset-2 hover:underline">
          manual de estilo
        </Link>
        .
      </p>
    </div>
  );
}
