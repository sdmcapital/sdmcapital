// Lectura de `contenido_sitio` para los paneles que lo editan: Contenido, Rental y
// Vende. Los tres arrancan con textos de fábrica, así que mientras no haya una
// lectura buena no pueden mostrar el formulario: guardarlo escribiría esos textos
// encima de los publicados.

import { useEffect, useState } from 'react'
import type { Dispatch, SetStateAction } from 'react'
import { supabase } from '@/lib/supabase'

export type Lectura = 'cargando' | 'lista' | 'fallo'

/** @param setD Setter del estado del formulario: lo leído pisa los textos de fábrica. */
export function useTextosDelSitio<T extends object>(setD: Dispatch<SetStateAction<T>>) {
  const [lectura, setLectura] = useState<Lectura>('cargando')
  const [intento, setIntento] = useState(0)

  useEffect(() => {
    let vigente = true
    setLectura('cargando')
    supabase.from('contenido_sitio').select('clave, valor').then(({ data, error }) => {
      if (!vigente) return
      if (error) {
        console.error('[No se pudieron leer los textos del sitio]', error)
        setLectura('fallo')
        return
      }
      const leidos: Record<string, string> = {}
      for (const { clave, valor } of data ?? []) leidos[clave] = valor
      setD(prev => ({ ...prev, ...leidos }))
      setLectura('lista')
    })
    return () => { vigente = false }
  }, [intento, setD])

  return { lectura, reintentar: () => setIntento(n => n + 1) }
}
