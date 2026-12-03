// Aviso de que una lista del admin no se pudo leer.
//
// Una lista vacía o vieja sin aviso se lee como «no hay nada» o «no se guardó».
// Va fijo sobre la lista y no como `alert`, que al cerrarlo dejaría la pantalla
// igual de engañosa. Quien lo use conserva lo que ya tenía en pantalla.

export function AvisoLectura({ lista, que, hayDatos, onReintentar }: {
  /** Qué lista, con artículo: «de propiedades», «del equipo». */
  lista: string
  /** Qué podría faltar: «propiedades», «miembros». */
  que: string
  hayDatos: boolean
  onReintentar: () => void
}) {
  return (
    <div role="alert" className="text-sdm-sm" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12, marginBottom: 16, padding: '10px 14px', background: 'var(--error-fondo)', border: '1px solid var(--error)', borderRadius: 4, color: 'var(--navy-dark)' }}>
      <span style={{ flex: '1 1 260px' }}>
        <strong>No se pudo cargar la lista {lista}.</strong>{' '}
        {hayDatos ? 'Lo que ves puede estar desactualizado.' : `Que aparezca vacía no significa que no haya ${que}.`}
      </span>
      <button type="button" className="btn-primary" onClick={onReintentar}>Reintentar</button>
    </div>
  )
}

/**
 * Ocupa el lugar de un formulario o de un documento mientras no se haya leído lo
 * que contiene. Dibujarlo vacío o con los textos de fábrica deja guardarlo (o
 * imprimirlo) encima de los datos reales.
 */
export function EsperaLectura({ fallo, que, porque, onReintentar }: {
  fallo: boolean
  /** Qué se está leyendo, con artículo: «los textos del sitio». */
  que: string
  /** Por qué no se muestra nada si falla. */
  porque: string
  onReintentar: () => void
}) {
  if (!fallo) return <p className="text-sdm-base" style={{ color: 'var(--muted)', fontStyle: 'italic', padding: '24px 0' }}>Cargando {que}…</p>
  return (
    <div role="alert" className="text-sdm-sm" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12, marginBottom: 16, padding: '10px 14px', background: 'var(--error-fondo)', border: '1px solid var(--error)', borderRadius: 4, color: 'var(--navy-dark)' }}>
      <span style={{ flex: '1 1 260px' }}>
        <strong>No se pudo cargar {que}.</strong>{' '}{porque}
      </span>
      <button type="button" className="btn-primary" onClick={onReintentar}>Reintentar</button>
    </div>
  )
}
