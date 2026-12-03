// Pestaña "Legal" del admin — textos de paginas_legales.
//
// Extraída de AdminPage.tsx sin cambios de comportamiento: mismos estilos,
// mismas queries. Los emojis pasaron a iconos de lucide-react más tarde. La clave de pestaña sigue siendo 'legal' — el orden de las pestañas se
// persiste en localStorage y renombrarla borraría esa preferencia.

import { useState, useEffect } from 'react'

import { supabase } from '@/lib/supabase'
import { SaveBtn, Guardado } from '@/components/admin/acciones'
import { RichTextEditor } from '@/components/admin/RichTextEditor'
import { EsperaLectura } from '@/components/admin/AvisoLectura'

const LEGAL_PAGES: { slug: string; label: string; ruta: string }[] = [
  { slug: 'politica-de-privacidad',   label: 'Política de Privacidad',   ruta: '/politica-de-privacidad' },
  { slug: 'condiciones-del-servicio', label: 'Condiciones del Servicio', ruta: '/condiciones-del-servicio' },
  { slug: 'eliminacion-de-datos',     label: 'Eliminación de Datos',     ruta: '/eliminacion-de-datos' },
]

export default function PaginasLegales() {
  const [activeSlug, setActiveSlug] = useState(LEGAL_PAGES[0].slug)
  const active = LEGAL_PAGES.find(p => p.slug === activeSlug) || LEGAL_PAGES[0]

  const [contenido, setContenido] = useState('')
  // Cada lectura es una página y un intento. Hasta que haya una buena del pedido
  // actual no hay editor ni «Guardar»: se guardaría vacío, o con el texto de la
  // página anterior, encima de la elegida.
  const [intento, setIntento] = useState(0)
  const pedido = `${activeSlug}#${intento}`
  const [leido, setLeido] = useState({ pedido: '', fallo: false })
  const lectura = leido.pedido !== pedido ? 'cargando' : leido.fallo ? 'fallo' : 'lista'
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    // `vigente`: una respuesta que llega después de cambiar de página no es de esta.
    let vigente = true
    setSaved(false); setError(''); setLeido({ pedido: '', fallo: false })
    supabase.from('paginas_legales').select('contenido').eq('slug', activeSlug).maybeSingle()
      .then(({ data, error }) => {
        if (!vigente) return
        if (error) console.error('[No se pudo leer la página legal]', error)
        else setContenido(data?.contenido || '')
        setLeido({ pedido, fallo: !!error })
      })
    return () => { vigente = false }
  }, [activeSlug, pedido])

  const save = async () => {
    setSaving(true); setError(''); setSaved(false)
    const { error } = await supabase.from('paginas_legales').upsert(
      { slug: activeSlug, contenido, updated_at: new Date().toISOString() },
      { onConflict: 'slug' }
    )
    setSaving(false)
    if (error) { setError('Error al guardar: ' + error.message); return }
    setSaved(true)
    setTimeout(() => setSaved(false), 2500)
  }

  return (
    <div>
      <div className="flex flex-col items-start gap-3 mb-6 lg:flex-row lg:items-center lg:justify-between lg:gap-0">
        <h2 className="font-serif font-light text-sdm-display-sm" style={{ color: 'var(--navy-dark)' }}>Páginas Legales</h2>
        <div className="flex items-center gap-4">
          <Guardado visible={saved} />
          {lectura === 'lista' && <SaveBtn onClick={save} loading={saving} />}
        </div>
      </div>

      <div className="flex gap-2 mb-6">
        {LEGAL_PAGES.map(p => (
          <button key={p.slug} onClick={() => setActiveSlug(p.slug)}
            className="rounded-sm text-sdm-sm"
            style={{ padding: '9px 18px', fontWeight: 500, fontFamily: 'inherit', cursor: 'pointer',
              border: `1px solid ${activeSlug === p.slug ? 'var(--navy-dark)' : 'var(--border)'}`,
              background: activeSlug === p.slug ? 'var(--navy-dark)' : '#fff',
              color: activeSlug === p.slug ? '#fff' : 'var(--muted)' }}>
            {p.label}
          </button>
        ))}
      </div>

      {error && <p className="text-sdm-sm" style={{ color: 'var(--error)', marginBottom: 16 }}>{error}</p>}

      <div className="bg-white border border-[var(--border)] rounded-sm p-8">
        <p className="text-sdm-sm" style={{ color: 'var(--muted)', marginBottom: 20, lineHeight: 1.7 }}>
          Este texto se muestra públicamente en <code>{active.ruta}</code>. Usa los títulos (H2) para separar las secciones, igual que en el resto del sitio.
        </p>
        {lectura !== 'lista'
          ? <EsperaLectura fallo={lectura === 'fallo'} que={`el texto de ${active.label}`} porque="El editor no se muestra para no guardar encima de lo que está publicado." onReintentar={() => setIntento(n => n + 1)} />
          : <RichTextEditor key={activeSlug} value={contenido} onChange={setContenido} />}
      </div>
    </div>
  )
}
