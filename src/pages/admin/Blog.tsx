import { Plus } from 'lucide-react'
// Pestaña "Blog" del admin — CRUD de blog_posts.
//
// Extraída de AdminPage.tsx sin cambios: mismo markup, mismos estilos, mismas
// queries. La clave de pestaña sigue siendo 'blog' — el orden de las pestañas se
// persiste en localStorage y renombrarla borraría esa preferencia.

import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { avisarError, avisarSinFilas } from '@/lib/errores'
import type { BlogPost } from '@/types'
import { Field, FieldGroup, Inp, Txa, Chk } from '@/components/admin/campos'
import { SaveBtn, Badge, Guardado, useGuardado } from '@/components/admin/acciones'
import { ImageUploader } from '@/components/admin/ImageUploader'
import { RichTextEditor } from '@/components/admin/RichTextEditor'
import { useFormularioConSubidas } from '@/components/admin/avisosSubida'
import { AvisoLectura } from '@/components/admin/AvisoLectura'

export default function Blog() {
  const [posts, setPosts]     = useState<BlogPost[]>([])
  const [guardado, avisarGuardado] = useGuardado()
  const { editing, setEditing, abrir, cerrar, recibirSubida, sigueAbierto, clave } =
    useFormularioConSubidas<Partial<BlogPost>>(p => p.titulo?.trim() || 'el artículo sin título')
  const [saving, setSaving]   = useState(false)

  const [falloLectura, setFalloLectura] = useState(false)
  const load = () => supabase.from('blog_posts').select('*').order('created_at', { ascending: false })
    .then(({ data, error }) => {
      if (error) console.error('[No se pudo leer la lista de artículos]', error)
      else setPosts(data || [])
      setFalloLectura(!!error)
    })
  useEffect(() => { load() }, [])

  const del = async (id: string) => {
    const nombre = posts.find(p => p.id === id)?.titulo?.trim() || 'este artículo'
    if (!confirm(`¿Eliminar «${nombre}»? La URL deja de funcionar. No se puede deshacer.`)) return
    const { error } = await supabase.from('blog_posts').delete().eq('id', id)
    if (avisarError('No se pudo eliminar el artículo', error)) return
    load()
  }

  const makeSlug = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')

  const save = async () => {
    if (!editing) return
    setSaving(true)
    const { data, error } = editing.id
      ? await supabase.from('blog_posts').update(editing).eq('id', editing.id).select('id')
      : await supabase.from('blog_posts').insert([{ ...editing, publicado: editing.publicado || false, destacado: editing.destacado || false }])
    setSaving(false)
    if (avisarError('No se pudo guardar el artículo', error)) return
    if (editing.id && !data?.length) {
      avisarSinFilas('No se pudo guardar el artículo', 'No se guardó ningún cambio: puede que el artículo se haya eliminado o que tu sesión ya no tenga permiso. Lo que escribiste sigue en el formulario.')
      return
    }
    avisarGuardado()
    cerrar(); load()
  }

  return (
    <div>
      <div className="flex flex-col items-start gap-3 mb-8 lg:flex-row lg:items-center lg:justify-between lg:gap-0">
        <div className="flex items-center gap-4"><h2 className="font-serif font-light text-sdm-display-sm" style={{ color: 'var(--navy-dark)' }}>Blog</h2><Guardado visible={guardado} /></div>
        <button className="btn-green" onClick={() => abrir({ titulo: '', slug: '', resumen: '', contenido: '', autor_nombre: 'Equipo SDM Capital', categoria: 'Mercado', publicado: false, destacado: false })}><Plus aria-hidden="true" size={15} strokeWidth={2} /> Nuevo artículo</button>
      </div>

      {falloLectura && <AvisoLectura lista="de artículos" que="artículos" hayDatos={posts.length > 0} onReintentar={load} />}

      {/* LA `key` REMONTA EL FORMULARIO AL CAMBIAR DE ARTÍCULO. El editor toma su
          texto solo al montarse: sin remontar, pasar de un artículo a otro dejaba
          en pantalla el del primero, y al escribir ahí se guardaba en el segundo. */}
      {editing && (
        <div key={clave} className="bg-white border border-[var(--border)] p-8 mb-10 rounded-sm">
          <h3 className="font-serif font-light mb-6 text-sdm-2xl" style={{ color: 'var(--navy-dark)' }}>{editing.id ? 'Editar artículo' : 'Nuevo artículo'}</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
            <Field label="Título"><Inp value={editing.titulo || ''} onChange={v => setEditing(p => ({ ...p, titulo: v, slug: p?.id ? p.slug : makeSlug(v) }))} /></Field>
            <Field label="Slug (URL)"><Inp value={editing.slug || ''} onChange={v => setEditing(p => ({ ...p, slug: v }))} /></Field>
            <Field label="Categoría"><Inp value={editing.categoria || ''} onChange={v => setEditing(p => ({ ...p, categoria: v }))} /></Field>
            <Field label="Autor"><Inp value={editing.autor_nombre || ''} onChange={v => setEditing(p => ({ ...p, autor_nombre: v }))} /></Field>
          </div>
          <div className="mb-6">
            <FieldGroup label="Imagen de portada">
              <ImageUploader currentUrl={editing.imagen_portada} folder="blog"
                onUploaded={url => recibirSubida('La imagen de portada que se estaba subiendo.', p => ({ ...p, imagen_portada: url }))} />
            </FieldGroup>
          </div>
          <div className="mb-4">
            <Field label="Resumen"><Txa rows={2} value={editing.resumen || ''} onChange={v => setEditing(p => ({ ...p, resumen: v }))} /></Field>
          </div>

          {/* ─── RICH TEXT EDITOR ─── */}
          <div className="mb-6">
            <FieldGroup label="Contenido completo">
              <RichTextEditor
                value={editing.contenido || ''}
                onChange={v => { if (sigueAbierto()) setEditing(p => ({ ...p, contenido: v })) }}
              />
            </FieldGroup>
          </div>

          <div className="flex gap-6 mt-4 mb-6">
            <Chk label="Publicado" checked={!!editing.publicado} onChange={v => setEditing(p => ({ ...p, publicado: v }))} />
            <Chk label="Destacado" checked={!!editing.destacado} onChange={v => setEditing(p => ({ ...p, destacado: v }))} />
          </div>
          <div className="flex gap-3">
            <SaveBtn onClick={save} loading={saving} />
            <button onClick={cerrar} className="btn-primary" style={{ background: 'var(--muted)' }}>Cancelar</button>
          </div>
        </div>
      )}

      {/* Un solo arbol de markup. Debajo de lg la tabla pasa a bloques y cada
          <tr> a flex-wrap, asi sus <td> se vuelven flex items que se pueden
          reordenar y dimensionar sin envolverlos en nada. De lg para arriba
          vuelve a ser table-row / table-cell, identica a como estaba. */}
      <div className="lg:overflow-x-auto">
        <table className="w-full border-collapse block lg:table">
          <thead className="hidden lg:table-header-group"><tr style={{ borderBottom: '1px solid var(--border)' }}>{['Título','Categoría','Autor','Estado','Acciones'].map(h => <th key={h} className="text-left pb-3 pr-6 text-sdm-xs tracking-sdm-wide" style={{ textTransform: 'uppercase', color: 'var(--muted)', fontWeight: 400 }}>{h}</th>)}</tr></thead>
          <tbody className="block lg:table-row-group">
            {posts.map(p => (
              <tr key={p.id} className="flex flex-wrap items-center gap-y-2 rounded-sm border border-[var(--border)] bg-white p-4 mb-3 lg:table-row lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0 lg:mb-0" style={{ borderBottom: '1px solid var(--border)' }}>
                <td className="block w-full order-1 lg:table-cell lg:w-auto lg:py-4 lg:pr-6"><div className="text-sdm-base" style={{ fontWeight: 500 }}>{p.titulo}</div><div className="text-sdm-xs opacity-70 lg:text-sdm-sm lg:opacity-100" style={{ color: 'var(--muted)' }}>{p.slug}</div></td>
                <td className="order-3 text-sdm-sm lg:table-cell lg:py-4 lg:pr-6" style={{ color: 'var(--muted)' }}>{p.categoria}</td>
                <td className="order-4 text-sdm-sm lg:table-cell lg:py-4 lg:pr-6" style={{ color: 'var(--muted)' }}><span className="lg:hidden" aria-hidden> · </span>{p.autor_nombre}</td>
                <td className="block w-full order-2 lg:table-cell lg:w-auto lg:py-4 lg:pr-6"><Badge label={p.publicado ? 'Publicado' : 'Borrador'} color={p.publicado ? 'var(--green)' : 'var(--muted)'} /></td>
                <td className="block w-full order-5 mt-3 pt-3 border-t border-[var(--border)] lg:table-cell lg:w-auto lg:mt-0 lg:pt-0 lg:border-t-0 lg:py-4"><div className="flex justify-end gap-6 lg:justify-start lg:gap-3"><button className="text-sdm-sm min-h-[44px] px-2 lg:min-h-0 lg:px-0" onClick={() => abrir(p)} style={{ color: 'var(--navy)', cursor: 'pointer', background: 'none', border: 'none', fontFamily: 'inherit', fontWeight: 500 }}>Editar</button><button className="text-sdm-sm min-h-[44px] px-2 lg:min-h-0 lg:px-0" onClick={() => del(p.id)} style={{ color: 'var(--error)', cursor: 'pointer', background: 'none', border: 'none', fontFamily: 'inherit' }}>Eliminar</button></div></td>
              </tr>
            ))}
            {posts.length === 0 && <tr className="block lg:table-row"><td colSpan={5} className="block py-12 text-center text-sdm-base lg:table-cell" style={{ color: 'var(--muted)', fontStyle: 'italic' }}>{falloLectura ? 'La lista no se pudo cargar.' : 'Todavía no hay artículos.'}</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  )
}
