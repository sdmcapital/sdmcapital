// El formulario de una propiedad: qué hay abierto, cómo se abre, cómo se guarda y
// a quién pertenece una subida que termina tarde.
//
// Es la versión propia de `useFormularioConSubidas` (ver `avisosSubida.ts`):
// además relee la fila al abrir.

import { useState, useEffect, useRef } from 'react'
import { supabase } from '@/lib/supabase'
import { avisarError } from '@/lib/errores'
import { avisarSubidaDescartada } from '@/components/admin/avisosSubida'
import { MAX_FOTOS } from '@/components/admin/propiedades/PropImageManager'
import { borradorDeFila, cambiosDeEdicion, construirPayload, propiedadNueva } from '@/components/admin/propiedades/payload'
import type { Propiedad } from '@/types'

// Identidad del formulario abierto, para saber si una subida que termina todavía
// tiene dónde ir. Una propiedad nueva no tiene id: la distingue su apertura, o
// el archivo elegido en una acabaría en la siguiente.
const identidadDe = (p: Partial<Propiedad>, apertura: number) => p.id ?? `nueva-${apertura}`

/** @param recargar Vuelve a leer la lista. */
export function useFormularioPropiedad(recargar: () => unknown) {
  const [guardadaOk, setGuardadaOk] = useState(false)
  const [editing, setEditing]     = useState<Partial<Propiedad> | null>(null)
  // Cuántas veces se abrió el formulario. Va en su `key` junto al id.
  const [apertura, setApertura]   = useState(0)
  // Turno de la última petición de abrir o cerrar. «Editar» consulta la base
  // antes de abrir: si mientras tanto se pidió otra propiedad, o se canceló, la
  // respuesta atrasada se descarta.
  const turnoApertura             = useRef(0)
  // `identidadDe` del formulario abierto, o null si no hay ninguno. Se escribe en
  // el mismo acto que `setEditing` y no durante el render: una subida puede
  // terminar entre una cosa y la otra.
  const formularioAbierto         = useRef<string | null>(null)
  const aperturas                 = useRef(0)
  // Al salir de la pestaña tampoco queda formulario que reciba nada.
  useEffect(() => () => { formularioAbierto.current = null }, [])
  const [saving, setSaving]       = useState(false)

  // Si el formulario abierto tocó «Estado de publicación». Pausar y activar se
  // hace también desde la lista, con el formulario abierto: un `activo` que el
  // formulario no editó no viaja en el UPDATE, o desharía ese cambio.
  const activoEditado = useRef(false)

  // El selector del formulario abierto sigue a la lista mientras no se haya tocado.
  const reflejarActivo = (id: string, activo: boolean) =>
    setEditing(v => v && v.id === id && !activoEditado.current ? { ...v, activo } : v)

  // Dirección escrita y todavía sin confirmar en el mapa. Guardar en ese punto
  // la perdería en silencio, así que `save()` espera.
  const direccionPendiente = useRef(false)

  const abrirFormulario = (borrador: Partial<Propiedad>) => {
    direccionPendiente.current = false
    activoEditado.current = false
    const n = ++aperturas.current
    formularioAbierto.current = identidadDe(borrador, n)
    setApertura(n)
    setEditing(borrador)
  }

  const soltarFormulario = () => {
    formularioAbierto.current = null
    setEditing(null)
  }

  const cerrarFormulario = () => {
    turnoApertura.current += 1
    soltarFormulario()
  }

  // El formulario se abre con la fila LEÍDA AHORA de la base, no con la de la
  // lista: la lista puede ser anterior a un guardado hecho en otra pestaña o por
  // otra persona, y el guardado reescribe todos los campos del formulario.
  const startEdit = async (fila: Propiedad) => {
    const turno = ++turnoApertura.current
    const { data, error } = await supabase.from('propiedades').select('*').eq('id', fila.id).maybeSingle()
    if (turno !== turnoApertura.current) return
    if (avisarError('No se pudo abrir la propiedad', error)) return
    if (!data) {
      alert('Esta propiedad ya no existe. Se va a actualizar la lista.')
      recargar()
      return
    }
    const p = data as Propiedad
    abrirFormulario(borradorDeFila(p))
    setTimeout(() => {
      document.getElementById('prop-edit-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 80)
  }

  const abrirNueva = () => { turnoApertura.current += 1; abrirFormulario(propiedadNueva()) }

  const save = async () => {
    if (!editing) return
    if (direccionPendiente.current) {
      alert(
        'La dirección escrita todavía no está confirmada.\n\n' +
        'No se guardó ningún cambio. En «Ubicación en mapa», confirma la ubicación, pon el pin a mano ' +
        'o descarta lo escrito, y vuelve a guardar.'
      )
      return
    }
    setSaving(true)
    const payload = construirPayload(editing)
    const cambios = cambiosDeEdicion(payload, activoEditado.current)

    // El `.select()` del UPDATE es lo que permite distinguir «guardado» de «no
    // tocó ninguna fila»: sin él, PostgREST responde sin error en los dos casos.
    const { data, error } = editing.id
      ? await supabase.from('propiedades').update(cambios).eq('id', editing.id).select('id')
      : await supabase.from('propiedades').insert([{ ...payload, imagenes: editing.imagenes || [], destacada: false, internacional: false, a_consultar: editing.a_consultar || false }])

    setSaving(false)
    if (avisarError('No se pudo guardar la propiedad', error)) return
    if (editing.id && !data?.length) {
      console.error('[No se pudo guardar la propiedad] el UPDATE no afectó ninguna fila', editing.id)
      alert(
        'No se pudo guardar la propiedad.\n\n' +
        'No se guardó ningún cambio: puede que la propiedad se haya eliminado o que tu sesión ya no tenga permiso. ' +
        'Lo que escribiste sigue en el formulario.'
      )
      return
    }

    setGuardadaOk(true)
    soltarFormulario()
    recargar()
  }

  // ── GUARDA DE IDENTIDAD DE LAS SUBIDAS ──────────────────────────────────────
  //
  // Una subida llama a los callbacks del render en que se eligió el archivo, así
  // que `destino` es la propiedad de ENTONCES y `formularioAbierto` la de ahora.
  // Si difieren no se escribe nada: el archivo queda huérfano en R2 y se avisa.
  // Si coinciden, `cambio` recibe el borrador vigente, no el de cuando empezó.
  const destino = editing ? identidadDe(editing, apertura) : null
  const origen = editing?.titulo?.trim() || 'la propiedad sin título'
  const recibirSubida = (nombres: string[], cambio: (p: Partial<Propiedad>) => Partial<Propiedad>) => {
    if (formularioAbierto.current !== destino) {
      avisarSubidaDescartada(nombres.join(', '), origen)
      return false
    }
    setEditing(p => p ? cambio(p) : p)
    return true
  }
  // Cuántas fotos tiene el borrador ahora. Hace falta para el tope: al volver a
  // una propiedad con una subida pendiente, el cupo pudo llenarse mientras tanto.
  const fotosAbiertas = useRef(0)
  fotosAbiertas.current = editing?.imagenes?.length ?? 0
  const recibirFotos = (urls: string[], nombres: string[]) => {
    const cupo = Math.max(0, MAX_FOTOS - fotosAbiertas.current)
    const entro = recibirSubida(nombres, p => {
      const previas = p.imagenes || []
      const imagenes = [...previas, ...urls].slice(0, Math.max(MAX_FOTOS, previas.length))
      return { ...p, imagenes, imagen_principal: p.imagen_principal || imagenes[0] || '' }
    })
    if (entro && urls.length > cupo) {
      alert(`El máximo es ${MAX_FOTOS} fotos por propiedad. No se agregaron: ${nombres.slice(cupo).join(', ')}.`)
    }
  }

  return {
    editing, setEditing, apertura, saving, guardadaOk, setGuardadaOk,
    abrirNueva, startEdit, cerrarFormulario, save,
    activoEditado, reflejarActivo, direccionPendiente,
    formularioAbierto, destino, recibirSubida, recibirFotos,
  }
}

export type FormularioDePropiedad = ReturnType<typeof useFormularioPropiedad>
