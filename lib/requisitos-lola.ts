// =====================================================================
// Lo que tiene que tener el perfil antes de hablar con Lola (Juliana,
// diciembre de 2026: "pongamos como requisito ingresar el formulario
// antes de iniciar la conversación"). Con esto Lola arranca sabiendo su
// cuerpo, su color, su edad y lo que quiere proyectar, en vez de suponer.
// Lo usan app/api/asesora (que no deja empezar sin esto) y la pantalla.
// =====================================================================

export type Requisito = { campo: string; texto: string; ancla: string };

/** Lo que le falta del formulario (vacío: puede hablar con Lola). */
export function faltaParaLola(fila: any): Requisito[] {
  const f = fila ?? {};
  const falta: Requisito[] = [];
  if (!(f.silueta || (f.bust_cm && f.waist_cm && f.hip_cm))) {
    falta.push({ campo: "medidas", texto: "tus medidas de busto, cintura y cadera", ancla: "bust" });
  }
  if (!f.tono_piel) falta.push({ campo: "piel", texto: "tu tono de piel", ancla: "tonoPiel" });
  if (!f.color_cabello) falta.push({ campo: "cabello", texto: "tu color de cabello", ancla: "colorCabello" });
  if (!f.subtono) {
    falta.push({ campo: "subtono", texto: "las preguntas de colorimetría (tu subtono)", ancla: "colorimetria" });
  }
  if (!f.rango_edad) falta.push({ campo: "edad", texto: "tu rango de edad", ancla: "rangoEdad" });
  if (!f.proyeccion) falta.push({ campo: "proyeccion", texto: "qué quieres proyectar", ancla: "proyeccion" });
  // El manual (que Lola arma antes de empezar) la necesita.
  if (!f.personalidad) falta.push({ campo: "personalidad", texto: "tu personalidad de estilo", ancla: "personalidad" });
  return falta;
}

/** Las columnas de users que hacen falta para revisarlo. */
export const COLUMNAS_REQUISITOS = "silueta, bust_cm, waist_cm, hip_cm, tono_piel, color_cabello, subtono, rango_edad, proyeccion, personalidad";
