// A dónde mandar a la clienta después de entrar (/entrar?volver=...).
//
// Ese "volver" viene en el enlace, así que cualquiera puede escribirlo.
// Sin revisarlo, un enlace como
//   https://www.loleardlola.com/entrar?volver=https://otra-pagina.com
// mostraba nuestro ingreso de verdad y, al poner el código, mandaba a la
// clienta a otra página (que podía imitar la nuestra y pedirle datos o
// pagos). Con "volver=javascript:..." incluso corría código en la página.
//
// Solo se acepta una ruta de este mismo sitio ("/mis-outfits",
// "/tablero/look-oliva?x=1"...). Todo lo demás vuelve al inicio.
export function rutaInterna(valor: string | null | undefined, porDefecto = "/"): string {
  if (!valor) return porDefecto;
  const v = valor.trim();
  // Tiene que empezar con una sola "/": "//otra.com" y "/\otra.com" los
  // navegadores los leen como otra página.
  if (!v.startsWith("/") || v.startsWith("//") || v.includes("\\")) return porDefecto;
  // Sin caracteres de control (saltos de línea, tabulaciones...), que los
  // navegadores borran y pueden convertir la ruta en otra dirección.
  if (/[\u0000-\u001f\u007f]/.test(v)) return porDefecto;
  try {
    const base = "https://ruta.interna";
    const u = new URL(v, base);
    if (u.origin !== base) return porDefecto;
    const ruta = u.pathname + u.search + u.hash;
    // Al ordenar la ruta, "/..//otra.com" queda en "//otra.com": revisar otra vez.
    if (ruta.startsWith("//")) return porDefecto;
    return ruta;
  } catch {
    return porDefecto;
  }
}

// El mensaje de arriba del ingreso (/entrar?motivo=...) también viene en
// el enlace: alguien podría escribir "Tu cuenta está bloqueada, paga en
// otra-pagina.com" y se vería dentro de nuestra página. Se muestra solo
// si es corto y no trae direcciones, correos ni números largos.
export function motivoSeguro(valor: string | null | undefined): string | null {
  if (!valor) return null;
  const v = valor.trim();
  if (!v || v.length > 140) return null;
  if (/https?:|www\.|@|[a-z0-9-]+\.(com|co|net|org|io|app|link|ly|me|xyz|info|site|online|shop)\b|\d{6,}/i.test(v)) return null;
  return v;
}

// Un enlace a una página web de verdad (https:// o http://). Sirve para
// las direcciones de prendas que llegan del navegador: con el dominio
// correcto también se puede escribir "javascript://bybla.com.co/%0a...",
// que el navegador lee como código y no como página, y que al tocarlo
// corre dentro de LoleardLola con la sesión de quien lo toca.
export function esEnlaceWeb(valor: unknown): valor is string {
  if (typeof valor !== "string") return false;
  try {
    const u = new URL(valor);
    return (u.protocol === "https:" || u.protocol === "http:") && !!u.hostname;
  } catch {
    return false;
  }
}
