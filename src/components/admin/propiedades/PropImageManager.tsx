// Galería de fotos del formulario de una propiedad. Las subidas apuntan a
// `/api/subir`, una Pages Function: en localhost no funcionan.

import { useState, useRef } from 'react'
import type { Dispatch, SetStateAction } from 'react'
import { Camera, Star, X } from 'lucide-react'
import { subirImagen } from '@/lib/subirImagen'
import { thumbUrl } from '@/lib/imagenes'
import { usePointerSort } from '@/components/admin/useDragSort'
import { intentarSubida, avisarSubidasFallidas } from '@/components/admin/avisosSubida'

// Máximo de fotos por propiedad. Es deliberado y estaba escrito cuatro veces a
// mano en este archivo; acá vive una sola vez. No hay otro tope en el camino:
// `subirImagen.ts` y `functions/api/subir.js` limitan el LADO de la imagen
// (1920 px), no cuántas se suben.
export const MAX_FOTOS = 20

// ─── PROP IMAGE MANAGER ───────────────────────────────────────────────────────
export function PropImageManager({
  imagenes, imagenPrincipal, onChange, onSubidas,
}: {
  imagenes: string[]
  imagenPrincipal: string
  onChange: (imagenes: string[], principal: string) => void
  // Solo las fotos nuevas: ver la nota de `onSubidos` en `DossierUploader`.
  onSubidas: (urls: string[], nombres: string[]) => void
}) {
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress]   = useState('')

  const compressImage = (file: File): Promise<Blob> =>
    new Promise((resolve) => {
      const img = new window.Image()
      const url = URL.createObjectURL(file)
      img.onload = () => {
        const MAX = 800
        let { width, height } = img
        if (width > MAX || height > MAX) {
          if (width > height) { height = Math.round(height * MAX / width); width = MAX }
          else { width = Math.round(width * MAX / height); height = MAX }
        }
        const canvas = document.createElement('canvas')
        canvas.width = width; canvas.height = height
        canvas.getContext('2d')!.drawImage(img, 0, 0, width, height)
        URL.revokeObjectURL(url)
        canvas.toBlob(b => resolve(b!), 'image/jpeg', 0.72)
      }
      img.src = url
    })

const upload = async (files: FileList) => {
    // El navegador no puede evitar que se seleccionen de más: <input type="file">
    // tiene `multiple` y `accept`, pero HTML no define ningún atributo de cantidad
    // máxima. Así que se avisa acá, ANTES de subir, y con el conteo real.
    //
    // Antes esto hacía `.slice(0, 20 - imagenes.length)` a secas: si elegías 25
    // con 0 cargadas, cinco se descartaban en silencio y quedabas creyendo que
    // habías subido 25.
    const cupo = MAX_FOTOS - imagenes.length
    const elegidas = Array.from(files)

    if (cupo <= 0) {
      alert(`Esta propiedad ya tiene las ${MAX_FOTOS} fotos. Elimina alguna antes de subir más.`)
      return
    }
    if (elegidas.length > cupo) {
      alert(
        `Seleccionaste ${elegidas.length} fotos y ${cupo === 1 ? 'queda 1 cupo' : `quedan ${cupo} cupos`}. ` +
        `${cupo === 1 ? 'Se subirá la primera' : `Se subirán las primeras ${cupo}`}. ` +
        `El máximo es ${MAX_FOTOS} por propiedad.`
      )
    }

    setUploading(true)
    const newUrls: string[] = []
    const nombres: string[] = []
    const fallos: string[] = []
    const list = elegidas.slice(0, cupo)
    for (let idx = 0; idx < list.length; idx++) {
      const file = list[idx]
      setProgress(`Subiendo ${idx + 1}/${list.length}…`)
      const r = await intentarSubida(file, onError => subirImagen(file, 'propiedades', undefined, onError))
      if (r.fallo === null) { newUrls.push(r.url); nombres.push(file.name) }
      else fallos.push(r.fallo)
    }
    setUploading(false)
    setProgress('')
    if (newUrls.length) onSubidas(newUrls, nombres)
    avisarSubidasFallidas(fallos)
  }

  const remove = (i: number) => {
    const next = imagenes.filter((_, idx) => idx !== i)
    const newPrincipal = imagenPrincipal === imagenes[i] ? (next[0] || '') : imagenPrincipal
    onChange(next, newPrincipal)
  }

  const setPrincipal = (url: string) => onChange(imagenes, url)

  // `imagenes` es controlada por el formulario, no hay estado local. El ref se
  // actualiza en el acto ademas de en el render: si dos movimientos del puntero
  // caen en el mismo frame, React los agrupa y sin esto el segundo partiria del
  // orden viejo y se comeria el primero.
  const actuales = useRef(imagenes)
  actuales.current = imagenes
  const aplicarOrden: Dispatch<SetStateAction<string[]>> = accion => {
    const next = typeof accion === 'function' ? accion(actuales.current) : accion
    actuales.current = next
    onChange(next, imagenPrincipal || next[0] || '')
  }

  // Sin trabajo al soltar: cada paso del reordenamiento en vivo ya paso por
  // onChange, que es como esta lista llega al formulario.
  const { arrastrando, filaProps, manijaProps } = usePointerSort(imagenes, aplicarOrden, () => {})

  return (
    <div>
      {imagenes.length > 0 && (
        <div className="text-sdm-sm" style={{ color: 'var(--navy-dark)', background: 'var(--sky-pale)', border: '1px solid var(--sky)', borderRadius: 4, padding: '8px 14px', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
          <Camera size={16} strokeWidth={2} style={{ flexShrink: 0 }} />
          <span>Haz clic en <strong>"Portada"</strong> debajo de la foto que quieres como imagen principal.</span>
        </div>
      )}
      {imagenes.length > 0 && (
        <div className="grid grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 mb-3">
          {imagenes.map((url, i) => (
            <div key={url + i}>
              <div
                {...filaProps(i)}
                style={{
                  opacity: arrastrando === i ? 0.45 : 1,
                  position: 'relative', aspectRatio: '4/3', borderRadius: 3,
                  overflow: 'hidden', cursor: 'grab',
                  border: url === imagenPrincipal ? '3px solid var(--green)' : '2px solid var(--border)',
                  boxShadow: url === imagenPrincipal ? '0 0 0 2px rgba(61,170,110,0.25)' : 'none',
                }}
              >
                <img src={thumbUrl(url)} alt="" loading="lazy" decoding="async" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                {url === imagenPrincipal && (
                  <div className="text-sdm-xs tracking-sdm-wide" style={{ position: 'absolute', top: 0, left: 0, right: 0, background: 'var(--green-dark)', color: '#fff', fontWeight: 700, textTransform: 'uppercase', textAlign: 'center', padding: '4px 0', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
                    <Star size={11} strokeWidth={2} />PORTADA
                  </div>
                )}
                <div {...manijaProps} style={{ ...manijaProps.style, position: 'absolute', bottom: 0, left: 0, background: 'rgba(0,0,0,0.45)', borderRadius: '0 3px 0 2px', padding: '8px 10px', display: 'flex' }}>
                  <svg width="7" height="10" viewBox="0 0 7 10" fill="white" opacity="0.7">
                    <circle cx="1.5" cy="1.5" r="1.2"/><circle cx="5.5" cy="1.5" r="1.2"/>
                    <circle cx="1.5" cy="5" r="1.2"/><circle cx="5.5" cy="5" r="1.2"/>
                    <circle cx="1.5" cy="8.5" r="1.2"/><circle cx="5.5" cy="8.5" r="1.2"/>
                  </svg>
                </div>
                <button className="text-sdm-sm"
                  onClick={() => remove(i)}
                  title="Eliminar foto"
                  style={{ position: 'absolute', top: 4, right: 4, background: 'rgba(226,75,74,0.9)', border: 'none', borderRadius: 2, color: '#fff', width: 22, height: 22, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'inherit' }}
                ><X aria-hidden="true" size={14} strokeWidth={2} /></button>
              </div>
              <button className={`text-sdm-xs tracking-sdm-wide ${url === imagenPrincipal ? 'bg-[var(--green-dark)] text-white' : 'bg-[var(--border)] text-[var(--muted)] hover:bg-[var(--sky)] hover:text-[var(--navy-dark)]'}`}
                onClick={() => setPrincipal(url)}
                style={{ width: '100%', marginTop: 4, padding: '5px 0', fontWeight: 600,
                  border: 'none', borderRadius: 2, cursor: 'pointer',
                  fontFamily: 'inherit', transition: 'all 0.15s',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}
              >
                {url === imagenPrincipal ? <><Star aria-hidden="true" size={11} strokeWidth={2} />Portada</> : 'Portada'}
              </button>
            </div>
          ))}
        </div>
      )}
      {/* Con el cupo lleno el botón desaparecía y no quedaba dicho por qué.
          Ahora en su lugar va el motivo. */}
      {imagenes.length >= MAX_FOTOS && (
        <p className="text-sdm-sm" style={{ color: 'var(--muted)' }}>
          Esta propiedad ya tiene las {MAX_FOTOS} fotos. Elimina alguna antes de subir más.
        </p>
      )}
      {imagenes.length < MAX_FOTOS && (
        <label className="text-sdm-xs tracking-sdm-wide" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, background: uploading ? 'var(--muted)' : 'var(--navy-dark)', color: '#fff', padding: '9px 20px', borderRadius: 2, cursor: uploading ? 'not-allowed' : 'pointer', fontWeight: 600, textTransform: 'uppercase' }}>
          {uploading ? (progress || 'Procesando…') : `+ Agregar fotos (${imagenes.length}/${MAX_FOTOS})`}
          <input type="file" accept="image/*" multiple style={{ display: 'none' }} disabled={uploading}
            onChange={e => {
              // `upload` copia la lista antes de su primer `await`, así que se
              // puede vaciar el selector: permite reintentar el mismo archivo.
              if (e.target.files?.length) void upload(e.target.files)
              e.target.value = ''
            }} />
        </label>
      )}
      <p className="text-sdm-sm" style={{ color: 'var(--muted)', marginTop: 8, lineHeight: 1.6 }}>
        Máximo {MAX_FOTOS} fotos · Arrastra para reordenar · <Star size={14} strokeWidth={2} style={{ display: 'inline', verticalAlign: '-0.2em' }} /> para elegir la imagen principal (borde verde) · <X size={14} strokeWidth={2} style={{ display: 'inline', verticalAlign: '-0.2em' }} /> para eliminar
      </p>
    </div>
  )
}
