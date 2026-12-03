// De la fila al formulario y del formulario a la base. Funciones puras: no leen
// ni escriben nada.

import { normalizeDossiers } from '@/lib/dossiers'
import type { Propiedad } from '@/types'

// Columnas que el formulario NO edita, y que por eso no viajan en el UPDATE.
// El borrador es la fila entera, así que mandarlas devolvería a la base el valor
// que tenían al abrir: un guardado desharía un reordenamiento hecho con el
// formulario abierto, o un `destacada` puesto desde otro lado. `updated_at` la
// pone la base sola.
const FUERA_DEL_UPDATE = ['orden', 'destacada', 'internacional', 'created_at', 'updated_at'] as const

function slugify(titulo: string, comuna?: string, dormitorios?: number) {
  const base = `${titulo}-${comuna || ''}${dormitorios ? `-${dormitorios}d` : ''}`
  return base
    .toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/** El borrador de «Nueva propiedad». Objeto nuevo en cada llamada. */
export const propiedadNueva = (): Partial<Propiedad> => ({ titulo: '', descripcion: '', tipo: 'casa', estado: 'en_venta', categoria: 'usada', a_consultar: false, region: 'R. Metropolitana', comuna: '', pais: 'Chile', imagenes: [], destacada: false, internacional: false, activo: true, etapa_construccion: undefined, fecha_entrega: '', avance_obra: undefined, subsidios: [], dossiers: [], mostrar_boton_reserva: true })

/** El borrador con que se abre una propiedad ya guardada. */
export function borradorDeFila(p: Propiedad): Partial<Propiedad> {
  return {
    ...p,
    activo:               p.activo !== false,
    bono_pie:             !!p.bono_pie,
    bono_pie_porcentaje:  p.bono_pie_porcentaje || 0,
    bodegas:              p.bodegas || 0,
    estado_conservacion:  p.estado_conservacion || '',
    comision_porcentaje:  p.comision_porcentaje ?? 2,
    etapa_construccion:   p.etapa_construccion || undefined,
    fecha_entrega:        p.fecha_entrega || '',
    avance_obra:          p.avance_obra ?? undefined,
    subsidios:            Array.isArray(p.subsidios) ? p.subsidios : [],
    dossiers:             normalizeDossiers(p.dossiers),
    mostrar_boton_reserva: p.mostrar_boton_reserva !== false,
  }
}

/** La fila completa tal como la deja el formulario: es lo que se inserta. */
export function construirPayload(editing: Partial<Propiedad>) {
  return {
    ...editing,
    activo:              editing.activo !== false,
    slug:                editing.slug || slugify(editing.titulo || '', editing.comuna, editing.dormitorios),
    bono_pie:            !!editing.bono_pie,
    bono_pie_porcentaje: editing.bono_pie_porcentaje ? Number(editing.bono_pie_porcentaje) : null,
    bodegas:             Number(editing.bodegas) || 0,
    estado_conservacion: editing.estado_conservacion || null,
    comision_porcentaje: Number(editing.comision_porcentaje ?? 2),
    etapa_construccion:  editing.etapa_construccion ?? null,
    fecha_entrega:       editing.fecha_entrega || null,
    avance_obra:         editing.avance_obra ?? null,
    subsidios:           editing.subsidios ?? [],
    // Lista vacía ⇒ NULL, y NUNCA `undefined`. supabase-js serializa con
    // JSON.stringify, que descarta las claves `undefined`: la columna
    // quedaría fuera del UPDATE y el array anterior sobreviviría. Vaciar la
    // lista tiene que borrarla de verdad.
    unidades:            editing.unidades?.length ? editing.unidades : null,
    // Solo dígitos y sin ceros iniciales (formato wa.me); vacío ⇒ NULL ⇒ el número global del sitio.
    whatsapp_numero:     (editing.whatsapp_numero || '').replace(/\D/g, '').replace(/^0+/, '') || null,
  }
}

/** Lo que viaja en el UPDATE: sin las columnas que el formulario no edita. */
export function cambiosDeEdicion(payload: ReturnType<typeof construirPayload>, activoEditado: boolean) {
  const cambios: Record<string, unknown> = { ...payload }
  for (const columna of FUERA_DEL_UPDATE) delete cambios[columna]
  if (!activoEditado) delete cambios.activo
  return cambios
}
