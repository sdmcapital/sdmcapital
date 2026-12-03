// Subidas del admin: avisos en pantalla y guarda de identidad.
//
// Una subida puede perderse por dos motivos y en los dos hay que decirlo: falló,
// o terminó cuando el formulario donde se eligió el archivo ya no estaba abierto.
// Va con `alert` como `avisarError`: sigue siendo visible aunque el componente
// que subía ya se haya desmontado.

import { useEffect, useRef, useState } from 'react'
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
 * @param origen Título del registro donde se eligió el archivo, si se conoce.
 */
export function avisarSubidaDescartada(que: string, origen?: string) {
  const formulario = origen ? `del formulario de «${origen}»` : 'del formulario donde elegiste el archivo'
  const donde = origen ? `«${origen}»` : 'ese formulario'
  alert(
    `La subida terminó después de salir ${formulario}, así que no se agregó a ninguno:\n\n` +
    `${que}\n\n` +
    `Si todavía lo quieres, abre ${donde} y vuelve a subirlo.`
  )
}

/**
 * Estado de un formulario de un registro con subidas, con la guarda de identidad.
 *
 * Una subida llama a los callbacks del render en que se eligió el archivo, así
 * que `destino` es el registro de ENTONCES y `abierto` el de ahora. Si difieren
 * no se escribe nada y se avisa. Si coinciden, `cambio` recibe el borrador
 * vigente, no el de cuando empezó.
 *
 * Propiedades tiene su propia versión, porque además relee la fila al abrir.
 *
 * @param tituloDe Cómo nombrar el registro en el aviso.
 */
export function useFormularioConSubidas<T extends { id?: string }>(tituloDe: (borrador: T) => string) {
  const [editing, setEditing] = useState<T | null>(null)
  const [apertura, setApertura] = useState(0)
  const aperturas = useRef(0)
  // Identidad del formulario abierto, o null. Se escribe en el mismo acto que
  // `setEditing` y no durante el render: una subida puede terminar en medio.
  const abierto = useRef<string | null>(null)
  // Al salir de la pestaña tampoco queda formulario que reciba nada.
  useEffect(() => () => { abierto.current = null }, [])

  // Un registro nuevo no tiene id: lo distingue su apertura.
  const identidad = (borrador: T, n: number) => borrador.id ?? `nuevo-${n}`

  const abrir = (borrador: T) => {
    const n = ++aperturas.current
    abierto.current = identidad(borrador, n)
    setApertura(n)
    setEditing(borrador)
  }

  const cerrar = () => {
    abierto.current = null
    setEditing(null)
  }

  const destino = editing ? identidad(editing, apertura) : null
  const recibirSubida = (que: string, cambio: (vigente: T) => T) => {
    if (abierto.current !== destino) {
      avisarSubidaDescartada(que, editing ? tituloDe(editing) : undefined)
      return
    }
    setEditing(vigente => vigente ? cambio(vigente) : vigente)
  }

  /** Para escrituras que no son subidas pero pueden llegar de un editor ya cerrado. */
  const sigueAbierto = () => abierto.current === destino

  // `key` del formulario: remonta los uploaders y el editor al cambiar de registro.
  const clave = `${destino}-${apertura}`

  return { editing, setEditing, abrir, cerrar, recibirSubida, sigueAbierto, clave }
}
