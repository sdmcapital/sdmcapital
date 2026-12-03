// Reordenamiento por arrastre para las listas del admin.
//
// Lo usan los paneles Propiedades, Equipo y Asociados a través de `useDragSort`,
// y el sidebar de AdminPage a través de `usePointerSort` — el sidebar guarda su
// orden en localStorage y no lo sincroniza desde props, así que usa solo la
// mecánica y se salta el estado.
//
// Va en src/components/admin/ y no en src/hooks/ a propósito: src/hooks/ es
// zona compartida entre sesiones y esto es exclusivo del admin.
//
// ─── POR QUÉ POINTER EVENTS Y NO LA API HTML5 ────────────────────────────────
// Antes esto usaba `draggable` + onDragStart/onDragEnter/onDragEnd. Esa API no
// dispara desde eventos táctiles ni en iOS ni en Android: en el teléfono el
// arrastre sencillamente no existía, y por eso la manija estaba escondida
// debajo de lg. Pointer Events unifica ratón, dedo y lápiz en una sola API.
//
// Lo único que se pierde en el cambio es el fantasma semitransparente que
// dibujaba el navegador solo. Se reemplaza reordenando la lista en vivo durante
// el arrastre, que además muestra el resultado antes de soltar.

import { useState, useEffect, useRef, useId } from 'react'
import type { Dispatch, SetStateAction, CSSProperties, PointerEvent as EventoPuntero, MouseEvent as EventoRaton, DragEvent as EventoArrastre } from 'react'

type Oyente = [string, (e: PointerEvent) => void]

// Píxeles a recorrer antes de que esto cuente como arrastre. Sin umbral, el
// temblor de uno o dos píxeles que trae cualquier toque con el dedo bastaría
// para reordenar la lista al tocar la manija.
const UMBRAL = 6

export function usePointerSort<T>(
  items: T[],
  setItems: Dispatch<SetStateAction<T[]>>,
  alSoltar: (items: T[]) => void,
) {
  const zona = useId()
  const [arrastrando, setArrastrando] = useState<number | null>(null)

  const desde = useRef<number | null>(null)
  const origen = useRef<{ x: number; y: number } | null>(null)
  const activo = useRef(false)
  const movio = useRef(false)
  const tragarClick = useRef(false)
  const oyentes = useRef<Oyente[] | null>(null)
  const seleccionPrevia = useRef('')

  // El commit final sale de este ref y no de la clausura: durante el arrastre la
  // lista se reordena en vivo, así que al soltar hace falta el orden que quedó,
  // no el que había cuando se creó el handler.
  const ultimo = useRef(items)
  ultimo.current = items

  // Lo mismo con la función de guardado: los consumidores la pasan como arrow
  // inline, así que cambia de identidad en cada render. Los oyentes de window se
  // instalan una sola vez por arrastre y sobreviven a esos renders.
  const guardar = useRef(alSoltar)
  guardar.current = alSoltar

  // Con setPointerCapture todos los eventos siguen apuntando a la fila donde
  // empezó el arrastre, así que la fila de destino hay que buscarla por
  // coordenadas. La zona evita que dos listas de la misma pantalla se pisen.
  const indiceEn = (x: number, y: number) => {
    const fila = document.elementFromPoint(x, y)?.closest(`[data-orden-zona="${CSS.escape(zona)}"]`)
    const n = fila?.getAttribute('data-orden-idx')
    return n == null ? null : Number(n)
  }

  const soltarOyentes = () => {
    oyentes.current?.forEach(([tipo, fn]) => window.removeEventListener(tipo, fn as EventListener))
    oyentes.current = null
  }

  const limpiar = () => {
    soltarOyentes()
    if (activo.current) document.body.style.userSelect = seleccionPrevia.current
    desde.current = null; origen.current = null
    activo.current = false; movio.current = false
    setArrastrando(null)
  }

  useEffect(() => soltarOyentes, [])

  // El arrastre se sigue y se termina desde `window`, no desde la fila.
  //
  // Medido: si el `pointerup` dependiera de caer sobre una fila, soltar fuera de
  // la lista dejaba el reordenamiento hecho EN PANTALLA pero sin guardar — y el
  // commit salía después, pegado a un toque cualquiera y sin relación con él.
  // En una grilla de miniaturas de tres columnas soltar fuera es facilísimo, y
  // ahí el orden de las fotos es dato, no presentación. `setPointerCapture` no
  // alcanza para cubrirlo: si React desmonta la fila que capturó —le pasa a
  // cualquier lista con el índice dentro de la `key`— la captura se va con ella.
  const montarOyentes = () => {
    const mover = (e: PointerEvent) => {
      if (desde.current === null || origen.current === null) return

      if (!activo.current) {
        if (Math.hypot(e.clientX - origen.current.x, e.clientY - origen.current.y) < UMBRAL) return
        activo.current = true
        // Con el ratón, arrastrar por encima de las filas inicia una selección
        // de texto que compite con el reordenamiento: medido, un arrastre de
        // dos posiciones terminaba moviendo la fila equivocada. Se suprime solo
        // mientras dura el arrastre, y no con `user-select: none` fijo en la
        // fila, porque estas listas llevan campos de texto adentro y ahí el
        // usuario sí tiene que poder seleccionar.
        seleccionPrevia.current = document.body.style.userSelect
        document.body.style.userSelect = 'none'
        setArrastrando(desde.current)
      }

      const destino = indiceEn(e.clientX, e.clientY)
      if (destino === null || destino === desde.current) return

      const previo = desde.current
      desde.current = destino
      movio.current = true
      setArrastrando(destino)
      setItems(antes => {
        const next = [...antes]
        next.splice(destino, 0, next.splice(previo, 1)[0])
        return next
      })
    }

    const soltar = () => {
      const hubo = activo.current && movio.current
      // Se traga el click si hubo arrastre de verdad, aunque no haya cambiado
      // nada de orden: soltar sobre la posición de origen tampoco debería
      // contar como click.
      tragarClick.current = activo.current
      limpiar()
      if (hubo) guardar.current(ultimo.current)
    }

    const cancelar = () => { tragarClick.current = false; limpiar() }

    oyentes.current = [['pointermove', mover], ['pointerup', soltar], ['pointercancel', cancelar]]
    oyentes.current.forEach(([tipo, fn]) => window.addEventListener(tipo, fn as EventListener))
  }

  const filaProps = (i: number) => ({
    'data-orden-zona': zona,
    'data-orden-idx': i,

    onPointerDown: (e: EventoPuntero<HTMLElement>) => {
      // Zonas que no inician arrastre: botones de acción, toggles. Con la API
      // HTML5 esto se conseguía con `draggable={false}` sobre la celda; con
      // Pointer Events ese atributo no tiene ningún efecto y hace falta el
      // descarte explícito.
      if ((e.target as Element).closest('[data-orden-quieto]')) return

      // Con ratón se arrastra desde cualquier parte de la fila, igual que con la
      // API HTML5 que había antes: es la interacción que hoy se usa y no se
      // degrada. Con el dedo, solo desde la manija — si se pudiera arrastrar
      // desde cualquier parte no quedaría forma de scrollear la lista.
      if (e.pointerType === 'mouse') { if (e.button !== 0) return }
      else if (!(e.target as Element).closest('[data-orden-manija]')) return

      soltarOyentes()
      desde.current = i
      origen.current = { x: e.clientX, y: e.clientY }
      activo.current = false
      movio.current = false
      montarOyentes()
    },

    // EL ARRASTRE NATIVO TIENE QUE MORIR ACÁ, O SE COME AL NUESTRO.
    //
    // `<img>` y `<a>` son arrastrables por defecto en HTML. Al presionar sobre
    // una miniatura y mover, el navegador arranca SU arrastre y deja de
    // entregar eventos de puntero: medido, llegaba un solo `pointermove` y
    // ningún `pointerup`. El hook se quedaba esperando para siempre y la lista
    // no se reordenaba nunca.
    //
    // Con la API HTML5 esto no pasaba porque el arrastre nativo ERA el
    // mecanismo. Al migrar a Pointer Events se quitó el `draggable` de la fila
    // y quedaron adentro los elementos que lo traen de fábrica.
    //
    // Va acá y no como `draggable={false}` en cada `<img>`: son siete listas, y
    // la octava que alguien agregue mañana volvería a nacer rota. `dragstart`
    // burbujea, así que cancelarlo en la fila cubre todo lo que tenga adentro.
    onDragStart: (e: EventoArrastre<HTMLElement>) => { e.preventDefault() },

    // Después de un arrastre el navegador manda igual un click, y en el sidebar
    // eso cambiaría de pestaña justo al terminar de ordenar. La API HTML5 se lo
    // tragaba sola; con Pointer Events hay que hacerlo a mano.
    onClickCapture: (e: EventoRaton) => {
      if (!tragarClick.current) return
      tragarClick.current = false
      e.preventDefault(); e.stopPropagation()
    },
  })

  // `touchAction: 'none'` solo acá y no en la fila entera: le dice al navegador
  // que un gesto que empieza sobre la manija no es un scroll. En el resto de la
  // fila el scroll sigue siendo del navegador, que es lo que queremos.
  const manijaProps = {
    'data-orden-manija': '',
    style: { touchAction: 'none', cursor: 'grab' } as CSSProperties,
  }

  return { arrastrando, filaProps, manijaProps }
}

// Filas frescas en el orden local: las que ya no vienen se sacan y las nuevas van
// al final.
function conOrdenLocal<T extends { id: string }>(locales: T[], frescas: T[]): T[] {
  const porId = new Map(frescas.map(f => [f.id, f]))
  const vistas = new Set(locales.map(l => l.id))
  return [...locales.flatMap(l => porId.get(l.id) ?? []), ...frescas.filter(f => !vistas.has(f.id))]
}

export function useDragSort<T extends { id: string }>(initialItems: T[], onReorder: (items: T[]) => void) {
  const [items, setItems] = useState<T[]>(initialItems)

  // La copia local se rehace cada vez que el padre entrega un array nuevo, o
  // sea cada vez que su estado cambia: al recargar de la base, al pausar, al
  // borrar. Antes solo se rehacía si cambiaban los ids, `activo` o `estado`,
  // así que después de editar un título o un precio la lista seguía con la fila
  // vieja, «Editar» abría esa fila y el guardado siguiente revertía el anterior.
  //
  // REQUISITO PARA QUIEN LO USE: `initialItems` tiene que ser estable entre
  // renders (un `useState` o un `useMemo`). Un array construido en el render
  // —`items.filter(...)` escrito en la llamada— haría correr el efecto en cada
  // pasada: pisaría el orden recién arrastrado y no pararía de re-renderizar.
  // Hoy lo usan Propiedades, Equipo y Asociados, y los tres pasan su estado.
  //
  // CON EL PUNTERO ARRASTRANDO NO SE TOMA EL ORDEN DEL PADRE, SOLO SUS DATOS. Una
  // recarga que llega en mitad del arrastre devolvería las filas a su sitio, y
  // como el hook sigue moviendo por índice, el paso siguiente movería otra fila.
  const enArrastre = useRef(false)
  useEffect(() => {
    const arrastra = enArrastre.current
    setItems(locales => arrastra ? conOrdenLocal(locales, initialItems) : initialItems)
  }, [initialItems])

  const { arrastrando, filaProps, manijaProps } = usePointerSort(items, setItems, onReorder)
  enArrastre.current = arrastrando !== null
  return { items, setItems, arrastrando, filaProps, manijaProps }
}
