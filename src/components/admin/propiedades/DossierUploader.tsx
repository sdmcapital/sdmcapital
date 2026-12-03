// Dossiers y fichas técnicas del formulario de una propiedad.

import { useState } from 'react'
import { File, Paperclip } from 'lucide-react'
import { subirArchivo } from '@/lib/subirImagen'
import { dossierFileName } from '@/lib/dossiers'
import { intentarSubida, avisarSubidasFallidas } from '@/components/admin/avisosSubida'
import type { DossierItem } from '@/types'

// ─── DOSSIER UPLOADER ────────────────────────────────────────────────────────
export function DossierUploader({ items, onChanged, onSubidos }: {
  items: DossierItem[]
  onChanged: (items: DossierItem[]) => void
  // Aparte de `onChanged` a propósito: una subida termina tarde, y `items` ya
  // puede ser viejo o de otra propiedad. Acá se entrega solo lo nuevo y el padre
  // lo suma a la lista vigente.
  onSubidos: (nuevos: DossierItem[], nombres: string[]) => void
}) {
  const [uploading, setUploading] = useState(false)

  const upload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target
    const files = Array.from(input.files ?? [])
    if (!files.length) return
    setUploading(true)
    const nuevos: DossierItem[] = []
    const nombres: string[] = []
    const fallos: string[] = []
    for (const file of files) {
      const r = await intentarSubida(file, onError => subirArchivo(file, 'dossiers', onError))
      if (r.fallo === null) { nuevos.push({ url: r.url }); nombres.push(file.name) }
      else fallos.push(r.fallo)
    }
    setUploading(false)
    input.value = ''
    if (nuevos.length) onSubidos(nuevos, nombres)
    avisarSubidasFallidas(fallos)
  }

  const remove = (url: string) => {
    const d = items.find(x => x.url === url)
    const nombre = d?.titulo?.trim() || dossierFileName(url) || 'este archivo'
    if (!confirm(`¿Eliminar «${nombre}»? El enlace deja de funcionar para quien lo tenga.`)) return
    onChanged(items.filter(d => d.url !== url))
  }

  const setTitulo = (url: string, titulo: string) => {
    onChanged(items.map(d => d.url === url ? { ...d, titulo } : d))
  }

  return (
    <div>
      {items.length > 0 && (
        <div className="flex flex-col gap-2 mb-3">
          {items.map((d, i) => (
            <div key={i} className="flex items-center gap-3 p-3 rounded-sm" style={{ background: 'var(--sky-pale)', border: '1px solid var(--sky)' }}>
              <File size={18} strokeWidth={2} style={{ flexShrink: 0 }} />
              <a className="text-sdm-sm" href={d.url} target="_blank" rel="noopener noreferrer"
                style={{ color: 'var(--muted)', textDecoration: 'none', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 160, flexShrink: 0 }}>
                {dossierFileName(d.url)}
              </a>
              {/* aria-label y no rótulo visible: la fila es
                  icono · archivo · título · Eliminar, y un rótulo la partiría.
                  Se nombra con el archivo para distinguir una fila de otra. */}
              <input className="text-sdm-sm"
                aria-label={`Título del dossier ${dossierFileName(d.url)}`}
                type="text"
                value={d.titulo || ''}
                placeholder="Título a mostrar (opcional)"
                onChange={e => setTitulo(d.url, e.target.value)}
                style={{ flex: 1, padding: '6px 10px', border: '1px solid var(--border-input-admin)', borderRadius: 2, background: '#fff', color: 'var(--ink)' }}
              />
              <button className="text-sdm-xs" onClick={() => remove(d.url)}
                style={{ color: 'var(--error)', background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'inherit', flexShrink: 0 }}>
                Eliminar
              </button>
            </div>
          ))}
        </div>
      )}
      <label className="text-sdm-xs tracking-sdm-wide" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, background: uploading ? 'var(--muted)' : 'var(--navy-dark)', color: '#fff', padding: '9px 18px', borderRadius: 2, cursor: uploading ? 'not-allowed' : 'pointer', fontWeight: 600, textTransform: 'uppercase' }}>
        {uploading ? 'Subiendo…' : <><Paperclip size={14} strokeWidth={2} />{`Agregar archivos (${items.length} subido${items.length !== 1 ? 's' : ''})`}</>}
        <input type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx" multiple style={{ display: 'none' }} disabled={uploading} onChange={upload} />
      </label>
      <p className="text-sdm-sm" style={{ color: 'var(--muted)', marginTop: 6 }}>PDF, Word, Excel. Puedes subir varios a la vez. Si dejas el título vacío, se muestra el nombre del archivo.</p>
    </div>
  )
}
