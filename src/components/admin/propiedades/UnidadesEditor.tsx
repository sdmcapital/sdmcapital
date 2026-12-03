import { useRef } from 'react'
import type { Dispatch, SetStateAction } from 'react'
import { GripVertical, Plus } from 'lucide-react'
import { Inp } from '@/components/admin/campos'
import { usePointerSort } from '@/components/admin/useDragSort'
import type { UnidadPropiedad } from '@/types'

// ─── UNIDADES ─────────────────────────────────────────────────────────────────
// Desglose piso por piso de un edificio. Controlado como `DossierUploader`: sin
// estado propio de la lista, guardado por el `save()` del padre. La conversión a
// NULL vive en ese `save()` y no acá — este componente solo produce arrays.
//
// `piso` es TEXTO y no se valida como número: el catálogo real trae etiquetas
// como "701" o "23 a 25".
//
// `m2` distingue null de 0. `Inp` entrega siempre string, así que '' llega
// distinguible de '0' sin inventar ningún centinela: '' ⇒ null ("Por confirmar"
// en la ficha), '0' ⇒ 0.
export function UnidadesEditor({ items, onChanged }: { items: UnidadPropiedad[]; onChanged: (items: UnidadPropiedad[]) => void }) {
  // El ref se actualiza en el acto además de en el render. El oyente que sigue
  // el arrastre se crea UNA sola vez, en el pointerdown, así que si el setter
  // leyera `items` de la clausura cada paso partiría del array original: medido,
  // arrastrar dos posiciones movía la fila equivocada.
  const actuales = useRef(items)
  actuales.current = items
  const aplicarOrden: Dispatch<SetStateAction<UnidadPropiedad[]>> = accion => {
    const next = typeof accion === 'function' ? accion(actuales.current) : accion
    actuales.current = next
    onChanged(next)
  }
  const { arrastrando, filaProps, manijaProps } = usePointerSort(items, aplicarOrden, () => {})

  const editar = (i: number, cambio: Partial<UnidadPropiedad>) =>
    onChanged(items.map((u, j) => j === i ? { ...u, ...cambio } : u))

  const conSuperficie = items.filter(u => typeof u.m2 === 'number')
  const totalM2 = conSuperficie.reduce((suma, u) => suma + (u.m2 as number), 0)

  return (
    <div>
      {items.length > 0 && (
        <>
          {/* El encabezado solo existe de lg para arriba: debajo las filas son
              tarjetas apiladas y cada campo lleva su propia etiqueta. */}
          <div className="hidden lg:flex items-center gap-3 text-sdm-xs tracking-sdm-wide"
            style={{ textTransform: 'uppercase', color: 'var(--muted)', padding: '0 0 6px', borderBottom: '1px solid var(--border)', marginBottom: 8 }}>
            <span style={{ width: 20, flexShrink: 0 }} />
            <span style={{ width: 140, flexShrink: 0 }}>Piso</span>
            <span style={{ width: 120, flexShrink: 0 }}>m² (vacío = por confirmar)</span>
            <span style={{ flex: 1 }}>Nota (opcional)</span>
            <span style={{ width: 70, flexShrink: 0 }} />
          </div>

          <div className="flex flex-col gap-3 lg:gap-2 mb-3">
            {items.map((u, i) => (
              <div key={i} {...filaProps(i)}
                className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-sm border border-[var(--border)] p-3 lg:flex-nowrap lg:border-0 lg:rounded-none lg:p-0"
                style={{ opacity: arrastrando === i ? 0.45 : 1, cursor: 'grab' }}>

                <span {...manijaProps} className="order-first flex items-center"
                  style={{ ...manijaProps.style, color: 'var(--muted)', padding: '10px 8px', margin: '-10px -4px -10px -8px', flexShrink: 0 }}>
                  <GripVertical size={16} strokeWidth={2} />
                </span>

                <label className="order-2 w-full lg:w-[140px] lg:flex-shrink-0">
                  <span className="lg:hidden text-sdm-xs tracking-sdm-wide" style={{ textTransform: 'uppercase', color: 'var(--muted)' }}>Piso</span>
                  <Inp value={u.piso} onChange={v => editar(i, { piso: v })} placeholder="3, 701, 23 a 25" />
                </label>

                <label className="order-3 w-full lg:w-[120px] lg:flex-shrink-0">
                  <span className="lg:hidden text-sdm-xs tracking-sdm-wide" style={{ textTransform: 'uppercase', color: 'var(--muted)' }}>m²</span>
                  {/* '' ⇒ null, no 0. Ver la nota del componente. */}
                  <Inp type="number" value={u.m2 ?? ''} onChange={v => editar(i, { m2: v.trim() === '' ? null : Number(v) })} placeholder="Por confirmar" />
                </label>

                <label className="order-4 w-full lg:flex-1">
                  <span className="lg:hidden text-sdm-xs tracking-sdm-wide" style={{ textTransform: 'uppercase', color: 'var(--muted)' }}>Nota</span>
                  <Inp value={u.nota || ''} onChange={v => editar(i, { nota: v || undefined })} placeholder="Opcional" />
                </label>

                <button data-orden-quieto="" className="order-last text-sdm-sm min-h-[44px] px-2 lg:min-h-0 lg:px-0 lg:w-[70px] lg:text-right"
                  onClick={() => onChanged(items.filter((_, j) => j !== i))}
                  style={{ color: 'var(--error)', background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'inherit', flexShrink: 0 }}>
                  Eliminar
                </button>
              </div>
            ))}
          </div>

          <div className="text-sdm-sm" style={{ color: 'var(--muted)', marginBottom: 12 }}>
            {items.length} {items.length === 1 ? 'unidad' : 'unidades'} · {totalM2.toLocaleString('es-CL')} m²
            {conSuperficie.length < items.length && ` · ${items.length - conSuperficie.length} por confirmar`}
          </div>
        </>
      )}

      <button className="text-sdm-xs tracking-sdm-wide min-h-[44px] lg:min-h-0"
        onClick={() => onChanged([...items, { piso: '', m2: null }])}
        style={{ display: 'inline-flex', alignItems: 'center', gap: 8, background: 'var(--navy-dark)', color: '#fff',
          padding: '9px 20px', borderRadius: 2, border: 'none', cursor: 'pointer', fontWeight: 600,
          textTransform: 'uppercase', fontFamily: 'inherit' }}>
        <Plus aria-hidden="true" size={14} strokeWidth={2} />Agregar unidad
      </button>

      <p className="text-sdm-sm" style={{ color: 'var(--muted)', marginTop: 8 }}>
        Solo para edificios que se arriendan por piso. Si la lista queda vacía, la
        ficha no dibuja el desglose.
      </p>
    </div>
  )
}
