// La lista de propiedades: su lectura y las escrituras que se hacen desde la
// tabla (pausar, reordenar, eliminar).

import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { avisarError } from '@/lib/errores'
import type { Propiedad } from '@/types'

export function usePropiedades() {
  const [items, setItems] = useState<Propiedad[]>([])

  // ORDENA POR `orden`, que es el campo que el arrastre escribe. Antes cargaba
  // por `created_at`, así que aunque se guardara el orden nuevo la lista volvía
  // a saltar al recargar: escribir `orden` sin esto no se nota.
  //
  // `created_at` queda de desempate para las que todavía tengan `orden` en NULL
  // —hoy 32 de 65—, que con `nullsFirst: false` caen al final en el mismo orden
  // de siempre en vez de barajarse. Al primer arrastre dejan de existir.
  //
  // Si la lectura falla, la lista se queda como estaba y se avisa: ver `AvisoLectura`.
  const [falloLectura, setFalloLectura] = useState(false)
  const load = () => supabase.from('propiedades').select('*')
    .order('orden', { ascending: true, nullsFirst: false })
    .order('created_at', { ascending: true })
    .then(({ data, error }) => {
      if (error) console.error('[No se pudo leer la lista de propiedades]', error)
      else setItems(data || [])
      setFalloLectura(!!error)
    })
  useEffect(() => { load() }, [])

  // `reflejarActivo` es del formulario: el que esté abierto tiene que enterarse.
  const toggleActivo = async (p: Propiedad, reflejarActivo: (id: string, activo: boolean) => void) => {
    const isCurrentlyActive = p.activo !== false
    const newVal = !isCurrentlyActive
    setItems(prev => prev.map(item => item.id === p.id ? { ...item, activo: newVal } : item))
    reflejarActivo(p.id, newVal)
    const { error } = await supabase.from('propiedades').update({ activo: newVal }).eq('id', p.id)
    // El cambio se pinta antes de confirmar; si la base lo rechaza hay que
    // devolver el interruptor a donde estaba o la pantalla queda mintiendo.
    if (avisarError('No se pudo cambiar la visibilidad de la propiedad', error)) {
      setItems(prev => prev.map(item => item.id === p.id ? { ...item, activo: isCurrentlyActive } : item))
      reflejarActivo(p.id, isCurrentlyActive)
      return
    }
    // Otra vez: el formulario pudo abrirse mientras la escritura iba en camino.
    reflejarActivo(p.id, newVal)
  }

  const guardarOrden = async (reordered: Propiedad[]) => {
    // SOLO `orden`. Este PATCH escribía además `destacada: i < 6`, y eso se fue.
    //
    // El Inicio no lee `destacada` salvo como respaldo: toma los IDs de la clave
    // `home_destacadas_ids` de `contenido_sitio`, que se administra en Contenido
    // → «Propiedades destacadas en el Inicio». Esa clave tiene seis IDs válidos,
    // así que el respaldo no corre nunca y lo que se escribía acá no cambiaba
    // nada de lo que ve el visitante.
    //
    // Lo que sí hacía era pisar en silencio los seis `destacada` que alguien
    // había puesto a mano. Se comprobó contra la base: las seis marcadas están
    // en las posiciones 0, 1, 2, 31, 32 y 52 por antigüedad, o sea que NO son
    // las primeras seis de ninguna lista — las eligió una persona, y cada
    // arrastre se las llevaba por delante.
    //
    // `orden` va en el mismo PATCH de siempre: los mismos 65 requests, uno por
    // fila. Es el patrón que ya siguen Equipo y Asociados.
    const updates = reordered.map((p, i) => supabase.from('propiedades').update({ orden: i + 1 }).eq('id', p.id))
    const fallo = (await Promise.all(updates)).find(r => r.error)
    // CORTA ANTES DEL `load()`. Antes avisaba y recargaba igual, y esa recarga
    // era la peor parte: los 65 PATCH no son una transacción, así que un fallo a
    // media lista deja unas filas con el orden nuevo y otras con el viejo. Al
    // recargar, la pantalla mostraba esa mezcla como si fuera el resultado
    // pedido, encima del aviso que acababa de decir que algo había fallado.
    //
    // Sin recargar, la lista se queda como la dejó el arrastre: no es lo que hay
    // en la base, pero es lo que la persona quiso, y le permite volver a
    // intentarlo soltando otra vez en vez de rearmar el orden desde cero.
    if (avisarError('No se pudo guardar el nuevo orden de las propiedades', fallo?.error ?? null)) return
    load()
  }

  const del = async (id: string) => {
    const nombre = items.find(p => p.id === id)?.titulo?.trim() || 'esta propiedad'
    if (!confirm(`¿Eliminar «${nombre}»? Se borra la ficha, sus fotos y sus dossiers. No se puede deshacer.`)) return
    const { error } = await supabase.from('propiedades').delete().eq('id', id)
    if (avisarError('No se pudo eliminar la propiedad', error)) return
    load()
  }

  return { items, falloLectura, load, toggleActivo, guardarOrden, del }
}
