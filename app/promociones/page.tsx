"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Promociones from "@/components/Promociones";
import EncabezadoSeccion from "@/components/EncabezadoSeccion";
import AnotarVista from "@/components/AnotarVista";
import BannerLooks from "@/components/BannerLooks";

// Promociones en su propia pestaña, la primera del menú (antes iban
// debajo de la búsqueda). Desde Buscar se llega con ?tipos=vestido|blusa
// para ver arriba las de lo que se buscó.
//
// useSearchParams() obliga a renderizar en el navegador, y Next pide
// envolverlo en Suspense.
export default function PromocionesPage() {
  return (
    <div className="mx-auto max-w-6xl">
      <AnotarVista nombre="promociones_visto" />
      {/* El mensaje de bienvenida: también es la página principal (app/page.tsx).
          No menciona la membresía (pedido de Juliana): con cuenta gratis
          también se avisa, hasta en 3 prendas. Al pasar de ahí sale el
          mensaje de la membresía (ver components/BotonAvisame). */}
      <div className="mb-8">
        <EncabezadoSeccion
          titulo="Aquí puedes lolear, chismosear y vitrinear"
          destacado="todas tus marcas en una sola página"
          frase="Dale corazón a tu prenda favorita y te avisamos cuando baje de precio."
        />
      </div>
      {/* Los looks de la temporada (lib/tableros.ts), en tarjetas verticales. */}
      <BannerLooks />
      <Suspense fallback={null}>
        <ConTipos />
      </Suspense>
    </div>
  );
}

function ConTipos() {
  const tipos = (useSearchParams().get("tipos") ?? "")
    .split("|")
    .map((t) => t.trim())
    .filter(Boolean);
  return <Promociones tipos={tipos} />;
}
