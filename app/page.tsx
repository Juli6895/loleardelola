import AnotarVista from "@/components/AnotarVista";
import PromocionesPage from "./promociones/page";

// La página principal es Promociones (noviembre de 2026, pedido de
// Juliana): lo primero que se ve al entrar son las rebajas de todas las
// tiendas. La presentación de la app quedó en /inicio.
//
// inicio_visto se sigue anotando: es el primer paso del embudo y la
// sección "Inicio" del tablero.
export default function HomePage() {
  return (
    <>
      <AnotarVista nombre="inicio_visto" />
      <PromocionesPage />
    </>
  );
}
