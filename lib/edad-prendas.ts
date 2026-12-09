// =====================================================================
// La edad al sugerir prendas (Juliana, diciembre de 2026: "ten en cuenta
// la edad también para sugerir prendas, por ejemplo tops cortos o jean de
// tiro bajo"). Lo usan el manual (lib/manual-estilo) y Lola (lib/asesora):
// la regla va en el prompt y, por si la IA se equivoca, se filtra aquí.
// =====================================================================
import type { RangoEdad } from "@/types";

/** Prendas que se sienten muy juveniles o reveladoras. */
export const PRENDAS_JUVENILES =
  /\b(crop|cropped|ombliguer[oa]s?|tops? cortos?|blusas? cortas?|mini ?faldas?|minifaldas?|micro|shorts? cortos?|hot ?pants?|tiro bajo|low ?rise|transparen\w*|escote profundo)\b/i;

/** Desde este rango, esas prendas no se sugieren (salvo que ella las pida). */
const CUIDAR_DESDE: RangoEdad[] = ["35-44", "45-54", "55-64", "65+"];

export const cuidarEdad = (edad: RangoEdad | string | null | undefined) =>
  !!edad && (CUIDAR_DESDE as string[]).includes(edad);

export const esJuvenil = (texto: string) => PRENDAS_JUVENILES.test(texto);

/** La regla en palabras, según su edad, para el prompt. */
export function reglaDeEdad(edad: RangoEdad | null | undefined): string {
  if (!edad) {
    return "No sabemos su edad: no sugieras tops cortos (crop top, ombliguera), jeans o pantalones de tiro bajo, minifaldas, shorts muy cortos, transparencias fuertes ni escotes profundos.";
  }
  if (edad === "18-24") {
    return "Tiene entre 18 y 24 años: puedes sugerir prendas juveniles (crop top, tiro bajo, minifalda) si van con su estilo y su silueta, siempre con buen gusto.";
  }
  if (edad === "25-34") {
    return "Tiene entre 25 y 34 años: con moderación. Mejor tiro medio o alto que tiro bajo; un top corto solo con prenda de tiro alto que cubra la cintura; nada de minifaldas muy cortas ni shorts muy cortos.";
  }
  return `Tiene ${edad === "65+" ? "65 años o más" : `entre ${edad.replace("-", " y ")} años`}: NO sugieras tops o blusas cortas (crop top, ombliguera), jeans ni pantalones de tiro bajo, minifaldas, shorts cortos, transparencias fuertes ni escotes profundos. Prefiere tiro alto o medio, largos a la rodilla o más, y prendas que cubran la cintura. Elegancia y calidad, sin verse mayor ni disfrazada.`;
}
