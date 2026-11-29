import Hero from "@/components/Hero";
import Servicios from "@/components/Servicios";
import AnotarVista from "@/components/AnotarVista";

// La presentación de la app (antes era el inicio). Desde noviembre de
// 2026 la página principal es Promociones (app/page.tsx), a pedido de
// Juliana; esta queda aquí para quien quiera conocer todo lo que hace.
export default function PresentacionPage() {
  return (
    <div className="space-y-14">
      <AnotarVista nombre="inicio_visto" props={{ pagina: "presentacion" }} />
      <Hero />
      <Servicios />
    </div>
  );
}
