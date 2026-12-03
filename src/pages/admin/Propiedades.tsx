// Pestaña "Propiedades" del admin — alta, edición y orden del catálogo.
//
// Es el único panel que escribe sobre la tabla `propiedades`, que tiene RLS
// activo: `anon` solo hace SELECT de las filas con `activo IS TRUE`, y el
// FOR ALL es solo para `authenticated`. El admin entra autenticado, así que
// opera normal — pero nada de lo de acá debe tocar la semántica de `activo`
// (ver SINCRONIA.md, sesión RLS del 2026-08-05).
//
// Extraída de AdminPage.tsx sin cambios de comportamiento: mismos estilos,
// mismas queries. Los emojis pasaron a iconos de lucide-react más tarde. La clave de pestaña sigue siendo 'propiedades' — el orden de las
// pestañas se persiste en localStorage y renombrarla borraría esa preferencia.
//
// Las piezas viven en `src/components/admin/propiedades/`:
//   · `usePropiedades`         lectura de la lista y escrituras desde la tabla
//   · `useFormularioPropiedad` abrir, guardar y recibir subidas
//   · `payload`                de la fila al formulario y de vuelta a la base
//   · `FormularioPropiedad`    el formulario; `TablaPropiedades`, la lista
// Acá quedan el orden y el filtro de la vista. Todos los componentes van a nivel
// de módulo, nunca anidados: definirlos adentro los recrea en cada render y React
// remonta el árbol entero (ver SINCRONIA.md).
//
// Las subidas van por el pipeline de `src/lib/subirImagen.ts`, que apunta a
// `/api/subir` — una Pages Function. En localhost no funcionan: vite.config.ts
// no proxea `/api`. Esa parte se prueba en producción.

import { useState, useRef } from 'react'
import { MousePointer2, Plus } from 'lucide-react'
import { useContenido } from '@/hooks/useContenido'
import { AvisoLectura } from '@/components/admin/AvisoLectura'
import { Guardado, useGuardado } from '@/components/admin/acciones'
import { useDragSort } from '@/components/admin/useDragSort'
import { DialogoGuardado } from '@/components/admin/propiedades/DialogoGuardado'
import { FormularioPropiedad } from '@/components/admin/propiedades/FormularioPropiedad'
import { TablaPropiedades, type CampoOrden } from '@/components/admin/propiedades/TablaPropiedades'
import { useFormularioPropiedad } from '@/components/admin/propiedades/useFormularioPropiedad'
import { usePropiedades } from '@/components/admin/propiedades/usePropiedades'
import type { Propiedad } from '@/types'

// Para nombrar en la etiqueta la columna que está apagando el arrastre.
const ENCABEZADO_ORDEN: Record<string, string> = { tipo: 'Tipo', estado: 'Estado', precio_uf: 'Precio' }

// Enlace a la pestaña Contenido. Las pestañas del admin son estado de React en
// `AdminPage`, no rutas, así que el salto viaja como callback. Si no llega
// —montado suelto, en una prueba— degrada a texto y no deja un enlace muerto.
function EnlaceContenido({ onIr }: { onIr?: () => void }) {
  if (!onIr) return <strong>Contenido</strong>
  return (
    <button type="button" onClick={onIr} className="text-sdm-sm"
      style={{ background: 'none', border: 'none', padding: 0, font: 'inherit', fontWeight: 700,
        color: 'var(--navy)', textDecoration: 'underline', cursor: 'pointer' }}>
      Contenido
    </button>
  )
}

// Cómo se llama, en la etiqueta, el modo de orden del catálogo que hay puesto.
// Espejo de las opciones de Contenido → «¿Cómo se ordenan las propiedades?».
const MODO_CATALOGO: Record<string, string> = {
  precio_alto: 'por precio, de mayor a menor',
  precio_bajo: 'por precio, de menor a mayor',
  aleatorio:   'al azar en cada visita',
}

export default function Propiedades({ onIrAContenido }: { onIrAContenido?: () => void } = {}) {
  const [guardado, avisarGuardado] = useGuardado()
  // A DÓNDE VA EL FOCO AL CERRAR EL DIÁLOGO.
  //
  // `useDialogoModal` lo devuelve al elemento que lo abrió, pero acá ese
  // elemento ya no existe: `save()` hace `setEditing(null)` y el formulario
  // entero —con su botón «Guardar»— se desmonta antes de que el diálogo aparezca.
  // Sin esto el foco terminaba en el <body> y quien navega con teclado perdía
  // el sitio por completo.
  //
  // Se manda a «Nueva propiedad», que es la acción siguiente natural y está
  // justo encima de la lista que se acaba de actualizar.
  const botonNueva = useRef<HTMLButtonElement>(null)
  const { items, falloLectura, load, toggleActivo, guardarOrden, del } = usePropiedades()
  const form = useFormularioPropiedad(load)
  const { editing, apertura, guardadaOk, setGuardadaOk, abrirNueva, startEdit, reflejarActivo } = form
  // UN SOLO ESTADO PARA LAS DOS MITADES DEL ORDEN, y no dos `useState`.
  //
  // El ciclo tiene tres pasos —asc → desc → sin ordenar— y el siguiente depende
  // de los dos valores a la vez. Con estados separados, `toggleSort` tenía que
  // leer `sortDir` de la clausura: dos clics dentro del mismo tick veían el
  // mismo valor viejo y el ciclo se quedaba atascado en «desc», sin poder
  // volver a la lista sin ordenar. Con uno solo, el actualizador funcional ve
  // siempre el estado real y el ciclo cierra pase lo que pase.
  type Orden = { field: CampoOrden; dir: 'asc'|'desc' }
  const [sort, setSort] = useState<Orden | null>(null)
  const sortField = sort?.field ?? null
  const sortDir   = sort?.dir ?? 'asc'
  const [showInactive, setShowInactive] = useState(false)
  // Para poder avisar cuando el orden que se está fijando no se está aplicando.
  const { get: getContenido } = useContenido()
  const modoCatalogo = getContenido('catalogo_orden', 'manual')

  // Tres estados y no dos: ascendente → descendente → SIN ORDENAR.
  //
  // Antes alternaba asc/desc para siempre y no había forma de volver a la lista
  // sin ordenar salvo recargar la página. Daba igual mientras el orden por
  // columna fuera solo una vista; ahora que apaga el arrastre —y con él la
  // única forma de fijar el orden del catálogo—, quedarse atrapado en una
  // columna ordenada sería dejar la pantalla sin su función principal.
  const toggleSort = (field: NonNullable<typeof sortField>) => {
    setSort(prev => {
      if (prev?.field !== field) return { field, dir: 'asc' }
      if (prev.dir === 'asc') return { field, dir: 'desc' }
      return null
    })
  }

  const { items: dragged, arrastrando, filaProps, manijaProps } = useDragSort(items, guardarOrden)

  const displayItems = [...dragged]
    .filter(p => showInactive ? true : p.activo !== false)
    .sort((a, b) => {
      if (!sortField) return 0
      const aVal = sortField === 'precio_uf' ? (a.precio_uf || 0) : a[sortField] || ''
      const bVal = sortField === 'precio_uf' ? (b.precio_uf || 0) : b[sortField] || ''
      if (aVal < bVal) return sortDir === 'asc' ? -1 : 1
      if (aVal > bVal) return sortDir === 'asc' ? 1 : -1
      return 0
    })

  // ── EL ÍNDICE QUE VE EL HOOK NO ES EL ÍNDICE DE LA FILA QUE VES ─────────────
  //
  // `useDragSort` guarda su estado sobre `dragged` —las 65 crudas— pero la tabla
  // pinta `displayItems`, que va filtrada y puede ir ordenada por una columna.
  // Hasta ahora `filaProps(i)` recibía el índice de `displayItems` y el hook lo
  // usaba para hacer `splice` sobre `dragged`: con una sola propiedad pausada
  // oculta, arrastrar movía la fila equivocada.
  //
  // Coincidían de casualidad —0 pausadas y `sortField` en `null`—, y el daño era
  // invisible porque lo único que se escribía era un `destacada` que el Inicio
  // no lee. En cuanto se escriba `orden`, el mismo error corrompe el catálogo.
  //
  // La traducción arregla el caso del FILTRO y es mejor que desactivar: se le
  // pasa al hook el índice de la fila dentro de SU array, así el `splice` cae
  // donde corresponde. Las filas ocultas no están en el DOM, así que tampoco
  // pueden ser destino; se quedan quietas y la que se arrastra aterriza justo
  // donde el usuario la soltó.
  const indiceEnDragged = new Map(dragged.map((p, i) => [p.id, i]))

  // La traducción NO alcanza para el ORDEN POR COLUMNA, y por eso ahí sí se
  // desactiva. El problema no es el índice sino que no hay nada que mirar:
  // `displayItems` se reordena por la columna DESPUÉS del arrastre, así que la
  // fila vuelve a su sitio en pantalla y el usuario no ve ningún movimiento —
  // mientras el `orden` sí se escribiría. Un arrastre sin respuesta visual que
  // igual persiste es peor que un arrastre que no arranca.
  const arrastreActivo = sortField === null

  return (
    <div>
      <div className="flex flex-col items-start gap-3 mb-4 lg:flex-row lg:items-center lg:justify-between lg:gap-0">
        <div className="flex items-center gap-4"><h2 className="font-serif font-light text-sdm-display-sm" style={{ color: 'var(--navy-dark)' }}>Propiedades</h2><Guardado visible={guardado} /></div>
        <button ref={botonNueva} className="btn-green" onClick={abrirNueva}><Plus aria-hidden="true" size={15} strokeWidth={2} /> Nueva propiedad</button>
      </div>
      <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
        <p className="text-sdm-sm" style={{ color: 'var(--muted)' }}>
          {arrastreActivo ? (
            <>
              <MousePointer2 size={14} strokeWidth={2} style={{ display: 'inline', verticalAlign: '-0.2em' }} /> <strong>Arrastra</strong> las filas para fijar el orden del catálogo. Las destacadas del Inicio se eligen en <EnlaceContenido onIr={onIrAContenido} />.
              {/* EL AVISO SOLO APARECE CUANDO ES VERDAD.
                  El orden manual únicamente se aplica con `catalogo_orden` en
                  'manual', y hoy en producción está en 'precio_alto': se puede
                  arrastrar toda la tarde sin que el visitante vea un cambio.
                  Decirlo siempre sería mentir el día que alguien lo ponga en
                  Manual, así que se lee la clave y la línea desaparece sola. */}
              {MODO_CATALOGO[modoCatalogo] && (
                <><br /><span style={{ color: 'var(--error)' }}>Ojo:</span> el catálogo está ordenado <strong>{MODO_CATALOGO[modoCatalogo]}</strong>, así que este orden todavía no se aplica. Se cambia en <EnlaceContenido onIr={onIrAContenido} />.</>
              )}
            </>
          ) : (
            /* Con el arrastre apagado la etiqueta no puede seguir prometiéndolo:
               dice qué lo apagó y cómo volver a encenderlo. */
            <>Para reordenar, quita el orden por columna: pulsa <strong>{ENCABEZADO_ORDEN[sortField!]}</strong> hasta dejarla sin flecha.</>
          )}
        </p>
        <label className="flex items-center gap-2 text-sdm-sm" style={{ color: 'var(--muted)', cursor: 'pointer' }}>
          <input type="checkbox" checked={showInactive} onChange={e => setShowInactive(e.target.checked)} />
          Mostrar pausadas
        </label>
      </div>

      {falloLectura && <AvisoLectura lista="de propiedades" que="propiedades" hayDatos={items.length > 0} onReintentar={load} />}

      {/* LA `key` REMONTA EL FORMULARIO AL CAMBIAR DE PROPIEDAD. El editor de
          descripción y el mapa toman su valor solo al montarse: sin remontar,
          pasar de una propiedad a otra dejaba en pantalla el texto de la
          primera, y al escribir ahí se guardaba en la segunda. `apertura` hace
          lo mismo al volver a pulsar «Editar» sobre la que ya está abierta,
          donde el id no cambia pero los datos se acaban de releer. */}
      {editing && <FormularioPropiedad key={`${editing.id ?? 'nueva'}-${apertura}`} editing={editing} form={form} items={items} />}

      <TablaPropiedades
        displayItems={displayItems} indiceEnDragged={indiceEnDragged} arrastreActivo={arrastreActivo}
        arrastrando={arrastrando} filaProps={filaProps} manijaProps={manijaProps}
        sortField={sortField} sortDir={sortDir} toggleSort={toggleSort} falloLectura={falloLectura}
        toggleActivo={(p: Propiedad) => toggleActivo(p, reflejarActivo)} startEdit={startEdit} del={del}
      />

      {/* Solo aparece cuando el guardado SALIÓ BIEN: si falla, `save()` corta en
          `avisarError` y nunca llega a levantarlo. */}
      {guardadaOk && <DialogoGuardado onClose={() => { setGuardadaOk(false); botonNueva.current?.focus() }} />}
    </div>
  )
}
