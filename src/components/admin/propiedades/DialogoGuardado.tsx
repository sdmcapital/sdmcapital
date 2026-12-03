import { useId, useRef } from 'react'
import { CheckCircle2 } from 'lucide-react'
import { useDialogoModal } from '@/hooks/useDialogoModal'
import { useBloquearScroll } from '@/hooks/useBloquearScroll'

// Confirmación de guardado, SOLO para propiedades.
//
// Los otros trece paneles siguen con la píldora «Guardado correctamente», que se
// va sola a los 2500 ms. Acá se pidió un diálogo que haya que aceptar: una
// propiedad es la ficha que sale publicada, y confirmar que se guardó vale más
// que no interrumpir.
//
// Diálogo propio y no `alert()`: el nativo no se puede estilar, no respeta el
// sistema y en algunos navegadores bloquea el hilo. Usa el mismo par de hooks
// que los cinco modales del sitio — `useDialogoModal` da Escape, foco atrapado y
// foco devuelto al disparador; `useBloquearScroll` evita que el fondo se mueva y
// devuelve la posición al cerrar.
export function DialogoGuardado({ onClose }: { onClose: () => void }) {
  const caja = useRef<HTMLDivElement>(null)
  const tituloId = useId()
  useDialogoModal(true, caja, onClose)
  useBloquearScroll(true)

  return (
    <div role="dialog" aria-modal="true" aria-labelledby={tituloId}
      onClick={onClose}
      style={{ position: 'fixed', inset: 0, background: 'rgba(15,37,53,0.72)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div ref={caja} tabIndex={-1} onClick={e => e.stopPropagation()}
        style={{ background: '#fff', borderRadius: 4, padding: '36px 32px', maxWidth: 380, width: '100%', textAlign: 'center', boxShadow: '0 12px 40px rgba(15,37,53,0.22)' }}>
        <CheckCircle2 aria-hidden="true" size={44} strokeWidth={1.5} style={{ color: 'var(--green-dark)', margin: '0 auto 16px' }} />
        <h2 id={tituloId} className="font-serif font-light text-sdm-2xl" style={{ color: 'var(--navy-dark)', marginBottom: 8 }}>
          Excelente
        </h2>
        <p className="text-sdm-base" style={{ color: 'var(--muted)', marginBottom: 28, lineHeight: 1.6 }}>
          Propiedad guardada con éxito.
        </p>
        {/* `autoFocus` para que Enter cierre sin buscar nada, y 44px de alto. */}
        <button autoFocus onClick={onClose} className="btn-primary"
          style={{ minHeight: 44, minWidth: 120, justifyContent: 'center' }}>
          OK
        </button>
      </div>
    </div>
  )
}
