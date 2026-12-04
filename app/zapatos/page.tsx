"use client";

import Promociones from "@/components/Promociones";
import SubNavCuenta from "@/components/SubNavCuenta";
import EncabezadoSeccion from "@/components/EncabezadoSeccion";
import AnotarVista from "@/components/AnotarVista";

// Zapatos (diciembre de 2026, pedido de Juliana): las promociones y el
// "Ver todo" del calzado, aparte de la ropa. Es la misma página de
// Promociones con la sección "zapatos" (lib/calzado.ts): mismos filtros,
// mismas marcas favoritas y el mismo corazón para el aviso de rebaja.
export default function ZapatosPage() {
  return (
    <div className="mx-auto max-w-6xl">
      <SubNavCuenta />
      <AnotarVista nombre="zapatos_visto" />
      <div className="mb-8">
        <EncabezadoSeccion
          titulo="Tus zapatos favoritos,"
          destacado="de todas las tiendas en una sola página"
          frase="Tenis, sandalias, zapatos y botas. Dale corazón a los que te gustan y te avisamos cuando bajen de precio."
        />
      </div>
      <Promociones seccion="zapatos" />
    </div>
  );
}
