import { useEffect, useState } from 'react'
import { ImageOff } from 'lucide-react'
import { claveOg } from '@/lib/og-propiedades.js'

// Aviso discreto: la portada no tiene su versión Open Graph (1200×630) en R2. Sin ella, el enlace de la
// propiedad pegado en WhatsApp o Facebook puede salir sin imagen (WhatsApp descarta las de más de ~300 KB).
// Las fotos subidas desde el panel la generan solas (`subirImagen.ts`): esto cubre las que ya existían y las
// que se subieron por otra vía. NO bloquea nada.
//
// Se comprueba con un <img> y no con `fetch`: el bucket no manda CORS, así que un HEAD desde el panel no
// dejaría leer el estado, mientras que un <img> carga (o falla) sin CORS.
export function AvisoOg({ portada }: { portada?: string }) {
  const [estado, setEstado] = useState<'comprobando' | 'ok' | 'falta'>('comprobando')
  const clave = portada ? claveOg(portada) : ''
  useEffect(() => {
    if (!clave) return
    let vivo = true
    setEstado('comprobando')
    const img = new Image()
    img.onload = () => { if (vivo) setEstado('ok') }
    img.onerror = () => { if (vivo) setEstado('falta') }
    img.src = `https://imagenes.sdmcapital.cl/${clave}`
    return () => { vivo = false; img.onload = null; img.onerror = null }
  }, [clave])
  if (!clave || estado !== 'falta') return null
  return (
    <div role="status" className="text-sdm-sm" style={{ display: 'flex', gap: 8, alignItems: 'flex-start', marginTop: 10, padding: '10px 14px', background: 'var(--off)', borderLeft: '3px solid var(--muted)', color: 'var(--navy-dark)' }}>
      <ImageOff aria-hidden="true" size={16} strokeWidth={1.75} style={{ flexShrink: 0, marginTop: 2 }} />
      <span>
        Falta la imagen de vista previa de esta portada (<code>{clave}</code>): al compartir el enlace en WhatsApp o Facebook puede salir sin foto.
        Sube la portada de nuevo, o corre <code>python3 scripts/generar-og-imagenes.py</code>.
      </span>
    </div>
  )
}
