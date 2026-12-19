import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { exigirAdmin } from "@/lib/admin";
import { CORREOS_PRUEBA, DISPOSITIVOS_PRUEBA } from "@/lib/admin-correos";
import { COMISION_BOLD, COSTOS_FIJOS, COSTO_REFERENCIA_COP, MODELO_ACTUAL, NOMBRE_SERVICIO, TRM, type ServicioIA } from "@/lib/costos";
import { cloudinary } from "@/lib/cloudinary";
import { calcularRentabilidad, type Segmento } from "@/lib/rentabilidad";
import { ETIQUETAS } from "@/lib/etiquetas";
import { tiendasConCatalogo } from "@/lib/catalogo-tiendas";
import { getTiendasInstagram } from "@/lib/tiendas-instagram";
import { getAllowedMerchants } from "@/lib/merchant-allowlist";
import { getExcludedMerchants } from "@/lib/merchant-exclusions";
import { cargarComerciosAdmin } from "@/lib/comercios-admin";

// GET /api/admin/tablero → todo lo que pinta la página /admin.
//
// Se calcula acá, a partir de los eventos (lib/eventos.ts), y no con
// vistas en la base: así agregar una métrica no exige correr una
// migración, y es fácil dejar por fuera las cuentas de prueba.
//
// Las cuentas de prueba (CORREOS_PRUEBA) no cuentan en ninguna cifra,
// y tampoco lo que pase en los navegadores donde se entró con ellas.
export const dynamic = "force-dynamic";

type Evento = {
  nombre: string;
  props: Record<string, any> | null;
  user_id: string | null;
  device_id: string | null;
  // La visita (sesión del navegador). null en lo que anota el servidor solo.
  sesion_id?: string | null;
  created_at: string;
};

// Las secciones de la app, con el evento que anota cada visita y el
// nombre con que se anota el tiempo (ver useAnotarUnaVez).
const SECCIONES = [
  { clave: "inicio", nombre: "Inicio", evento: "inicio_visto" },
  { clave: "promociones", nombre: "Promociones", evento: "promociones_visto" },
  { clave: "zapatos", nombre: "Zapatos", evento: "zapatos_visto" },
  { clave: "buscar", nombre: "Buscar", evento: "buscar_visto" },
  { clave: "closet", nombre: "Mi clóset", evento: "closet_visto" },
  { clave: "perfil", nombre: "Mi perfil", evento: "perfil_visto" },
  { clave: "outfits", nombre: "Mis outfits", evento: "outfits_visto" },
  { clave: "manual", nombre: "Mi manual", evento: "manual_visto" },
  { clave: "membresia", nombre: "Membresía", evento: "membresia_vista" },
  { clave: "preguntas", nombre: "Preguntas frecuentes", evento: "preguntas_visto" },
  { clave: "tendencias", nombre: "Tendencias", evento: "tendencias_visto" },
];

const EMBUDO = [
  { paso: "Entraron a la página", evento: null },
  { paso: "Buscaron un outfit", evento: "busqueda_ok" },
  { paso: "Crearon su cuenta", evento: "registro_ok" },
  // El gancho: se acabó la prueba gratis de promociones y vio el aviso.
  { paso: "Se les acabó la prueba de promos", evento: "promo_bloqueada" },
  { paso: "Vieron la membresía", evento: "membresia_vista" },
  { paso: "Abrieron el pago", evento: "pago_abierto" },
  { paso: "Pagaron", evento: "pago_aprobado" },
];

// En qué parte de la app pasó cada error.
const LUGAR_ERROR: Record<string, string> = {
  busqueda_error: "Buscar por foto",
  combinacion_error: "Mi clóset · combinaciones",
  manual_error: "Mi manual",
  pago_error: "Membresía · abrir el pago",
  ingreso_error: "Entrar con el correo",
  aviso_error: "Avisos de rebaja",
  foto_catalogo_error: "Mi clóset · foto",
  outfit_foto_error: "Mi clóset · foto del outfit",
  figura_error: "Mi perfil · ilustración",
  prenda_error: "Mi clóset · subir prenda",
  promos_tienda_error: "Revisión de promociones",
  perfil_error: "Mi perfil · guardar",
  personalidad_error: "Mi perfil · estilo",
  outfit_error: "Mis outfits · guardar",
  tope_alcanzado: "Se topó con un límite",
};

function lugarDe(e: Evento): string {
  if (e.nombre === "pagina_error") return `Página ${e.props?.ruta ?? ""}`.trim();
  const base = LUGAR_ERROR[e.nombre] ?? e.nombre;
  if (e.nombre === "aviso_error" && e.props?.paso) return `${base} · ${e.props.paso}`;
  if (e.nombre === "tope_alcanzado" && e.props?.recurso) return `${base} · ${e.props.recurso}`;
  return base;
}

/** Anotados como error antes de separarlos, pero no son fallas de la app. */
function esRuido(e: Evento): boolean {
  if (e.nombre === "aviso_error" && e.props?.paso === "notificaciones") return true;
  if (e.nombre === "pagina_error" && /Object Not Found Matching Id|^Script error\.?$/i.test(String(e.props?.motivo ?? ""))) return true;
  return false;
}

function esError(nombre: string): boolean {
  return nombre.endsWith("_error") || nombre === "tope_alcanzado";
}

export async function GET(req: Request) {
  await cargarComerciosAdmin();
  const permiso = await exigirAdmin(req);
  if (!permiso.ok) {
    return NextResponse.json({ error: permiso.error }, { status: permiso.status });
  }
  const sb = supabaseAdmin();

  // ---------------------------------------------- las cuentas de prueba
  const { data: deprueba } = await sb
    .from("users")
    .select("id, device_id")
    .in("email", CORREOS_PRUEBA);
  const idsPrueba = new Set((deprueba ?? []).map((u) => u.id));
  const dispositivosPrueba = new Set([
    ...DISPOSITIVOS_PRUEBA,
    ...(deprueba ?? []).map((u) => u.device_id).filter(Boolean),
  ]);

  // ----------------------------------------------------- los eventos
  const todos: Evento[] = [];
  for (let desde = 0; desde < 50000; desde += 1000) {
    const { data, error } = await sb
      .from("eventos")
      .select("nombre, props, user_id, device_id, sesion_id, created_at")
      .order("created_at", { ascending: true })
      .range(desde, desde + 999);
    if (error) {
      console.error("[admin/tablero] eventos:", error.message);
      break;
    }
    todos.push(...((data ?? []) as Evento[]));
    if (!data || data.length < 1000) break;
  }
  // ---------------------------------------------- quién es cada persona
  // Una persona por celular o computador, o por cuenta. Se juntan en una
  // sola persona los eventos que comparten cualquiera de estas cosas:
  // - la cuenta con correo (la misma persona en el celular y en el pc),
  // - el navegador (device_id),
  // - la huella del aparato (props.huella, ver huellaDe en lib/eventos):
  //   el mismo celular con un device_id nuevo (enlace abierto desde
  //   Instagram, ventana privada, datos borrados) sigue siendo el mismo.
  // Así, la visita sin sesión y la de después con sesión, o cinco
  // "navegadores" del mismo celular en el mismo minuto, son una persona.
  const { data: conCorreo } = await sb
    .from("users")
    .select("id, email, created_at, premium_until")
    .not("email", "is", null);
  const idsConCorreo = new Set((conCorreo ?? []).map((u) => u.id));
  const huellaDe = (e: Evento) => (typeof e.props?.huella === "string" ? (e.props.huella as string) : null);

  // Grupos que se van uniendo (union-find).
  const padre = new Map<string, string>();
  const raiz = (k: string): string => {
    let r = k;
    while (padre.has(r) && padre.get(r) !== r) r = padre.get(r)!;
    padre.set(k, r);
    return r;
  };
  const unir = (a: string, b: string) => {
    const ra = raiz(a);
    const rb = raiz(b);
    if (ra === rb) return;
    // La cuenta queda de cabeza del grupo.
    if (rb.startsWith("c:")) padre.set(ra, rb);
    else padre.set(rb, ra);
  };
  const clavesDe = (e: Evento) => {
    const k: string[] = [];
    if (e.user_id) k.push(idsConCorreo.has(e.user_id) ? `c:${e.user_id}` : `u:${e.user_id}`);
    if (e.device_id) k.push(`d:${e.device_id}`);
    const h = huellaDe(e);
    if (h) k.push(`h:${h}`);
    return k;
  };
  for (const e of todos) {
    const k = clavesDe(e);
    for (let i = 1; i < k.length; i++) unir(k[0], k[i]);
  }
  const persona = (e: Evento) => {
    const k = clavesDe(e);
    return k.length > 0 ? raiz(k[0]) : "?";
  };

  // Lo tuyo no cuenta: todo lo que esté unido a una cuenta de prueba
  // (contacto@lakaja.co entra aquí) o a un navegador de prueba, aunque
  // haya sido sin sesión, en otro navegador del mismo celular.
  const gruposPrueba = new Set([
    ...Array.from(idsPrueba, (id) => raiz(`c:${id}`)),
    ...Array.from(dispositivosPrueba, (d) => raiz(`d:${d}`)),
  ]);
  const eventos = todos.filter((e) => !(e.user_id && idsPrueba.has(e.user_id)) && !gruposPrueba.has(persona(e)));
  // Lo que anota el servidor sin saber de quién es (el costo de cada
  // llamada a la IA) no es una visita: no cuenta como persona.
  const visitas = eventos.filter((e) => e.nombre !== "consumo_ia" && (e.user_id || e.device_id));
  const personasCon = (nombre: string | null) =>
    new Set(visitas.filter((e) => nombre === null || e.nombre === nombre).map(persona)).size;

  // -------------------------------------------------------- resumen
  const ahora = new Date();
  const { data: conMembresia } = await sb
    .from("users")
    .select("id, email, name, premium_until")
    .not("premium_until", "is", null);
  const activas = (conMembresia ?? []).filter(
    (u) => !idsPrueba.has(u.id) && new Date(u.premium_until).getTime() > ahora.getTime()
  );

  const { data: pagos } = await sb
    .from("pagos")
    .select("user_id, plan, monto_cop, acreditado_at")
    .eq("estado", "acreditado")
    .order("acreditado_at", { ascending: false });
  const pagosReales = (pagos ?? []).filter((p) => !idsPrueba.has(p.user_id));
  // El plan de cada membresía activa: el de su último pago.
  const planDe = new Map<string, string>();
  // Solo cuentan los pagos de membresía, no los paquetes de búsquedas.
  for (const p of pagosReales) {
    if ((p.plan === "mensual" || p.plan === "anual") && !planDe.has(p.user_id)) planDe.set(p.user_id, p.plan);
  }
  const mensuales = activas.filter((u) => planDe.get(u.id) === "mensual").length;
  const anuales = activas.filter((u) => planDe.get(u.id) === "anual").length;

  const { count: cuentasCreadas } = await sb
    .from("users")
    .select("id", { count: "exact", head: true })
    .not("email", "is", null)
    .not("email", "in", `(${CORREOS_PRUEBA.map((c) => `"${c}"`).join(",")})`);

  // --------------------------------------------------------- embudo
  const embudo = EMBUDO.map((p) => ({ paso: p.paso, personas: personasCon(p.evento) }));

  // ------------------------------------------------------- etiquetas
  // Cada etiqueta de la experiencia (lib/etiquetas.ts): cuántas veces
  // salió y cuántas personas distintas.
  const etiquetas = ETIQUETAS.map((et) => ({
    etapa: et.etapa,
    etiquetas: et.etiquetas.map((t) => {
      const deLaEtiqueta = visitas.filter((e) => e.nombre === t.evento);
      return {
        evento: t.evento,
        cuando: t.cuando,
        veces: deLaEtiqueta.length,
        personas: new Set(deLaEtiqueta.map(persona)).size,
      };
    }),
  }));

  // ------------------------------------------------------ secciones
  const secciones = SECCIONES.map((s) => {
    const deLaSeccion = eventos.filter((e) => e.nombre === s.evento);
    const tiempos = eventos
      .filter((e) => e.nombre === "tiempo_pagina" && e.props?.seccion === s.clave)
      .map((e) => Number(e.props?.segundos) || 0)
      .filter((n) => n > 0);
    const promedio = tiempos.length ? tiempos.reduce((a, b) => a + b, 0) / tiempos.length : 0;
    return {
      seccion: s.nombre,
      visitas: deLaSeccion.length,
      personas: new Set(deLaSeccion.map(persona)).size,
      minutosPromedio: Math.round((promedio / 60) * 10) / 10,
    };
  });

  // -------------------------------------------------------- errores
  // Cada error con el servicio donde pasó y el correo de quien lo vio
  // (user_id → users.email). Sin cuenta: "Sin cuenta" (solo el navegador).
  // El correo es solo para esta página de administración: en los eventos
  // sigue guardándose únicamente el user_id (ver lib/eventos.ts).
  const correoDe = new Map((conCorreo ?? []).map((u) => [u.id as string, u.email as string]));
  const quien = (e: Evento) => (e.user_id ? correoDe.get(e.user_id) ?? "Sin cuenta" : "Sin cuenta");
  // El servicio donde pasó: la sección de la app (no la ruta técnica) o
  // el servicio que falló.
  const SERVICIO_POR_RUTA: Record<string, string> = {
    "/": "Inicio (Promociones)",
    "/inicio": "Presentación",
    "/promociones": "Promociones",
    "/buscar": "Buscar",
    "/mi-closet": "Mi clóset",
    "/mi-perfil": "Mi perfil",
    "/mis-outfits": "Mis outfits",
    "/manual": "Mi manual",
    "/membresia": "Membresía",
    "/preguntas": "Preguntas",
    "/entrar": "Entrar con el correo",
  };
  const SERVICIO_POR_LIMITE: Record<string, string> = {
    busquedas: "Buscar por foto",
    outfits: "Mis outfits",
    prendasCloset: "Mi clóset",
    combinaciones: "Mi clóset · combinaciones",
    manuales: "Mi manual",
  };
  const servicioDe = (e: Evento, lugar: string) => {
    if (e.nombre === "pagina_error") return SERVICIO_POR_RUTA[String(e.props?.ruta ?? "")] ?? lugar;
    if (e.nombre === "tope_alcanzado") return SERVICIO_POR_LIMITE[String(e.props?.recurso ?? "")] ?? lugar;
    return lugar.split(" · ")[0];
  };
  // A dónde volver para seguir: la página donde pasó, o la del servicio.
  const RUTA_POR_SERVICIO = new Map(Object.entries(SERVICIO_POR_RUTA).map(([r, s]) => [s, r]));
  const rutaDe = (e: Evento, servicio: string) => {
    const r = String(e.props?.ruta ?? "");
    if (r.startsWith("/") && !r.startsWith("//")) return r;
    return RUTA_POR_SERVICIO.get(servicio) ?? "/";
  };
  // Los avisos de "ya está solucionado" que ya se mandaron
  // (app/api/admin/errores): por error y persona, el último.
  const avisoDe = new Map<string, string>();
  for (const e of todos) {
    if (e.nombre !== "error_solucionado") continue;
    const k = `${String(e.props?.clave ?? "")}|${persona(e)}`;
    if (!avisoDe.has(k) || e.created_at > avisoDe.get(k)!) avisoDe.set(k, e.created_at);
  }
  const porError = new Map<
    string,
    {
      clave: string;
      servicio: string;
      lugar: string;
      ruta: string;
      error: string;
      veces: number;
      personas: Set<string>;
      correos: Set<string>;
      ultimaVez: string;
      // Por persona: con qué avisarle y cuándo le falló por última vez.
      afectados: Map<string, { userId: string | null; deviceId: string | null; ultimaVez: string }>;
    }
  >();
  const porCorreo = new Map<
    string,
    { correo: string; servicio: string; lugar: string; error: string; veces: number; ultimaVez: string }
  >();
  for (const e of eventos.filter((x) => esError(x.nombre) && !esRuido(x))) {
    const lugar = lugarDe(e);
    const error =
      e.nombre === "tope_alcanzado"
        ? `Llegó al límite de su plan (${e.props?.plan ?? "sin plan"})`
        : String(e.props?.motivo ?? e.props?.estado ?? e.props?.recurso ?? "Sin detalle").slice(0, 160);
    const clave = `${lugar}|${error}`;
    const correo = quien(e);
    const fila = porError.get(clave) ?? {
      clave,
      servicio: servicioDe(e, lugar),
      lugar,
      ruta: rutaDe(e, servicioDe(e, lugar)),
      error,
      afectados: new Map(),
      veces: 0,
      personas: new Set<string>(),
      correos: new Set<string>(),
      ultimaVez: e.created_at,
    };
    fila.veces++;
    fila.personas.add(persona(e));
    const af = fila.afectados.get(persona(e)) ?? { userId: null, deviceId: null, ultimaVez: e.created_at };
    af.userId = af.userId ?? e.user_id;
    af.deviceId = af.deviceId ?? e.device_id;
    if (e.created_at > af.ultimaVez) af.ultimaVez = e.created_at;
    fila.afectados.set(persona(e), af);
    fila.correos.add(correo);
    if (e.created_at > fila.ultimaVez) fila.ultimaVez = e.created_at;
    porError.set(clave, fila);

    const claveCorreo = `${correo}|${clave}`;
    const deCorreo = porCorreo.get(claveCorreo) ?? {
      correo,
      servicio: servicioDe(e, lugar),
      lugar,
      error,
      veces: 0,
      ultimaVez: e.created_at,
    };
    deCorreo.veces++;
    if (e.created_at > deCorreo.ultimaVez) deCorreo.ultimaVez = e.created_at;
    porCorreo.set(claveCorreo, deCorreo);
  }
  const errores = Array.from(porError.values())
    .map(({ afectados, ...f }) => {
      // Falta avisarle a quien no ha recibido el aviso, o a quien le
      // volvió a fallar después de recibirlo.
      const porAvisar = Array.from(afectados.entries())
        .filter(([p, a]) => (a.userId || a.deviceId) && (avisoDe.get(`${f.clave}|${p}`) ?? "") <= a.ultimaVez)
        .map(([, a]) => ({ userId: a.userId, deviceId: a.deviceId }));
      return {
        ...f,
        personas: f.personas.size,
        correos: Array.from(f.correos).sort(),
        porAvisar,
        avisadas: afectados.size - porAvisar.length,
      };
    })
    .sort((a, b) => b.veces - a.veces)
    .slice(0, 30);
  const erroresPorCorreo = Array.from(porCorreo.values())
    .sort((a, b) => b.ultimaVez.localeCompare(a.ultimaVez))
    .slice(0, 100);

  // ---------------------------------------------- clics a comercios
  const clics = eventos.filter((e) => e.nombre === "comercio_clic");
  const agrupar = (clave: (e: Evento) => string | null) => {
    const m = new Map<string, { clics: number; personas: Set<string>; tienda: string }>();
    for (const e of clics) {
      const k = clave(e);
      if (!k) continue;
      const f = m.get(k) ?? { clics: 0, personas: new Set<string>(), tienda: String(e.props?.tienda ?? "") };
      f.clics++;
      f.personas.add(persona(e));
      m.set(k, f);
    }
    return Array.from(m.entries())
      .map(([nombre, f]) => ({ nombre, tienda: f.tienda, clics: f.clics, personas: f.personas.size }))
      .sort((a, b) => b.clics - a.clics)
      .slice(0, 20);
  };
  const comercios = agrupar((e) => (e.props?.tienda ? String(e.props.tienda) : null));

  // ---------------------------------------------- comercios vinculados
  // Las tres listas con que trabaja la app (ver config/ y
  // lib/catalogo-tiendas.ts), unidas por dominio: un mismo comercio
  // puede estar en varias.
  const limpio = (d: string) => d.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "");
  const vinculados = new Map<
    string,
    { dominio: string; nombre: string; instagram: string | null; catalogo: boolean; enInstagram: boolean; google: boolean }
  >();
  const fila = (dominio: string) => {
    const d = limpio(dominio);
    const f = vinculados.get(d) ?? { dominio: d, nombre: d, instagram: null, catalogo: false, enInstagram: false, google: false };
    vinculados.set(d, f);
    return f;
  };
  for (const t of tiendasConCatalogo()) Object.assign(fila(t.dominio), { nombre: t.nombre, catalogo: true });
  for (const t of getTiendasInstagram()) {
    const f = fila(t.dominio ?? t.handle);
    f.enInstagram = true;
    f.instagram = t.handle;
    if (f.nombre === f.dominio) f.nombre = t.nombre;
  }
  for (const d of getAllowedMerchants()) fila(d).google = true;
  // Las que solo están en la lista de Google no traen nombre.
  const NOMBRES: Record<string, string> = {
    "zara.com": "Zara",
    "hm.com": "H&M",
    "pepitaperez.co": "Pepita Pérez",
    "tiendacomplicity.com": "Complicity",
  };
  for (const f of vinculados.values()) if (f.nombre === f.dominio && NOMBRES[f.dominio]) f.nombre = NOMBRES[f.dominio];
  const clicsPorDominio = new Map<string, number>();
  for (const e of clics) {
    const d = e.props?.dominio ? limpio(String(e.props.dominio)) : null;
    if (d) clicsPorDominio.set(d, (clicsPorDominio.get(d) ?? 0) + 1);
  }
  const comerciosVinculados = Array.from(vinculados.values())
    .map((f) => ({ ...f, clics: clicsPorDominio.get(f.dominio) ?? clicsPorDominio.get(f.instagram ?? "") ?? 0 }))
    .sort((a, b) => Number(b.catalogo) - Number(a.catalogo) || b.clics - a.clics || a.nombre.localeCompare(b.nombre));
  const comerciosExcluidos = getExcludedMerchants();

  // ------------------------------------- me gusta y marcas favoritas
  // Me gusta: el corazón de las prendas (tabla seguimientos, solo los
  // activos). Marcas favoritas: "Mis marcas favoritas" del menú
  // (users.marcas_favoritas, de la migración de marcas). Las dos, también
  // por el rango de edad que cada quien puso en Mi perfil.
  const nombreDe = (dominio: string) => vinculados.get(limpio(dominio))?.nombre ?? dominio;
  const { data: corazones } = await sb.from("seguimientos").select("user_id, tienda, dominio").eq("activo", true);
  const { data: conFavoritas } = await sb
    .from("users")
    .select("id, marcas_favoritas")
    .not("marcas_favoritas", "is", null);
  const likes = (corazones ?? []).filter((c) => !idsPrueba.has(c.user_id));
  const favoritas = ((conFavoritas ?? []) as Array<{ id: string; marcas_favoritas: string[] | null }>).filter(
    (u) => !idsPrueba.has(u.id) && (u.marcas_favoritas ?? []).some((d) => d !== "ninguna")
  );
  // "Mi talla" de las promociones (users.tallas_favoritas, de la
  // migración de tallas; sin ella, vacío).
  const { data: conTallas } = await sb.from("users").select("id, tallas_favoritas").not("tallas_favoritas", "is", null);
  const tallasDe = ((conTallas ?? []) as Array<{ id: string; tallas_favoritas: string[] | null }>).filter(
    (u) => !idsPrueba.has(u.id) && (u.tallas_favoritas?.length ?? 0) > 0
  );
  const idsConGusto = Array.from(
    new Set([...likes.map((c) => c.user_id), ...favoritas.map((u) => u.id), ...tallasDe.map((u) => u.id)])
  );
  const edadDe = new Map<string, string>();
  for (let i = 0; i < idsConGusto.length; i += 200) {
    const { data } = await sb.from("users").select("id, rango_edad").in("id", idsConGusto.slice(i, i + 200));
    for (const u of data ?? []) if (u.rango_edad) edadDe.set(u.id, u.rango_edad);
  }

  type Conteo = Map<string, { veces: number; personas: Set<string> }>;
  const sumar = (m: Conteo, clave: string, persona: string) => {
    const f = m.get(clave) ?? { veces: 0, personas: new Set<string>() };
    f.veces++;
    f.personas.add(persona);
    m.set(clave, f);
  };
  const ordenar = (m: Conteo) => Array.from(m.entries()).sort((a, b) => b[1].veces - a[1].veces);
  const top = (m: Conteo | undefined, n: number) =>
    m ? ordenar(m).slice(0, n).map(([d, f]) => `${nombreDe(d)} (${f.veces})`).join(", ") : "";

  const likesPorComercio: Conteo = new Map();
  const favoritasPorMarca: Conteo = new Map();
  const likesPorEdad = new Map<string, Conteo>();
  const favoritasPorEdad = new Map<string, Conteo>();
  const personasPorEdad = new Map<string, Set<string>>();
  const SIN_EDAD = "Sin edad en el perfil";
  const enEdad = (mapa: Map<string, Conteo>, edad: string) => {
    const m = mapa.get(edad) ?? new Map();
    mapa.set(edad, m);
    return m;
  };
  for (const c of likes) {
    const edad = edadDe.get(c.user_id) ?? SIN_EDAD;
    sumar(likesPorComercio, c.dominio, c.user_id);
    sumar(enEdad(likesPorEdad, edad), c.dominio, c.user_id);
    personasPorEdad.set(edad, (personasPorEdad.get(edad) ?? new Set()).add(c.user_id));
  }
  for (const u of favoritas) {
    const edad = edadDe.get(u.id) ?? SIN_EDAD;
    for (const d of (u.marcas_favoritas ?? []).filter((x) => x !== "ninguna")) {
      sumar(favoritasPorMarca, d, u.id);
      sumar(enEdad(favoritasPorEdad, edad), d, u.id);
    }
    personasPorEdad.set(edad, (personasPorEdad.get(edad) ?? new Set()).add(u.id));
  }
  const tallasElegidas: Conteo = new Map();
  const tallasPorEdad = new Map<string, Conteo>();
  for (const u of tallasDe) {
    const edad = edadDe.get(u.id) ?? SIN_EDAD;
    for (const t of u.tallas_favoritas ?? []) {
      sumar(tallasElegidas, t, u.id);
      sumar(enEdad(tallasPorEdad, edad), t, u.id);
    }
    personasPorEdad.set(edad, (personasPorEdad.get(edad) ?? new Set()).add(u.id));
  }
  // Las que marcaron "Comprada" (supabase/migracion-compartir-escoger-y-comprada.sql).
  const { data: compradasData } = await sb
    .from("seguimientos")
    .select("titulo, tienda, precio_ultimo, precio_inicial, comprada_at, url")
    .not("comprada_at", "is", null)
    .order("comprada_at", { ascending: false })
    .limit(50);
  const compradas = (compradasData ?? []).map((c: any) => ({
    prenda: c.titulo as string,
    tienda: c.tienda as string,
    precio: c.precio_ultimo as number,
    rebajada: c.precio_ultimo < c.precio_inicial,
    fecha: c.comprada_at as string,
    url: c.url as string,
  }));
  const RANGOS = ["18-24", "25-34", "35-44", "45-54", "55-64", "65+", SIN_EDAD];
  const gustos = {
    meGusta: ordenar(likesPorComercio)
      .slice(0, 20)
      .map(([d, f]) => ({ comercio: nombreDe(d), meGusta: f.veces, personas: f.personas.size })),
    favoritas: ordenar(favoritasPorMarca)
      .slice(0, 20)
      .map(([d, f]) => ({ comercio: nombreDe(d), personas: f.personas.size })),
    tallas: ordenar(tallasElegidas).map(([t, f]) => ({ talla: t, personas: f.personas.size })),
    porEdad: RANGOS.filter((r) => personasPorEdad.has(r)).map((r) => ({
      edad: r,
      personas: personasPorEdad.get(r)!.size,
      masMeGusta: top(likesPorEdad.get(r), 3),
      masFavoritas: top(favoritasPorEdad.get(r), 3),
      masTallas: top(tallasPorEdad.get(r), 3),
    })),
  };
  const prendas = agrupar((e) => (e.props?.prenda ? String(e.props.prenda) : null));

  // ------------------------------------------------- actividad diaria
  const hace30 = new Date(ahora.getTime() - 30 * 86400000).toISOString();
  const porDia = new Map<string, { personas: Set<string>; busquedas: number; registros: number; pagos: number }>();
  for (const e of visitas.filter((x) => x.created_at >= hace30)) {
    // El día en Colombia (UTC-5), no en UTC.
    const dia = new Date(new Date(e.created_at).getTime() - 5 * 3600000).toISOString().slice(0, 10);
    const f = porDia.get(dia) ?? { personas: new Set<string>(), busquedas: 0, registros: 0, pagos: 0 };
    f.personas.add(persona(e));
    if (e.nombre === "busqueda_ok") f.busquedas++;
    if (e.nombre === "registro_ok") f.registros++;
    if (e.nombre === "pago_aprobado") f.pagos++;
    porDia.set(dia, f);
  }
  const actividad = Array.from(porDia.entries())
    .map(([dia, f]) => ({ dia, personas: f.personas.size, busquedas: f.busquedas, registros: f.registros, pagos: f.pagos }))
    .sort((a, b) => b.dia.localeCompare(a.dia));

  // ---------------------------------------------------------- dinero
  // Lo cobrado este mes, menos la comisión de Bold (2,89% + $900 por
  // pago, la real del primer pago; ver COMISION_BOLD en lib/costos.ts).
  const inicioDeMes = new Date(ahora.getFullYear(), ahora.getMonth(), 1);
  const delMes = pagosReales.filter((p) => p.acreditado_at && new Date(p.acreditado_at) >= inicioDeMes);
  const bruto = delMes.reduce((a, p) => a + (p.monto_cop ?? 0), 0);
  const comisionDe = (monto: number) => monto * COMISION_BOLD.porcentaje + COMISION_BOLD.fijoCop;
  const comision = delMes.reduce((a, p) => a + comisionDe(p.monto_cop ?? 0), 0);

  // ---------------------------------------------------------- costos
  // Lo que de verdad se gastó: cada llamada a la IA anota su costo
  // (ver lib/costos.ts). Acá van TODAS, también las de las cuentas de
  // prueba, porque esa plata también se paga.
  // Gastos ingresados a mano en Administración (app/api/admin/gastos):
  // fijos de cada mes y variables puntuales. Sin la migración
  // (supabase/migracion-gastos.sql) la tabla no existe y no se suma nada.
  type Gasto = { id: string; tipo: "fijo" | "variable"; rubro: string; detalle: string | null; valor_cop: number; fecha: string; activo: boolean };
  const { data: gastosData, error: gastosError } = await sb
    .from("gastos")
    .select("id, tipo, rubro, detalle, valor_cop, fecha, activo")
    .order("fecha", { ascending: false });
  if (gastosError) console.warn("[admin/tablero] gastos:", gastosError.message);
  const gastos = ((gastosData ?? []) as Gasto[]);
  const diaDe = (fecha: string) => new Date(fecha + "T12:00:00");

  const resumirCostos = (desde: Date | null) => {
    const consumo = todos.filter(
      (e) => e.nombre === "consumo_ia" && (!desde || new Date(e.created_at) >= desde)
    );
    const porServicio = new Map<string, { veces: number; usd: number; personas: Set<string> }>();
    for (const e of consumo) {
      const servicio = String(e.props?.servicio ?? "otro");
      const fila = porServicio.get(servicio) ?? { veces: 0, usd: 0, personas: new Set<string>() };
      fila.veces++;
      fila.usd += Number(e.props?.usd) || 0;
      if (e.user_id || e.device_id) fila.personas.add(persona(e));
      porServicio.set(servicio, fila);
    }
    const ia = Array.from(porServicio.entries())
      .map(([servicio, f]) => {
        const totalCop = f.usd * TRM;
        return {
          rubro: NOMBRE_SERVICIO[servicio as ServicioIA] ?? servicio,
          veces: f.veces,
          totalCop: Math.round(totalCop),
          unitarioCop: Math.round(totalCop / Math.max(f.veces, 1)),
        };
      })
      .sort((a, b) => b.totalCop - a.totalCop);

    const pagosPeriodo = pagosReales.filter((p) => p.acreditado_at && (!desde || new Date(p.acreditado_at) >= desde));
    const bold = pagosPeriodo.reduce((a, p) => a + comisionDe(p.monto_cop ?? 0), 0);
    const variables = [
      ...ia,
      {
        rubro: "Comisión de Bold por cada pago",
        veces: pagosPeriodo.length,
        totalCop: Math.round(bold),
        unitarioCop: pagosPeriodo.length ? Math.round(bold / pagosPeriodo.length) : 0,
      },
      // Los variables ingresados a mano, sumados por nombre.
      ...Array.from(
        gastos
          .filter((g) => g.tipo === "variable" && (!desde || diaDe(g.fecha) >= desde))
          .reduce((m, g) => {
            const fila = m.get(g.rubro) ?? { veces: 0, total: 0 };
            fila.veces++;
            fila.total += g.valor_cop;
            return m.set(g.rubro, fila);
          }, new Map<string, { veces: number; total: number }>())
      ).map(([rubro, f]) => ({
        rubro: `${rubro} (a mano)`,
        veces: f.veces,
        totalCop: f.total,
        unitarioCop: Math.round(f.total / f.veces),
      })),
      // Gratis dentro de su plan: se listan para ver el consumo.
      { rubro: "Catálogos de tiendas y promociones", veces: null, totalCop: 0, unitarioCop: 0 },
      { rubro: "Notificaciones al celular", veces: null, totalCop: 0, unitarioCop: 0 },
    ];
    const totalVariable = variables.reduce((a, v) => a + v.totalCop, 0);
    return { variables, totalVariable };
  };

  const delPeriodo = resumirCostos(inicioDeMes);
  const desdeSiempre = resumirCostos(null);
  // Fijos: los de la app (lib/costos.ts) más los ingresados a mano que
  // estén activos y ya hayan empezado.
  const fijosManuales = gastos
    .filter((g) => g.tipo === "fijo" && g.activo && diaDe(g.fecha) <= ahora)
    .map((g) => ({
      rubro: g.rubro,
      plan: g.detalle || "Ingresado a mano",
      cop: g.valor_cop,
      siCrece: "Ingresado a mano en Administración.",
    }));
  // El dominio que viene fijo en lib/costos.ts se deja de contar cuando
  // ya hay uno ingresado a mano (si no, se sumaría dos veces).
  const dominioAMano = gastos.some((g) => g.rubro.toLowerCase().startsWith("dominio"));
  const fijos = [
    ...COSTOS_FIJOS.filter((c) => !(dominioAMano && c.rubro.toLowerCase().startsWith("dominio"))),
    ...fijosManuales,
  ];
  const totalFijo = fijos.reduce((a, c) => a + c.cop, 0);

  // ------------------------------------------- costo por servicio, a hoy
  // Cada servicio: cuántas consultas van, cuánto cuesta UNA y el total
  // (consultas × costo de una). El costo de una es el medido en cada
  // llamada (promedio de lo anotado como consumo_ia); si todavía no hay
  // ninguna medida, el de referencia de lib/costos.ts. Las consultas
  // salen de lo que de verdad se hizo (búsquedas, prendas, etc.), y no
  // solo de las que ya anotaban su costo.
  const contar = async (tabla: string) => {
    const { count } = await sb.from(tabla).select("id", { count: "exact", head: true });
    return count ?? 0;
  };
  const [totalBusquedas, totalPrendas] = await Promise.all([contar("searches"), contar("closet_items")]);
  const veces = (nombre: string) => todos.filter((e) => e.nombre === nombre).length;
  const realesDe: Partial<Record<ServicioIA, number>> = {
    busqueda: totalBusquedas,
    prenda_closet: totalPrendas,
    combinacion: veces("combinacion_buscada"),
    manual: veces("manual_generado"),
  };
  const mesDe = (cuando: string) => new Date(cuando) >= inicioDeMes;
  const porServicio = (Object.keys(NOMBRE_SERVICIO) as ServicioIA[]).map((servicio) => {
    const medidas = todos.filter((e) => e.nombre === "consumo_ia" && e.props?.servicio === servicio);
    const usdDe = (lista: typeof medidas) => lista.reduce((a, e) => a + (Number(e.props?.usd) || 0), 0);
    // El costo de UNA consulta, con el modelo que se usa hoy: no se
    // mezclan las llamadas viejas de Sonnet con las de Haiku.
    const delModeloActual = medidas.filter((e) => e.props?.modelo === MODELO_ACTUAL[servicio]);
    const unitarioMedido = delModeloActual.length ? (usdDe(delModeloActual) * TRM) / delModeloActual.length : null;
    const unitarioCop = Math.round(unitarioMedido ?? COSTO_REFERENCIA_COP[servicio] ?? 0);
    const consultas = Math.max(realesDe[servicio] ?? 0, medidas.length);
    // Lo ya gastado se suma tal cual lo costó (cada llamada anotó su
    // modelo); solo las consultas sin costo anotado usan el unitario.
    const sinAnotar = Math.max(consultas - medidas.length, 0);
    const delMes = medidas.filter((e) => mesDe(e.created_at));
    return {
      servicio: NOMBRE_SERVICIO[servicio],
      tipo: "Variable" as const,
      consultas,
      unitarioCop,
      totalCop: Math.round(usdDe(medidas) * TRM + sinAnotar * unitarioCop),
      delMesCop: Math.round(usdDe(delMes) * TRM),
      medido: unitarioMedido !== null,
    };
  });
  const pagosAHoy = pagosReales.filter((p) => p.acreditado_at);
  const boldAHoy = pagosAHoy.reduce((a, p) => a + comisionDe(p.monto_cop ?? 0), 0);
  const boldDelMes = pagosAHoy
    .filter((p) => mesDe(p.acreditado_at as string))
    .reduce((a, p) => a + comisionDe(p.monto_cop ?? 0), 0);
  porServicio.push({
    servicio: "Comisión de Bold por cada pago",
    tipo: "Variable",
    consultas: pagosAHoy.length,
    unitarioCop: pagosAHoy.length ? Math.round(boldAHoy / pagosAHoy.length) : 0,
    totalCop: Math.round(boldAHoy),
    delMesCop: Math.round(boldDelMes),
    medido: pagosAHoy.length > 0,
  });
  // Variables ingresados a mano: una consulta = una vez que se pagó.
  const variablesAMano = new Map<string, { veces: number; total: number; mes: number }>();
  for (const g of gastos.filter((x) => x.tipo === "variable")) {
    const f = variablesAMano.get(g.rubro) ?? { veces: 0, total: 0, mes: 0 };
    f.veces++;
    f.total += g.valor_cop;
    if (diaDe(g.fecha) >= inicioDeMes) f.mes += g.valor_cop;
    variablesAMano.set(g.rubro, f);
  }
  for (const [rubro, f] of Array.from(variablesAMano)) {
    porServicio.push({
      servicio: `${rubro} (a mano)`,
      tipo: "Variable",
      consultas: f.veces,
      unitarioCop: Math.round(f.total / f.veces),
      totalCop: f.total,
      delMesCop: f.mes,
      medido: true,
    });
  }
  // Fijos: lo que va acumulado es lo del mes × los meses que lleva (el mes
  // en que empezó cuenta completo, como en el resultado del mes).
  const mesesDesde = (fecha: string) => {
    const d = diaDe(fecha);
    return Math.max((ahora.getFullYear() - d.getFullYear()) * 12 + (ahora.getMonth() - d.getMonth()) + 1, 0);
  };
  const fijosAHoy = [
    ...COSTOS_FIJOS.filter(
      (c) => !(dominioAMano && c.rubro.toLowerCase().startsWith("dominio")) && !c.siCrece.startsWith("Va en los costos variables")
    ).map((c) => ({
      servicio: c.rubro,
      cop: c.cop,
      meses: c.cop > 0 ? mesesDesde("2026-10-30") : 0,
    })),
    ...gastos
      .filter((g) => g.tipo === "fijo" && g.activo && diaDe(g.fecha) <= ahora)
      .map((g) => ({ servicio: g.rubro, cop: g.valor_cop, meses: mesesDesde(g.fecha) })),
  ];
  const costoPorServicio = [
    ...porServicio,
    ...fijosAHoy.map((f) => ({
      servicio: f.servicio,
      tipo: "Fijo" as const,
      consultas: null as number | null,
      unitarioCop: null as number | null,
      totalCop: f.cop * f.meses,
      delMesCop: f.cop,
      medido: true,
    })),
  ];
  // Por persona: lo variable del mes entre las personas que usaron la app
  // este mes (sin las de prueba), y por cada membresía activa.
  // Los servicios en plan gratis: cuánto de su límite se ha usado, para
  // saber con tiempo cuándo habría que pasar al plan pago.
  const planesGratis: Array<{ servicio: string; usado: string; limite: string; porcentaje: number | null; detalle: string }> = [];
  try {
    const u: any = await cloudinary.api.usage();
    const mb = (bytes: number) => `${Math.round((bytes ?? 0) / 1e6)} MB`;
    planesGratis.push({
      servicio: "Fotos (Cloudinary)",
      usado: `${(u.credits?.usage ?? 0).toLocaleString("es-CO")} créditos`,
      limite: `${u.credits?.limit ?? 25} créditos al mes`,
      porcentaje: u.credits?.used_percent ?? null,
      detalle: `${u.resources ?? 0} fotos · espacio ${mb(u.storage?.usage)} · tráfico ${mb(u.bandwidth?.usage)} · ${u.transformations?.usage ?? 0} transformaciones`,
    });
  } catch (e) {
    console.warn("[admin/tablero] cloudinary:", e);
  }
  const { count: correosDelMes } = await sb
    .from("login_codes")
    .select("id", { count: "exact", head: true })
    .gte("created_at", inicioDeMes.toISOString());
  planesGratis.push({
    servicio: "Correos del código de ingreso (Resend)",
    usado: `${correosDelMes ?? 0} correos`,
    limite: "3.000 al mes (100 al día)",
    porcentaje: Math.round(((correosDelMes ?? 0) / 3000) * 1000) / 10,
    detalle: "Uno por cada vez que alguien pide su código para entrar.",
  });

  // ------------------------------------- rentabilidad por tipo de usuaria
  // La tabla de Excel de Juliana con datos reales (ver lib/rentabilidad.ts).
  // Cada persona, por lo que es hoy: membresía activa (por el plan de su
  // último pago), con registro o sin registro.
  const idsActivas = new Set(activas.map((u) => u.id as string));
  const RANGO: Record<Segmento, number> = { sinRegistro: 0, conRegistro: 1, mensual: 2, anual: 3 };
  const segmentoPorPersona = new Map<string, Segmento>();
  for (const e of eventos) {
    if (!e.user_id) continue;
    const s: Segmento = idsActivas.has(e.user_id)
      ? planDe.get(e.user_id) === "anual"
        ? "anual"
        : "mensual"
      : idsConCorreo.has(e.user_id)
        ? "conRegistro"
        : "sinRegistro";
    const p = persona(e);
    const antes = segmentoPorPersona.get(p);
    if (!antes || RANGO[s] > RANGO[antes]) segmentoPorPersona.set(p, s);
  }
  const unitarioDeServicio = new Map<ServicioIA, number>(
    (Object.keys(NOMBRE_SERVICIO) as ServicioIA[]).map((s) => [
      s,
      porServicio.find((f) => f.servicio === NOMBRE_SERVICIO[s])?.unitarioCop ?? 0,
    ])
  );
  const entradaRentabilidad = {
    eventos,
    personaDe: persona,
    segmentoDe: (p: string) => segmentoPorPersona.get(p) ?? "sinRegistro",
    unitarioDe: (s: ServicioIA) => unitarioDeServicio.get(s) ?? 0,
    pagos: pagosReales,
  };
  const rentabilidad = {
    mes: calcularRentabilidad({ ...entradaRentabilidad, desde: inicioDeMes }),
    siempre: calcularRentabilidad({ ...entradaRentabilidad, desde: null }),
  };

  // ------------------------------------------- cifras para convocatorias
  // Una visita = una sesión del navegador (sesion_id: se renueva al cerrar
  // la pestaña). "Usaron la app" = hicieron algo más que entrar (buscar,
  // ver promociones, dar corazón...) o se quedaron 10 segundos o más.
  const SOLO_ENTRAR = new Set(["pagina_vista", "inicio_visto", "app_abierta", "tiempo_pagina"]);
  const usoDeLaApp = () => {
    const porPersona = new Map<string, { sesiones: Set<string>; dias: Set<string>; activa: boolean; segundos: number }>();
    for (const e of visitas) {
      const p = persona(e);
      const f = porPersona.get(p) ?? { sesiones: new Set<string>(), dias: new Set<string>(), activa: false, segundos: 0 };
      const sesion = e.sesion_id;
      if (sesion) f.sesiones.add(sesion);
      f.dias.add(e.created_at.slice(0, 10));
      if (!SOLO_ENTRAR.has(e.nombre)) f.activa = true;
      if (e.nombre === "tiempo_pagina") f.segundos += Number(e.props?.segundos) || 0;
      porPersona.set(p, f);
    }
    const lista = Array.from(porPersona.values());
    const visitasTotal = lista.reduce((a, f) => a + Math.max(f.sesiones.size, 1), 0);
    return {
      visitas: visitasTotal,
      visitasPorPersona: lista.length ? Math.round((visitasTotal / lista.length) * 10) / 10 : 0,
      volvieron: lista.filter((f) => f.dias.size >= 2).length,
      usaronLaApp: lista.filter((f) => f.activa || f.segundos >= 10).length,
    };
  };

  const personasDelMes = new Set(
    visitas.filter((e) => new Date(e.created_at) >= inicioDeMes).map(persona)
  ).size;

  // ------------------------------------------------- cuentas creadas
  // El listado de correos, sin las cuentas de prueba. "Desde" es cuando
  // creó la cuenta (registro_ok); si no quedó anotado, la fecha de la
  // fila en users.
  const registro = new Map<string, string>();
  const ultimaVez = new Map<string, string>();
  for (const e of visitas) {
    const p = persona(e);
    if (e.nombre === "registro_ok" && e.user_id && !registro.has(e.user_id)) registro.set(e.user_id, e.created_at);
    if (!ultimaVez.has(p) || e.created_at > ultimaVez.get(p)!) ultimaVez.set(p, e.created_at);
  }
  // Celular y fecha de registro: columnas de la migración de promos. Si
  // no se ha corrido, la consulta falla y el listado sale sin ellas.
  const { data: extra } = await sb
    .from("users")
    .select("id, celular, registrado_at")
    .not("email", "is", null);
  const extraDe = new Map((extra ?? []).map((u: any) => [u.id, u]));
  const cuentas = (conCorreo ?? [])
    .filter((u) => !idsPrueba.has(u.id))
    .map((u) => {
      const conMembresiaActiva = u.premium_until && new Date(u.premium_until).getTime() > ahora.getTime();
      return {
        email: u.email as string,
        celular: (extraDe.get(u.id)?.celular as string | null) ?? null,
        desde: registro.get(u.id) ?? extraDe.get(u.id)?.registrado_at ?? u.created_at,
        ultimaVez: ultimaVez.get(u.id) ?? null,
        plan: conMembresiaActiva ? (planDe.get(u.id) ?? "membresía") : "gratis",
        venceMembresia: conMembresiaActiva ? u.premium_until : null,
      };
    })
    .sort((a, b) => b.desde.localeCompare(a.desde));

  // ---------------------------------- cómo califican la asesoría de Lola
  const notas = eventos.filter((e) => e.nombre === "lola_calificacion" && Number(e.props?.estrellas) >= 1);
  const calificacionesLola = {
    total: notas.length,
    promedio: notas.length
      ? Math.round((notas.reduce((s, e) => s + Number(e.props!.estrellas), 0) / notas.length) * 10) / 10
      : null,
    porEstrellas: [5, 4, 3, 2, 1].map((n) => ({
      estrellas: n,
      cuantas: notas.filter((e) => Number(e.props!.estrellas) === n).length,
    })),
    ultimas: notas
      .slice(-40)
      .reverse()
      .map((e) => ({
        fecha: e.created_at,
        estrellas: Number(e.props!.estrellas),
        observacion: typeof e.props?.observacion === "string" ? e.props.observacion : "",
        quien: quien(e),
      })),
  };

  return NextResponse.json({
    desde: todos[0]?.created_at ?? null,
    calificacionesLola,
    resumen: {
      personas: personasCon(null),
      ...usoDeLaApp(),
      cuentasCreadas: cuentasCreadas ?? 0,
      membresiasActivas: activas.length,
      mensuales,
      anuales,
    },
    embudo,
    etiquetas,
    secciones,
    errores,
    erroresPorCorreo,
    comercios,
    prendas,
    comerciosVinculados,
    gustos,
    compradas,
    comerciosExcluidos,
    actividad,
    dinero: {
      pagosDelMes: delMes.length,
      brutoCop: Math.round(bruto),
      netoEstimadoCop: Math.round(bruto - comision),
    },
    costos: {
      trm: TRM,
      delMes: delPeriodo,
      desdeSiempre,
      fijos,
      totalFijo,
      costoPorServicio,
      gastosManuales: gastos,
      faltaMigracionGastos: !!gastosError,
      planesGratis,
      porPersonaCop: personasDelMes ? Math.round(delPeriodo.totalVariable / personasDelMes) : 0,
      porMembresiaCop: activas.length ? Math.round((delPeriodo.totalVariable + totalFijo) / activas.length) : 0,
      // Lo cobrado en el mes menos lo que costó operar en el mes.
      resultadoDelMesCop: Math.round(bruto - delPeriodo.totalVariable - totalFijo),
    },
    cuentas,
    rentabilidad,
    porVencer: activas
      .filter((u) => (new Date(u.premium_until).getTime() - ahora.getTime()) / 86400000 <= 15)
      .map((u) => ({ email: u.email, name: u.name, premium_until: u.premium_until })),
  });
}
