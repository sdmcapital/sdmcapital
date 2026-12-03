import { ExternalLink } from 'lucide-react'
import type { Propiedad } from '@/types'

// ─── Ver la ficha publicada ───────────────────────────────────────────────────
//
// Enlaza SIEMPRE por slug, nunca por id: el sitio redirige de UUID a slug, así
// que enlazar por id agrega un salto que no hace falta.
//
// TRES ESTADOS, y los tres importan:
//
//   · sin slug   → no se dibuja nada. El slug se calcula al GUARDAR
//     (`editing.slug || slugify(...)` en `save`), así que una propiedad que se
//     está creando todavía no lo tiene y el enlace apuntaría a la nada.
//
//   · pausada    → botón deshabilitado, con el motivo escrito. La ficha pública
//     NO existe para un visitante: el RLS restringe el SELECT anónimo a
//     `activo IS TRUE`. Comprobado con la clave anon: 0 filas con activo=false
//     y la consulta directa devuelve []. Llevar a «Propiedad no encontrada»
//     sería peor que no ofrecer el botón.
//
//     Se deshabilita y NO se oculta porque ocultarlo deja a quien vio el botón
//     en las otras filas preguntándose adónde se fue. `aria-disabled` en vez de
//     `disabled`: un botón `disabled` no recibe foco, y entonces la explicación
//     de por qué no se puede queda fuera del alcance del teclado — que es justo
//     a quien más le hace falta.
//
//   · publicada  → enlace normal a /propiedades/<slug>.
//
// El nombre accesible lleva el título de la propiedad y avisa de la pestaña
// nueva: en la lista hay uno de estos por fila y «Ver» a secas no distingue
// ninguno de otro.
export function VerPublicada({ prop, conTexto = false }: { prop: Partial<Propiedad>; conTexto?: boolean }) {
  if (!prop.slug) return null

  const titulo = prop.titulo || 'esta propiedad'
  const icono = <ExternalLink aria-hidden="true" size={15} strokeWidth={2} />
  // Sus vecinos —Editar, Eliminar— son texto y traen caja de sobra; este en la
  // lista es solo el icono y se quedaba en 15×15. `min-w` le da cuerpo sin
  // mover nada: 44 en móvil y 24 en escritorio, que es el mínimo de 2.5.8.
  //
  // No se usa `.area-44` a propósito: su `::after` mide 44 centrados, y con los
  // 12px de separación que hay en lg se metería ~2,5px por debajo de «Editar».
  // El área invisible robaría clics del botón vecino, que es exactamente el
  // problema que ya documentó `.area-44--arriba`.
  const clases = conTexto
    ? 'text-sdm-sm min-h-[44px] px-1 inline-flex items-center gap-1.5 lg:min-h-0 lg:px-0'
    : 'text-sdm-sm min-h-[44px] min-w-[44px] px-1 inline-flex items-center justify-center gap-1.5 lg:min-h-[24px] lg:min-w-[24px] lg:px-0'
  const base = {
    background: 'none', border: 'none', fontFamily: 'inherit',
    fontWeight: 500, whiteSpace: 'nowrap' as const, textDecoration: 'none',
  }

  if (prop.activo === false) {
    return (
      <button
        type="button"
        className={clases}
        aria-disabled="true"
        title="Esta propiedad está pausada, así que no aparece en el sitio. Actívala para poder verla publicada."
        aria-label={`Ver ficha publicada de ${titulo}: no disponible porque la propiedad está pausada`}
        onClick={e => { e.preventDefault(); e.stopPropagation() }}
        onMouseDown={e => e.stopPropagation()}
        style={{ ...base, color: 'var(--muted)', cursor: 'not-allowed' }}
      >
        {icono}{conTexto && 'Ver publicada'}
      </button>
    )
  }

  return (
    <a
      href={`/propiedades/${prop.slug}`}
      target="_blank"
      rel="noopener noreferrer"
      className={clases}
      aria-label={`Ver ficha publicada de ${titulo} (se abre en una pestaña nueva)`}
      onClick={e => e.stopPropagation()}
      onMouseDown={e => e.stopPropagation()}
      style={{ ...base, color: 'var(--navy)', cursor: 'pointer' }}
    >
      {icono}{conTexto && 'Ver publicada'}
    </a>
  )
}
