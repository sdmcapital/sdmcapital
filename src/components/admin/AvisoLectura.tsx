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
