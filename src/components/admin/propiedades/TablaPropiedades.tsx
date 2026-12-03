// La tabla del catálogo. Sin estado propio: el orden, el filtro y el arrastre los
// lleva el panel, que también los necesita para su encabezado.

import { ArrowDown, ArrowUp, ArrowUpDown, Check, GripVertical, Pause } from 'lucide-react'
import { thumbUrl } from '@/lib/imagenes'
import { Badge } from '@/components/admin/acciones'
import type { useDragSort } from '@/components/admin/useDragSort'
import { VerPublicada } from '@/components/admin/propiedades/VerPublicada'
import type { Propiedad } from '@/types'

export type CampoOrden = 'tipo' | 'estado' | 'precio_uf'
type Arrastre = ReturnType<typeof useDragSort<Propiedad>>

export function TablaPropiedades({
  displayItems, indiceEnDragged, arrastreActivo, arrastrando, filaProps, manijaProps,
  sortField, sortDir, toggleSort, falloLectura, toggleActivo, startEdit, del,
}: {
  displayItems: Propiedad[]
  indiceEnDragged: Map<string, number>
  arrastreActivo: boolean
  arrastrando: Arrastre['arrastrando']
  filaProps: Arrastre['filaProps']
  manijaProps: Arrastre['manijaProps']
  sortField: CampoOrden | null
  sortDir: 'asc' | 'desc'
  toggleSort: (field: CampoOrden) => void
  falloLectura: boolean
  toggleActivo: (p: Propiedad) => void
  startEdit: (p: Propiedad) => void
  del: (id: string) => void
}) {
  return (
    /* Un solo arbol de markup. Debajo de lg la tabla pasa a bloques y cada
        <tr> a flex-wrap, asi sus <td> se vuelven flex items que se reordenan
        con order-* y se dimensionan con w-full, sin envolverlos en nada. De
        lg para arriba vuelve a table-row / table-cell, identica a como
        estaba. Sin display:contents y sin doble render. */
    <div className="lg:overflow-x-auto">
      <table className="w-full border-collapse block lg:table">
        <thead className="hidden lg:table-header-group">
          <tr style={{ borderBottom: '1px solid var(--border)' }}>
            {[
              { label: '', field: null },
              { label: '#', field: null },
              { label: 'Propiedad', field: null },
              { label: 'Tipo', field: 'tipo' },
              { label: 'Estado', field: 'estado' },
              { label: 'Precio', field: 'precio_uf' },
              { label: 'País', field: null },
              { label: 'Activo', field: null },
              { label: 'Acciones', field: null },
            ].map(({ label, field }) => (
              // El <th> deja de ser clicable: quien ordena es un <button>
              // dentro, que es el patrón correcto para una cabecera
              // ordenable. El `aria-sort` va en el <th> con su valor real,
              // para que un lector anuncie por qué columna está ordenada la
              // tabla y en qué sentido.
              <th key={label} className="text-left pb-3 pr-4 text-sdm-xs tracking-sdm-wide"
                aria-sort={!field ? undefined : sortField === field ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'}
                style={{ textTransform: 'uppercase', color: field ? 'var(--navy)' : 'var(--muted)', fontWeight: 400, userSelect: 'none', whiteSpace: 'nowrap' }}
              >
                {field ? (
                  <button type="button" onClick={() => toggleSort(field as CampoOrden)}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 4, background: 'none', border: 'none', padding: 0, cursor: 'pointer', font: 'inherit', letterSpacing: 'inherit', color: 'inherit', textTransform: 'uppercase' }}>
                    {label}{sortField === field ? (sortDir === 'asc' ? <ArrowUp aria-hidden="true" size={14} strokeWidth={2} /> : <ArrowDown aria-hidden="true" size={14} strokeWidth={2} />) : <ArrowUpDown aria-hidden="true" size={14} strokeWidth={2} />}
                  </button>
                ) : (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>{label}</span>
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="block lg:table-row-group">
          {displayItems.map((p, i) => {
            // El índice del hook, no el de la fila pintada. Ver el comentario
            // largo junto a `indiceEnDragged`.
            const idx = indiceEnDragged.get(p.id) ?? i
            return (
            <tr
              key={p.id}
              {...(arrastreActivo ? filaProps(idx) : {})}
              className="flex flex-wrap items-center gap-y-0.5 rounded-sm border border-[var(--border)] p-3 mb-2 lg:table-row lg:rounded-none lg:border-0 lg:p-0 lg:mb-0"
              style={{ borderBottom: '1px solid var(--border)', cursor: arrastreActivo ? 'grab' : 'default', opacity: arrastrando === idx ? 0.45 : p.activo === false ? 0.5 : 1, background: p.activo === false ? '#fff8f8' : 'transparent' }}
            >
              {/* Debajo de lg la manija es una franja propia arriba de la
                  tarjeta: la fila es flex-wrap y la celda del titulo lleva
                  w-full, asi que cualquier order la empuja a su propia linea.
                  Con el arrastre desactivado la manija no se dibuja: un asa
                  que no agarra nada es peor que ninguna. */}
              <td className="order-first lg:table-cell lg:py-3 lg:pr-2" style={{ color: 'var(--muted)' }}>
                {arrastreActivo && (
                  <span {...manijaProps} className="flex items-center" style={{ ...manijaProps.style, padding: '8px 10px', margin: '-8px -10px' }}>
                    <GripVertical size={16} strokeWidth={2} />
                  </span>
                )}
              </td>
              {/* El numero de orden a secas es ruido en movil: no se puede
                  reordenar desde el telefono, asi que solo se ve desde lg.
                  Aqui vivia ademas la estrella verde de las 6 primeras con un
                  «aparece en el Inicio»: repetia la misma promesa falsa que la
                  etiqueta, porque el Inicio toma sus destacadas de la lista de
                  Contenido y no de esta posicion. */}
              <td className="hidden lg:table-cell lg:grow-0 lg:py-3 lg:pr-4">
                <span className="hidden lg:inline text-sdm-sm" style={{ fontWeight: 700, color: 'var(--muted)' }}>{i + 1}</span>
              </td>
              <td className="block w-full order-1 lg:table-cell lg:w-auto lg:py-3 lg:pr-4">
                <div className="flex items-center gap-3">
                  {(p.imagen_principal || p.imagenes?.[0])
                    ? <img src={thumbUrl(p.imagen_principal || p.imagenes[0])} alt="" loading="lazy" decoding="async" className="w-10 h-10 object-cover rounded flex-shrink-0" />
                    : <div className="w-10 h-10 rounded flex-shrink-0" style={{ background: 'var(--navy)', opacity: 0.3 }} />
                  }
                  <div>
                    <div style={{ fontWeight: 500 }} className="lg:max-w-[220px] lg:truncate text-sdm-base">{p.titulo}</div>
                    <div className="text-sdm-sm" style={{ color: 'var(--muted)' }}>{p.comuna}</div>
                  </div>
                </div>
              </td>
              <td className="order-2 text-sdm-sm lg:table-cell lg:py-3 lg:pr-4" style={{ color: 'var(--muted)' }}>{p.tipo}</td>
              <td className="order-6 lg:table-cell lg:py-3 lg:pr-4"><Badge label={p.estado.replace('_',' ')} color={p.estado==='en_venta'?'var(--navy-dark)':p.estado==='en_arriendo'?'var(--green)':p.estado==='vendida'?'var(--estado-vendida)':p.estado==='reservada'?'var(--estado-reservada)':p.estado==='arrendada'?'var(--estado-arrendada)':'#999'} /></td>
              <td className="order-5 grow text-sdm-xl font-medium lg:table-cell lg:grow-0 lg:text-sdm-base lg:font-normal lg:py-3 lg:pr-4">{p.a_consultar ? 'Consultar' : p.precio_uf ? `UF ${p.precio_uf.toLocaleString('es-CL')}` : p.precio_clp ? `$${p.precio_clp.toLocaleString('es-CL')}` : p.precio_usd ? `USD ${p.precio_usd}` : '—'}</td>
              <td className="order-3 grow lg:table-cell lg:grow-0 lg:py-3 lg:pr-4"><span className="lg:hidden" aria-hidden> · </span><span aria-hidden="true">{p.internacional ? '🌐' : '🇨🇱'}</span><span className="sr-only">{p.internacional ? 'Internacional' : 'Chile'}</span></td>
              {/* El toggle lleva flex-1 para que su borde superior se estire hasta
                  encontrarse con el de las acciones: entre los dos dibujan una
                  sola linea continua sin necesidad de un contenedor. */}
              <td className="flex-1 order-7 mt-2 pt-2 border-t border-[var(--border)] lg:table-cell lg:mt-0 lg:pt-0 lg:border-t-0 lg:py-3 lg:pr-4" data-orden-quieto="">
                <button className="text-sdm-sm min-h-[44px] lg:min-h-0"
                  aria-pressed={p.activo !== false}
                  onClick={e => { e.stopPropagation(); e.preventDefault(); toggleActivo(p) }}
                  onMouseDown={e => { e.stopPropagation(); e.preventDefault() }}
                  onPointerDown={e => e.stopPropagation()}
                  style={{ background: p.activo === false ? 'var(--error-fondo)' : 'var(--admin-ok-fondo)', border: `1px solid ${p.activo === false ? 'var(--error)' : 'var(--admin-ok)'}`, borderRadius: 4, padding: '6px 14px', fontWeight: 600, cursor: 'pointer', color: p.activo === false ? 'var(--error)' : 'var(--admin-ok)', fontFamily: 'inherit', whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: 4 }}>
                  {p.activo === false ? <><Pause aria-hidden="true" size={14} strokeWidth={2} />Pausada</> : <><Check aria-hidden="true" size={14} strokeWidth={2} />Activa</>}
                </button>
              </td>
              {/* pr-4 como el resto de las celdas: era la unica sin el, asi que
                  "Eliminar" quedaba pegado al borde del contenedor. El nowrap
                  evita que se parta. Es paliativo: el problema de fondo es que
                  la tabla desborda debajo de ~1100px de viewport, y eso se
                  resuelve con el rediseno a tarjetas apiladas que esta
                  pendiente. */}
              {/* Editar y Eliminar separados 24px y con 44px de alto tactil: en el
                  escritorio estaban a 12px, que en un telefono es un borrado por
                  accidente. En lg vuelven a los dos botones de texto de siempre. */}
              <td className="order-8 mt-2 pt-2 border-t border-[var(--border)] lg:table-cell lg:mt-0 lg:pt-0 lg:border-t-0 lg:py-3 lg:pr-4" data-orden-quieto="">
                <div className="flex items-center justify-end gap-6 lg:justify-start lg:gap-3">
                  {/* El `data-orden-quieto` lo pone este mismo <td>, así que
                      el enlace no inicia arrastre — el hook lo busca con
                      `closest()`. El `stopPropagation` del mousedown va
                      igual, por consistencia con sus dos vecinos. */}
                  <VerPublicada prop={p} />
                  <button className="text-sdm-sm min-h-[44px] px-1 lg:min-h-0 lg:px-0" onClick={e => { e.stopPropagation(); startEdit(p) }} onMouseDown={e => e.stopPropagation()} style={{ color: 'var(--navy)', cursor: 'pointer', background: 'none', border: 'none', fontFamily: 'inherit', fontWeight: 500, whiteSpace: 'nowrap' }}>Editar</button>
                  <button className="text-sdm-sm min-h-[44px] px-1 lg:min-h-0 lg:px-0" onClick={e => { e.stopPropagation(); del(p.id) }} onMouseDown={e => e.stopPropagation()} style={{ color: 'var(--error)', cursor: 'pointer', background: 'none', border: 'none', fontFamily: 'inherit', whiteSpace: 'nowrap' }}>Eliminar</button>
                </div>
              </td>
            </tr>
          )})}
          {displayItems.length === 0 && <tr className="block lg:table-row"><td colSpan={9} className="block py-12 text-center text-sdm-base lg:table-cell" style={{ color: 'var(--muted)', fontStyle: 'italic' }}>{falloLectura ? 'La lista no se pudo cargar.' : 'Sin propiedades. Crea la primera.'}</td></tr>}
        </tbody>
      </table>
    </div>
  )
}
