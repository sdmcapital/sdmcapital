// Avisos en pantalla de las subidas que no llegaron al formulario.
//
// Una subida puede perderse por dos motivos y en los dos hay que decirlo: falló,
// o terminó cuando el formulario donde se eligió el archivo ya no estaba abierto.
// Va con `alert` como `avisarError`: sigue siendo visible aunque el componente
// que subía ya se haya desmontado.

import type { ResultadoSubida } from '@/lib/subirImagen'

/**
 * Ejecuta una subida y nunca lanza: devuelve la URL, o la línea del aviso con el
 * nombre del archivo y el motivo.
 */
export async function intentarSubida(
  archivo: File,
  subir: (onError: (mensaje: string) => void) => Promise<ResultadoSubida | null>,
): Promise<{ url: string; fallo: null } | { url: null; fallo: string }> {
  let motivo = 'error desconocido'
  try {
    const r = await subir(m => { motivo = m })
    if (r) return { url: r.url, fallo: null }
  } catch (e) {
    console.error('[subir] excepción', archivo.name, e)
    motivo = e instanceof Error ? e.message : String(e)
  }
  return { url: null, fallo: `${archivo.name} — ${motivo}` }
}

/** Un solo aviso por tanda. Sin fallos no hace nada. */
export function avisarSubidasFallidas(fallos: string[]) {
  if (!fallos.length) return
  alert(
    `${fallos.length === 1 ? 'No se pudo subir este archivo' : `No se pudieron subir ${fallos.length} archivos`}:\n\n` +
    fallos.map(f => `• ${f}`).join('\n')
  )
}

/**
 * La subida salió bien pero su destino ya no está en pantalla, así que no se
 * agrega a ningún formulario.
 *
 * @param que    Qué se perdió, en lenguaje del usuario.
 * @param origen Título del registro donde se eligió el archivo.
 */
export function avisarSubidaDescartada(que: string, origen: string) {
  alert(
    `La subida terminó después de salir del formulario de «${origen}», así que no se agregó a ninguno:\n\n` +
    `${que}\n\n` +
    `Si todavía lo quieres, abre «${origen}» y vuelve a subirlo.`
  )
}
