import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { compararPrecio, precioActual } from "@/lib/precios";
import { notificar } from "@/lib/push";
import { enviarAvisoRebaja } from "@/lib/email";
import { conAviso, cuentaDe } from "@/lib/con-aviso";
import { registrar } from "@/lib/eventos";
import { cargarComerciosAdmin } from "@/lib/comercios-admin";

// GET /api/revisar-precios — los avisos de rebaja.
//
// Vercel la llama una vez al día (ver "crons" en vercel.json). Mira el
// precio de hoy de cada prenda con corazón (todas las de quien tiene
// membresía y hasta 3 de cada cuenta gratis, ver lib/con-aviso.ts), y
// si bajó al menos REBAJA_MINIMA desde que la
// marcó (y más de lo que ya se le avisó), le manda una notificación.
//
// Se compara contra el precio que ELLA vio, no contra el "antes" que
// muestra la tienda: hay tiendas con "antes" en casi todo el catálogo.
//
// El aviso va por notificación. Solo si no tiene las notificaciones
// activadas en ningún celular ni navegador (no dio permiso, se dio de
// baja), se le manda por correo (decisión de Juliana, noviembre de 2026).
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const POR_VEZ = 200;
// Supabase devuelve máximo 1.000 filas por consulta.
const PAGINA = 1000;
const EN_PARALELO = 8;

const pesos = (n: number) => "$" + n.toLocaleString("es-CO");

export async function GET(req: Request) {
  await cargarComerciosAdmin();
  const secreto = process.env.CRON_SECRET;
  if (secreto && req.headers.get("authorization") !== `Bearer ${secreto}`) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const sb = supabaseAdmin();
  // Primero las que hace más tiempo no se revisan. Se traen todas y el
  // lote se corta DESPUÉS de escoger de cuáles se avisa: así las que no
  // llevan aviso no ocupan puesto, y el límite de la cuenta gratis se
  // cuenta sobre todas las prendas de cada persona.
  const lista: any[] = [];
  for (let desde = 0; ; desde += PAGINA) {
    const { data, error } = await sb
      .from("seguimientos")
      .select("id, user_id, url, titulo, tienda, imagen, precio_inicial, precio_avisado, created_at, users!inner(premium_until, email)")
      .eq("activo", true)
      .order("revisado_at", { ascending: true, nullsFirst: true })
      .order("id", { ascending: true })
      .range(desde, desde + PAGINA - 1);
    if (error) {
      console.error("[revisar-precios]", error.message);
      return NextResponse.json({ ok: false }, { status: 500 });
    }
    lista.push(...(data ?? []));
    if ((data ?? []).length < PAGINA) break;
  }

  const ahora = new Date();
  const vigentes = conAviso(lista, ahora).slice(0, POR_VEZ);
  const correoDe = (s: any): string | null => cuentaDe(s)?.email ?? null;

  let revisadas = 0;
  let avisos = 0;
  for (let i = 0; i < vigentes.length; i += EN_PARALELO) {
    await Promise.all(
      vigentes.slice(i, i + EN_PARALELO).map(async (s: any) => {
        const hoy = await precioActual(s.url);
        revisadas++;
        if (!hoy) {
          await sb.from("seguimientos").update({ revisado_at: ahora.toISOString() }).eq("id", s.id);
          return;
        }

        const { avisar: bajo, cambios } = compararPrecio(s, hoy);

        if (bajo) {
          const porcentaje = Math.round((1 - hoy.precioCop / s.precio_inicial) * 100);
          const aviso = {
            titulo: `¡Bajó ${porcentaje}%! ${s.titulo}`,
            cuerpo: `En ${s.tienda}: ahora ${pesos(hoy.precioCop)} (la viste en ${pesos(s.precio_inicial)}).`,
            url: s.url,
            imagen: s.imagen,
          };
          const llegaron = await notificar(s.user_id, aviso);
          const correo = correoDe(s);
          const porCorreo = llegaron === 0 && correo ? (await enviarAvisoRebaja(correo, aviso)).enviado : false;
          if (llegaron > 0 || porCorreo) avisos++;
          registrar("aviso_rebaja_enviado", { userId: s.user_id }, { porcentaje, llegaron, porCorreo });
        }

        await sb.from("seguimientos").update(cambios).eq("id", s.id);
      })
    );
  }

  return NextResponse.json({ ok: true, revisadas, avisos });
}
