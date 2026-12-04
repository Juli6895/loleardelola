import { redirect } from "next/navigation";

// Zapatos tuvo su propia página unos días (diciembre de 2026). Juliana
// los quiso de vuelta en Promociones, con los zapatos en los filtros: quien
// llegue aquí por un enlace viejo pasa a Promociones con el panel abierto.
export default function ZapatosPage() {
  redirect("/promociones?filtros=1");
}
