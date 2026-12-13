import { NextResponse, type NextRequest } from "next/server";

// =====================================================================
// La dirección vieja lleva a la nueva
// =====================================================================
// Desde el 30 de octubre de 2026 la página vive en www.loleardlola.com.
// Quien entre por loleardelola.vercel.app (enlaces viejos, la app
// instalada antes) llega a la misma página en el dominio nuevo.
//
// Lo que NO se redirige, para no romper nada:
// - /api: los crons de Vercel y los pagos llaman directo a la API.
// - /sw.js, el manifiesto y los íconos: la app ya instalada los pide a
//   su dirección, y un service worker no puede venir de una redirección.
// =====================================================================

const VIEJO = "loleardelola.vercel.app";
const NUEVO = "https://www.loleardlola.com";

// =====================================================================
// Freno general de peticiones a la API
// =====================================================================
// Cuenta las peticiones por dirección IP en una ventana de un minuto. Al
// pasarse del tope responde 429. Vive en la memoria de cada instancia de
// Vercel, así que es un freno contra abusos (alguien disparando la API
// sin parar), no un conteo exacto: lo exacto, como los topes por plan,
// se hace en el servidor con la base de datos (lib/limites.ts).
//
// No se frena: el aviso de pagos de Bold ni las tareas automáticas (que
// llegan con su secreto), para no perder un pago ni una tarea.
// =====================================================================

const VENTANA_MS = 60_000;
const TOPE_GENERAL = 120; // peticiones por minuto y por IP
const TOPE_PESADAS = 20; // rutas que gastan IA
const TOPE_CODIGOS = 15; // rutas que envían o revisan códigos de ingreso

const PESADAS = /^\/api\/(vision|asesora(\/|$)|closet\/combinaciones|manual|estilo-propio|perfil\/personalidad)/;
const CODIGOS = /^\/api\/auth\/(codigo|celular|verificar)/;
const SIN_FRENO = /^\/api\/(bold\/webhook|despertar|revisar-precios|membresia\/revisar-pendientes|promos\/actualizar)/;

type Cuenta = { n: number; hasta: number };
const cuentas = new Map<string, Cuenta>();

function ipDe(req: NextRequest): string {
  const reenviada = req.headers.get("x-forwarded-for");
  if (reenviada) return reenviada.split(",")[0].trim();
  return req.headers.get("x-real-ip") || "desconocida";
}

function pasoElTope(clave: string, tope: number): boolean {
  const ahora = Date.now();
  if (cuentas.size > 5000) {
    cuentas.forEach((c, k) => {
      if (c.hasta < ahora) cuentas.delete(k);
    });
  }
  const c = cuentas.get(clave);
  if (!c || c.hasta < ahora) {
    cuentas.set(clave, { n: 1, hasta: ahora + VENTANA_MS });
    return false;
  }
  c.n += 1;
  return c.n > tope;
}

function frenarApi(req: NextRequest): NextResponse {
  const { pathname } = req.nextUrl;
  if (SIN_FRENO.test(pathname) || req.method === "OPTIONS") return NextResponse.next();
  const ip = ipDe(req);
  const grupo = CODIGOS.test(pathname) ? "codigos" : PESADAS.test(pathname) ? "pesadas" : "general";
  const tope = grupo === "codigos" ? TOPE_CODIGOS : grupo === "pesadas" ? TOPE_PESADAS : TOPE_GENERAL;
  if (pasoElTope(`${grupo}|${ip}`, tope)) {
    return NextResponse.json(
      { error: "Vas muy rápido. Espera un minuto e inténtalo de nuevo." },
      { status: 429, headers: { "Retry-After": "60" } }
    );
  }
  return NextResponse.next();
}

export function middleware(req: NextRequest) {
  if (req.nextUrl.pathname.startsWith("/api/")) return frenarApi(req);
  if (req.headers.get("host") !== VIEJO) return NextResponse.next();
  const { pathname, search } = req.nextUrl;
  return NextResponse.redirect(`${NUEVO}${pathname}${search}`, 308);
}

export const config = {
  // La API (para el freno) y todo menos los archivos de Next, el service
  // worker, el manifiesto, los íconos y la página sin internet.
  matcher: ["/api/:path*", "/((?!api/|_next/|sw\\.js|manifest\\.webmanifest|iconos/|sin-internet\\.html|favicon).*)"],
};
