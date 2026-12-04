import type { Metadata } from "next";
import Link from "next/link";
import AnotarVista from "@/components/AnotarVista";
import { ENLACE_SUGERIR } from "@/lib/sugerir-comercio";
import { INSTAGRAM } from "@/lib/secciones";
import { BUSQUEDAS_MES_SIN_MEMBRESIA, CUPOS_MEMBRESIA, ME_GUSTA_GRATIS, PRECIOS, PRECIOS_NORMALES, TOPES } from "@/lib/planes";

// Preguntas frecuentes, para todas las usuarias (en la página y en la
// app instalada, que es la misma página). Los precios y los límites
// salen de lib/planes.ts: si cambian allá, cambian acá solos.

export const metadata: Metadata = {
  title: "Preguntas frecuentes — LoleardLola",
  description: "Qué ofrece LoleardLola, si es gratis, cómo te inscribes, la membresía, la app y más.",
};

const pesos = (n: number) => "$" + n.toLocaleString("es-CO");
const CORREO = "hola@loleardlola.com";

type Pregunta = { p: string; r: React.ReactNode };

const GRUPOS: Array<{ titulo: string; preguntas: Pregunta[] }> = [
  {
    titulo: "Sobre LoleardLola",
    preguntas: [
      {
        p: "¿Qué ofrece LoleardLola?",
        r: (
          <>
            <p>Es tu asesora de moda en el celular. Te ayuda en cuatro cosas:</p>
            <ol className="mt-2 list-decimal space-y-1 pl-5">
              <li>
                <strong>Encontrar dónde comprar un outfit:</strong> subes una foto o un pin de Pinterest,
                detectamos cada prenda y te mostramos tiendas donde la venden, con foto y precio.
              </li>
              <li>
                <strong>Combinar lo que ya tienes:</strong> subes las prendas de tu clóset y te armamos
                outfits con ellas.
              </li>
              <li>
                <strong>Tu manual de estilo:</strong> tu morfología, tu paleta de colores, tu estilo, cómo
                combinar tus prendas favoritas y los básicos de tu armario (membresía).
              </li>
              <li>
                <strong>Promociones:</strong> las rebajas de más del 10% de todos los comercios en un solo
                lugar, y una notificación en tu app cuando baja de precio lo que te gustó (membresía).
              </li>
            </ol>
          </>
        ),
      },
      {
        p: "¿LoleardLola vende la ropa?",
        r: (
          <p>
            No. Te mostramos dónde está la prenda y, al dar clic, vas directo a la página o al Instagram de
            cada comercio. Allá ves tallas y disponibilidad, y la compra, el pago y el envío los haces con
            ellos. Nosotros no cobramos nada por las prendas.
          </p>
        ),
      },
      {
        p: "¿En qué tiendas buscan?",
        r: (
          <p>
            En tiendas que venden en Colombia: más de 40 marcas con tienda en línea de las que tenemos el
            catálogo, la mayoría hechas en Colombia (por ejemplo Studio F, ELA, Leonisa, Mattelsa, Tennis,
            Vélez, Stop Jeans, Especia o Bybla), tiendas en Instagram, y una búsqueda en Google Imágenes
            filtrada a comercios colombianos.
          </p>
        ),
      },
    ],
  },
  {
    titulo: "Precios y cuenta",
    preguntas: [
      {
        p: "¿Es gratis?",
        r: (
          <>
            <p>Puedes probarla gratis:</p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>
                <strong>Sin cuenta:</strong> {BUSQUEDAS_MES_SIN_MEMBRESIA} búsquedas de outfit al mes, las promociones sin límite de días y una prenda en tu clóset con una combinación. Las búsquedas cuentan por celular o computador.
              </li>
              <li>
                <strong>Con cuenta gratis:</strong> {BUSQUEDAS_MES_SIN_MEMBRESIA} búsquedas al mes, {TOPES.gratis.outfits} outfits guardados, {ME_GUSTA_GRATIS} me gusta con aviso de rebaja, las
                promociones sin límite de días y la misma prenda y combinación gratis (no se suman a las de antes de crear la cuenta).
              </li>
            </ul>
            <p className="mt-2">
              Para buscar más, guardar todos los outfits que quieras, usar tu clóset, tener tu manual de estilo y dar más me gusta está la{" "}
              <Link href="/membresia" className="font-medium text-rosa-600 underline">
                membresía
              </Link>
              .
            </p>
          </>
        ),
      },
      {
        p: "¿Cómo me inscribo?",
        r: (
          <ol className="list-decimal space-y-1 pl-5">
            <li>
              Toca <strong>Entrar</strong>, arriba a la derecha (en el celular, en el menú ☰).
            </li>
            <li>Escribe tu correo. Te llega un código de 6 números.</li>
            <li>Escribe el código: no necesitas contraseña.</li>
            <li>La primera vez te pedimos tu celular. No te mandamos ningún código al celular.</li>
          </ol>
        ),
      },
      {
        p: "No me llega el código",
        r: (
          <ol className="list-decimal space-y-1 pl-5">
            <li>
              Espera uno o dos minutos y revisa la carpeta de <strong>correo no deseado</strong> (spam). Llega de{" "}
              <strong>codigo@loleardlola.com</strong>.
            </li>
            <li>Si está ahí, márcalo como "No es correo no deseado" para que los siguientes lleguen bien.</li>
            <li>Revisa que escribiste bien tu correo. Puedes pedir un código nuevo cada minuto.</li>
            <li>Si sigue sin llegar, escríbenos a {CORREO}.</li>
          </ol>
        ),
      },
      {
        p: "¿Qué incluye la membresía y cuánto cuesta?",
        r: (
          <>
            <p>
              Con el precio de lanzamiento cuesta <strong>{pesos(PRECIOS.mensual)} al mes</strong> o{" "}
              <strong>{pesos(PRECIOS.anual)} al año</strong> (sale a {pesos(Math.round(PRECIOS.anual / 12))}{" "}
              al mes). El precio normal será de {pesos(PRECIOS_NORMALES.mensual)} al mes y{" "}
              {pesos(PRECIOS_NORMALES.anual)} al año. Incluye:
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>
                <strong>Mensual (31 días):</strong> {CUPOS_MEMBRESIA.mensual.busquedas} búsquedas, {CUPOS_MEMBRESIA.mensual.prendasCloset} prendas nuevas,{" "}
                {CUPOS_MEMBRESIA.mensual.combinaciones} combinaciones, outfits guardados y me gusta con aviso de rebaja sin límite.
              </li>
              <li>
                <strong>Anual:</strong> {CUPOS_MEMBRESIA.anual.busquedas?.toLocaleString("es-CO")} búsquedas, {CUPOS_MEMBRESIA.anual.prendasCloset} prendas nuevas y{" "}
                {CUPOS_MEMBRESIA.anual.combinaciones} combinaciones para usar a tu ritmo durante el año; outfits guardados y me gusta sin límite.
              </li>
              <li>
                Manual de estilo: {CUPOS_MEMBRESIA.mensual.manuales} con la mensual y {CUPOS_MEMBRESIA.anual.manuales} con la anual.
              </li>
              <li>Las promociones de todas las tiendas mientras tengas la membresía.</li>
            </ul>
            <p className="mt-2">Los cupos son por cada membresía que pagas.</p>
          </>
        ),
      },
      {
        p: "¿Cómo funcionan las promociones?",
        r: (
          <>
            <p>
              Están en la pestaña <strong>Promociones</strong>, la primera del menú. Cada día revisamos el
              catálogo de todas las tiendas y te mostramos las prendas con más del 10% de
              descuento que tienen alguna talla disponible. El precio es el de la talla más económica, y al
              dar clic la tienda te abre justo esa talla.
            </p>
            <p className="mt-2">
              Arriba puedes filtrar por <strong>tipo de prenda</strong> (vestidos, jeans, blusas…) y por{" "}
              <strong>Mi talla</strong>: si escoges tu talla, solo ves las promociones que la tienen disponible y
              rebajada, con el precio de esa talla. Tu talla queda guardada para la próxima vez y la cambias
              cuando quieras desde ese mismo filtro.
            </p>
            <p className="mt-2">
              Las ves todas, sin límite de días, con o sin cuenta y con la membresía.
            </p>
          </>
        ),
      },
      {
        p: "¿Puedo ver también las prendas que no están en promoción?",
        r: (
          <p>
            Sí. Arriba en Promociones escoge <strong>Ver todo</strong> (o <strong>Solo promociones</strong> para volver).
            Ahí ves todo lo que tienen las tiendas, con o sin descuento, de lo más nuevo a lo más viejo y solo en
            tallas disponibles. Si escogiste tus marcas favoritas, solo salen esas. Dale corazón a lo que te guste:
            si después baja de precio, te llega una notificación en tu app.
          </p>
        ),
      },
      {
        p: "¿Puedo ver promociones solo de las marcas que me gustan?",
        r: (
          <p>
            Sí. En el menú (☰ en el celular) toca <strong>Mis marcas favoritas</strong> y marca las que te gustan. Desde ahí,
            en Promociones solo te mostramos esas marcas, tanto en Solo promociones como en Ver todo. Cuando buscas
            un outfit siguen apareciendo todas las tiendas, para que no te pierdas dónde venden lo que buscas. Si
            no marcas ninguna, ves todas. Si tienes cuenta, quedan guardadas en ella.
          </p>
        ),
      },
      {
        p: "¿Hay un límite de búsquedas?",
        r: (
          <p>
            Con la{" "}
            <Link href="/membresia" className="font-medium text-rosa-600 underline">
              membresía
            </Link>{" "}
            no: buscas todas las veces que quieras. Sin membresía tienes {BUSQUEDAS_MES_SIN_MEMBRESIA} búsquedas gratis
            al mes por celular o computador, y se renuevan el 1 de cada mes.
          </p>
        ),
      },
      {
        p: "¿Cómo pago?",
        r: (
          <p>
            Desde{" "}
            <Link href="/membresia" className="font-medium text-rosa-600 underline">
              Membresía
            </Link>
            , con tarjeta o PSE. Primero entra con tu correo: así la membresía queda en tu cuenta y se activa
            sola apenas pagas. El pago lo procesa Bold, una plataforma de pagos colombiana: nosotros nunca
            vemos los datos de tu tarjeta.
          </p>
        ),
      },
      {
        p: "¿La membresía se renueva sola?",
        r: (
          <p>
            No. Pagas un mes o un año y ya: no hay cobros automáticos. Cuando se acerque la fecha de
            vencimiento, decides si la renuevas. Si pagas antes de que se venza, los días se suman a los que te
            quedan.
          </p>
        ),
      },
    ],
  },
  {
    titulo: "Cómo se usa",
    preguntas: [
      {
        p: "¿Cómo busco un outfit?",
        r: (
          <p>
            En{" "}
            <Link href="/buscar" className="font-medium text-rosa-600 underline">
              Buscar
            </Link>
            , pega el link de un pin de Pinterest o sube una foto. Te mostramos cada prenda que detectamos (en
            negrilla) y, debajo, prendas parecidas en tiendas y las tiendas donde vale la pena mirar.
          </p>
        ),
      },
      {
        p: "¿Cómo funciona Mi clóset?",
        r: (
          <p>
            Sube fotos de las prendas que ya tienes. Las clasificamos solas y, con "Buscar combinaciones", te
            armamos un outfit alrededor de esa prenda según lo que quieres proyectar, con prendas de tiendas
            que le suman. Gratis, una prenda y una combinación por celular o computador. Con la membresía: {CUPOS_MEMBRESIA.mensual.prendasCloset} prendas y {CUPOS_MEMBRESIA.mensual.combinaciones} combinaciones con la
            mensual, o {CUPOS_MEMBRESIA.anual.prendasCloset} y {CUPOS_MEMBRESIA.anual.combinaciones} con la anual.
          </p>
        ),
      },
      {
        p: "¿Qué es el manual de estilo?",
        r: (
          <p>
            Un documento hecho para ti con tu morfología, tu colorimetría, tu estilo, outfits para momentos
            específicos, cómo combinar tus prendas favoritas y tu fondo de armario. Para armarlo necesitamos
            que llenes{" "}
            <Link href="/mi-perfil" className="font-medium text-rosa-600 underline">
              Mi perfil
            </Link>
            . Lo puedes descargar para verlo sin internet o compartirlo.
          </p>
        ),
      },
      {
        p: "¿Para qué es el corazón de las prendas?",
        r: (
          <p>
            Tócalo en una prenda de tienda que te guste y, si baja de precio 10% o más, te llega una
            notificación en tu app (no es un mensaje de texto ni de WhatsApp). Con tu cuenta gratis tienes {ME_GUSTA_GRATIS} me gusta; con la membresía, todos los que quieras. La primera vez el celular te pregunta si
            LoleardLola puede enviarte notificaciones: dale Permitir. Si no le das permiso, el aviso te llega al
            correo de tu cuenta. Las prendas que sigues están en Mis
            outfits.
          </p>
        ),
      },
    ],
  },
  {
    titulo: "La app",
    preguntas: [
      {
        p: "¿Cómo instalo la app en iPhone?",
        r: (
          <ol className="list-decimal space-y-1 pl-5">
            <li>
              Abre <strong>Safari</strong> y entra a www.loleardlola.com.
            </li>
            <li>
              Toca <strong>Compartir</strong> (el cuadrito con una flecha hacia arriba, abajo en el centro).
            </li>
            <li>
              Toca <strong>Agregar a pantalla de inicio</strong> y luego <strong>Agregar</strong>.
            </li>
            <li>Ábrela desde el ícono rosado con la L y entra con tu correo.</li>
          </ol>
        ),
      },
      {
        p: "¿Cómo instalo la app en Android?",
        r: (
          <ol className="list-decimal space-y-1 pl-5">
            <li>
              Abre <strong>Chrome</strong> y entra a www.loleardlola.com.
            </li>
            <li>
              Toca <strong>Instalar</strong> en el aviso que aparece abajo. Si no sale, toca los tres puntos
              (⋮) arriba a la derecha y luego <strong>Instalar app</strong>.
            </li>
            <li>Ábrela desde el ícono y entra con tu correo.</li>
          </ol>
        ),
      },
      {
        p: "No me sale la opción de instalar",
        r: (
          <p>
            Casi siempre es porque abriste el enlace desde Instagram o WhatsApp, que usan su propio navegador.
            Ábrelo en Safari (iPhone) o Chrome (Android): en Instagram, toca los tres puntos arriba a la
            derecha y luego "Abrir en el navegador".
          </p>
        ),
      },
      {
        p: "Instalé la app y no veo mis cosas",
        r: (
          <p>
            La app no siempre comparte la sesión con el navegador. Entra con tu correo una vez dentro de la
            app y aparecen tu clóset, tu perfil y tu membresía.
          </p>
        ),
      },
      {
        p: "¿Cambió la dirección de LoleardLola?",
        r: (
          <p>
            Sí: ahora es <strong>www.loleardlola.com</strong>. La dirección anterior (loleardelola.vercel.app) te
            trae aquí sola. Si instalaste la app antes del cambio, bórrala e instálala de nuevo desde
            www.loleardlola.com, y entra con tu correo: todo lo tuyo sigue en tu cuenta.
          </p>
        ),
      },
    ],
  },
  {
    titulo: "Privacidad y ayuda",
    preguntas: [
      {
        p: "¿Qué hacen con mis fotos y mis datos?",
        r: (
          <p>
            Usamos tus fotos solo para detectar las prendas y guardar tu clóset, y tus medidas solo para tu
            asesoría. No vendemos tus datos. Todo el detalle está en la{" "}
            <Link href="/privacy" className="font-medium text-rosa-600 underline">
              política de privacidad
            </Link>
            .
          </p>
        ),
      },
      {
        p: "¿Puedo tener varias cuentas?",
        r: (
          <p>
            Puedes, pero la prueba gratis (la búsqueda y el outfit guardado) es una por
            celular o computador: una cuenta nueva en el mismo aparato no la vuelve a tener. Tampoco aceptamos
            correos temporales. Está explicado en los{" "}
            <Link href="/terminos" className="font-medium text-rosa-600 underline">
              términos y condiciones
            </Link>
            .
          </p>
        ),
      },
      {
        p: "¿Dónde están los términos y condiciones?",
        r: (
          <p>
            En{" "}
            <Link href="/terminos" className="font-medium text-rosa-600 underline">
              Términos y condiciones
            </Link>{" "}
            (también al pie de cada página). Ahí están las reglas de la cuenta, los planes y sus límites, la
            membresía y los pagos, las promociones, el corazón y Mis marcas favoritas.
          </p>
        ),
      },
      {
        p: "¿Pueden agregar una tienda que me gusta?",
        r: (
          <p>
            ¡Sí, queremos tener cada vez más comercios!{" "}
            <a href={ENLACE_SUGERIR} className="font-medium text-rosa-600 underline">
              Escríbenos a {CORREO}
            </a>{" "}
            con el nombre del comercio y su página web (y su Instagram, si lo sabes). Lo revisamos y, si tiene
            catálogo en línea, lo agregamos: sus prendas salen en las búsquedas y sus descuentos en Promociones.
          </p>
        ),
      },
      {
        p: "¿Cómo me comunico con LoleardLola?",
        r: (
          <p>
            Escríbenos a{" "}
            <a href={`mailto:${CORREO}`} className="font-medium text-rosa-600 underline">
              {CORREO}
            </a>{" "}
            o por Instagram a{" "}
            <a href={INSTAGRAM} target="_blank" rel="noopener noreferrer" className="font-medium text-rosa-600 underline">
              @loleardlola_
            </a>
            . Te respondemos lo antes posible.
          </p>
        ),
      },
    ],
  },
];

export default function PreguntasPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-8 py-4">
      <AnotarVista nombre="preguntas_visto" />
      <header className="text-center">
        <p className="text-xs font-semibold uppercase tracking-widest text-rosa-500">Ayuda</p>
        <h1 className="mt-2 font-display text-4xl text-noche sm:text-5xl">Preguntas frecuentes</h1>
        <p className="mt-3 text-noche/60">Todo lo que te preguntas sobre LoleardLola. Toca una pregunta para ver la respuesta.</p>
      </header>

      {GRUPOS.map((g) => (
        <section key={g.titulo}>
          <h2 className="mb-3 font-display text-2xl text-noche">{g.titulo}</h2>
          <div className="divide-y divide-rosa-100 overflow-hidden rounded-2xl border border-rosa-100 bg-white shadow-sm">
            {g.preguntas.map((q) => (
              <details key={q.p} className="group px-5 py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium text-noche marker:hidden">
                  {q.p}
                  <span
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-rosa-50 text-rosa-600 transition group-open:rotate-45"
                    aria-hidden
                  >
                    +
                  </span>
                </summary>
                <div className="mt-3 text-sm leading-relaxed text-noche/70">{q.r}</div>
              </details>
            ))}
          </div>
        </section>
      ))}

      <div className="rounded-2xl bg-rosa-50/70 p-6 text-center">
        <p className="font-display text-xl text-noche">¿No encontraste tu respuesta?</p>
        <p className="mt-1 text-sm text-noche/60">
          Escríbenos a{" "}
          <a href={`mailto:${CORREO}`} className="font-medium text-rosa-600 underline">
            {CORREO}
          </a>{" "}
          o síguenos en Instagram{" "}
          <a href={INSTAGRAM} target="_blank" rel="noopener noreferrer" className="font-medium text-rosa-600 underline">
            @loleardlola_
          </a>
        </p>
        <p className="mt-3 text-sm text-noche/60">
          ¿Qué comercio te gustaría tener aquí?{" "}
          <a href={ENLACE_SUGERIR} className="font-medium text-rosa-600 underline">
            Escríbenos y envíanos su página web
          </a>
        </p>
      </div>
    </div>
  );
}
