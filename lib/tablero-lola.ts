// El tablero de Lola guardado en la cuenta (lola_memoria.tablero): las
// prendas de tienda que aceptó con "con esta sí". Se pega en su manual.
// Ver supabase/migracion-tablero-lola.sql.
import { supabaseAdmin } from "./supabase";

export type PiezaTablero = {
  titulo: string;
  imagen: string | null;
  url: string;
  precioCop: number | null;
  tienda: string;
  // Lo que Lola había propuesto ("blusa", "lavanda").
  tipo: string;
  color: string;
  fecha: string;
};

const MAXIMO = 40;
const texto = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Una pieza que llega del navegador, limpia (o null si no sirve). */
export function piezaLimpia(v: any): PiezaTablero | null {
  const url = texto(v?.url, 600);
  const titulo = texto(v?.titulo, 160);
  if (!titulo || !/^https:\/\//.test(url)) return null;
  const imagen = texto(v?.imagen, 600);
  const precio = Number(v?.precioCop);
  return {
    titulo,
    url,
    imagen: /^https:\/\//.test(imagen) ? imagen : null,
    precioCop: Number.isFinite(precio) && precio > 0 ? Math.round(precio) : null,
    tienda: texto(v?.tienda, 60),
    tipo: texto(v?.tipo, 60),
    color: texto(v?.color, 40),
    fecha: new Date().toISOString(),
  };
}

export async function leerTablero(userId: string): Promise<PiezaTablero[]> {
  const { data, error } = await supabaseAdmin().from("lola_memoria").select("tablero").eq("user_id", userId).maybeSingle();
  if (error) {
    // Sin la columna (falta correr la migración): tablero vacío.
    if (error.code !== "42703") console.error("[tablero-lola] leer", error);
    return [];
  }
  return Array.isArray(data?.tablero) ? (data!.tablero as PiezaTablero[]) : [];
}

/** Agrega (o quita) una pieza; la más nueva va primero. */
export async function cambiarTablero(userId: string, pieza: PiezaTablero, accion: "si" | "quitar"): Promise<PiezaTablero[]> {
  const actual = (await leerTablero(userId)).filter((p) => p.url !== pieza.url);
  const nuevo = accion === "si" ? [pieza, ...actual].slice(0, MAXIMO) : actual;
  const sb = supabaseAdmin();
  const { data: fila } = await sb.from("lola_memoria").select("user_id").eq("user_id", userId).maybeSingle();
  const { error } = fila
    ? await sb.from("lola_memoria").update({ tablero: nuevo }).eq("user_id", userId)
    : await sb.from("lola_memoria").insert({ user_id: userId, tablero: nuevo });
  if (error) console.error("[tablero-lola] guardar", error);
  return nuevo;
}
