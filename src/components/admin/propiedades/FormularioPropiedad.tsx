// Formulario de alta y edición de una propiedad. Su estado vive en
// `useFormularioPropiedad`, en el panel: así sobrevive al remontaje por `key`.

import { ArrowDown, Briefcase, File, MapPin, Youtube } from 'lucide-react'
import { REGIONES, getComunas } from '@/data/comunas-chile'
import MapPicker from '@/components/ui/MapPicker'
import { Field, FieldGroup, Inp, Chk, Sel } from '@/components/admin/campos'
import { SaveBtn } from '@/components/admin/acciones'
import { RichTextEditor } from '@/components/admin/RichTextEditor'
import { AvisoOg } from '@/components/admin/propiedades/AvisoOg'
import { DossierUploader } from '@/components/admin/propiedades/DossierUploader'
import { MAX_FOTOS, PropImageManager } from '@/components/admin/propiedades/PropImageManager'
import { UnidadesEditor } from '@/components/admin/propiedades/UnidadesEditor'
import { VerPublicada } from '@/components/admin/propiedades/VerPublicada'
import type { FormularioDePropiedad } from '@/components/admin/propiedades/useFormularioPropiedad'
import type { Propiedad } from '@/types'

// ─── PROYECTOS NUEVOS — opciones ───────────────────────────────────────────────
const FECHA_ENTREGA_OPTIONS = [
  { value: '', label: 'Seleccionar...' },
  { value: '2026', label: '2026' },
  { value: '2027', label: '2027' },
  { value: '2028', label: '2028' },
  { value: '2029', label: '2029' },
  { value: '2030', label: '2030' },
]

const AVANCE_OBRA_OPTIONS = [
  { value: '', label: 'Seleccionar...' },
  ...Array.from({ length: 21 }, (_, i) => ({ value: String(i * 5), label: `${i * 5}%` })),
]

const SUBSIDIO_OPTIONS = [
  { value: 'DS49', label: 'DS49 — Fondo Solidario de Elección de Vivienda' },
  { value: 'DS1_T1', label: 'DS1 Tramo 1 — Sectores Medios' },
  { value: 'DS1_T2', label: 'DS1 Tramo 2 — Sectores Medios' },
  { value: 'DS1_T3', label: 'DS1 Tramo 3 — Sectores Medios' },
  { value: 'DS19', label: 'DS19 — Integración Social y Territorial' },
  { value: 'DS52', label: 'DS52 — Subsidio de Arriendo Regular' },
  { value: 'DS52_especial', label: 'DS52 Especial — Personas Mayores y Discapacidad' },
  { value: 'sitio_propio', label: 'Construcción en Sitio Propio (DS1/DS49)' },
  { value: 'pequenos_condominios', label: 'Pequeños Condominios — Densificación Predial' },
  { value: 'DS10', label: 'DS10 — Habitabilidad Rural' },
  { value: 'DS27_mejoramiento', label: 'DS27 — Mejoramiento de Vivienda (Hogar Mejor)' },
  { value: 'DS27_ampliacion', label: 'DS27 — Ampliación de Vivienda (Hogar Mejor)' },
  { value: 'DS27_eficiencia', label: 'DS27 — Eficiencia Energética (Paneles/Colectores)' },
  { value: 'DS27_termico', label: 'DS27 — Acondicionamiento Térmico' },
  { value: 'condominios_sociales', label: 'Reparación de Condominios Sociales' },
  { value: 'pavimentacion', label: 'Programa de Pavimentación Participativa' },
  { value: 'leasing', label: 'Leasing Habitacional' },
  { value: 'FOGAES', label: 'FOGAES — Garantía Estatal' },
  { value: 'subsidio_tasa', label: 'Subsidio a la Tasa de Interés' },
]

export function FormularioPropiedad({ editing, form, items }: {
  editing: Partial<Propiedad>
  form: FormularioDePropiedad
  /** La lista guardada, para el enlace a la ficha publicada. */
  items: Propiedad[]
}) {
  const {
    setEditing, saving, save, cerrarFormulario, activoEditado, direccionPendiente,
    formularioAbierto, destino, recibirSubida, recibirFotos,
  } = form

  return (
    /* `scrollMarginTop` CON EL TOKEN DEL ADMIN, no con el del sitio público.
        El `scrollIntoView` de más arriba alinea el borde de este formulario
        con el del viewport, y encima está el header del admin, que es
        `sticky` y mide `--admin-header-h` (80px). Sin esto, al abrir una
        propiedad para editarla el título del formulario quedaba tapado.

        NO se usa `--sdm-header-total`: ése vale 91px y describe el header
        PÚBLICO, que es `fixed` y tiene otra composición. Por eso la regla
        `scroll-padding-top` de `globals.css` está acotada a
        `html.ruta-publica` y el admin no la recibe.

        `--admin-header-h` lo declara `AdminPage` en su div raíz, así que la
        variable resuelve por herencia desde acá. */
    <div id="prop-edit-form" className="bg-white border border-[var(--border)] p-8 mb-10 rounded-sm"
      style={{ scrollMarginTop: 'var(--admin-header-h, 80px)' }}>
      {/* El enlace va junto al título del formulario: editando es cuando
          más se quiere comprobar cómo quedó. En una propiedad nueva no se
          dibuja —todavía no hay slug— y en una pausada sale deshabilitado
          con el motivo. Abre la versión GUARDADA, no lo que haya sin
          guardar en el formulario. */}
      <div className="flex items-center justify-between gap-6 mb-6 flex-wrap">
        <h3 className="font-serif font-light text-sdm-2xl" style={{ color: 'var(--navy-dark)' }}>{editing.id ? 'Editar propiedad' : 'Nueva propiedad'}</h3>
        {/* La fila GUARDADA, no `editing`, que es el borrador. El
            formulario trae su propio selector Activa/Pausada, y con el
            borrador el botón lo seguía en vivo: pasar a «Activa» sin
            guardar lo convertía en enlace hacia una ficha que la base
            todavía oculta — justo lo que el estado deshabilitado existe
            para evitar. Este botón abre lo PUBLICADO, así que lee lo
            publicado.

            El respaldo a `editing` cubre la propiedad nueva, que todavía no
            está en `items`; como tampoco tiene slug, sigue sin dibujarse. */}
        <VerPublicada prop={items.find(x => x.id === editing.id) ?? editing} conTexto />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
        <Field label="Título"><Inp value={editing.titulo || ''} onChange={v => setEditing(p => ({ ...p, titulo: v }))} /></Field>
        <Field label="Tipo">
          <Sel value={editing.tipo || 'casa'} onChange={v => setEditing(p => ({ ...p, tipo: v as Propiedad['tipo'] }))}
            options={[{value:'casa',label:'Casa'},{value:'departamento',label:'Departamento'},{value:'oficina',label:'Oficina'},{value:'parcela',label:'Parcela'},{value:'comercial',label:'Comercial'},{value:'hotel',label:'Hotel'},{value:'terreno',label:'Terreno'}]} />
        </Field>
        <Field label="Categoría">
          <Sel value={editing.categoria || 'usada'} onChange={v => {
            if (v === 'proyecto_nuevo') {
              setEditing(p => ({ ...p, categoria: v as Propiedad['categoria'], comision_porcentaje: 0 }))
            } else {
              setEditing(p => ({ ...p, categoria: v as Propiedad['categoria'] }))
            }
          }}
            options={[{value:'usada',label:'Propiedad Usada'},{value:'proyecto_nuevo',label:'Proyecto Nuevo'}]} />
        </Field>
        {/* «Estado» a secas y no «Estado de venta»: el selector incluye
            «En arriendo» y «Arrendada», así que el rótulo contradecía sus
            propias opciones y hacía parecer que arriendo y venta eran el
            mismo eje. No colisiona con «Estado de publicación», que va
            calificado justo al lado. */}
        <Field label="Estado">
          <Sel value={editing.estado || 'en_venta'} onChange={v => setEditing(p => ({ ...p, estado: v as Propiedad['estado'] }))}
            options={[{value:'en_venta',label:'En venta'},{value:'en_arriendo',label:'En arriendo'},{value:'vendida',label:'Vendida'},{value:'reservada',label:'Reservada'},{value:'arrendada',label:'Arrendada'}]} />
        </Field>
        <Field label="Estado de publicación">
          <Sel
            value={editing.activo === false ? 'false' : 'true'}
            onChange={v => { activoEditado.current = true; setEditing(p => ({ ...p, activo: v === 'true' })) }}
            options={[
              { value: 'true',  label: 'Activa — visible en el sitio' },
              { value: 'false', label: 'Inactiva — oculta del sitio' },
            ]}
          />
        </Field>
        <Field label="Región">
          <select
            value={editing.region || ''}
            onChange={e => setEditing(p => ({ ...p, region: e.target.value, comuna: '' }))}
            className="input-line w-full text-sdm-base"
            style={{ fontFamily: 'inherit', color: 'var(--ink)', background: '#fff', border: 'none', borderBottom: '1px solid var(--border-input)', padding: '6px 0', cursor: 'pointer' }}
          >
            <option value="">Seleccionar región...</option>
            {REGIONES.map(r => <option key={r} value={r}>{r}</option>)}
          </select>
        </Field>
        <Field label="Comuna">
          <select
            value={editing.comuna || ''}
            onChange={e => setEditing(p => ({ ...p, comuna: e.target.value }))}
            disabled={!editing.region}
            className="input-line w-full text-sdm-base"
            style={{ fontFamily: 'inherit', color: editing.region ? 'var(--ink)' : 'var(--muted)', background: '#fff', border: 'none', borderBottom: '1px solid var(--border-input)', padding: '6px 0', cursor: editing.region ? 'pointer' : 'not-allowed' , opacity: editing.region ? 1 : 0.5 }}
          >
            <option value="">{editing.region ? 'Seleccionar comuna...' : 'Primero elige una región'}</option>
            {getComunas(editing.region || '').map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </Field>
        <Field label="País"><Inp value={editing.pais || 'Chile'} onChange={v => setEditing(p => ({ ...p, pais: v }))} /></Field>
      </div>

      <div className="bg-[var(--off)]" style={{ borderRadius: 4, padding: '16px 20px', marginBottom: 20 }}>
        <div className="text-sdm-xs tracking-sdm-wide" style={{ fontWeight: 600, textTransform: 'uppercase', color: 'var(--navy-dark)', marginBottom: 14 }}>Precio</div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Field label="Precio UF"><Inp type="number" value={editing.precio_uf || ''} onChange={v => setEditing(p => ({ ...p, precio_uf: Number(v) }))} placeholder="Ej: 3500" /></Field>
          <Field label="Precio CLP"><Inp type="number" value={editing.precio_clp || ''} onChange={v => setEditing(p => ({ ...p, precio_clp: Number(v) }))} placeholder="Ej: 120000000" /></Field>
          <Field label="Precio USD"><Inp type="number" value={editing.precio_usd || ''} onChange={v => setEditing(p => ({ ...p, precio_usd: Number(v) }))} placeholder="Opcional" /></Field>
        </div>
        <div className="mt-4 flex gap-6 flex-wrap">
          <Chk label="Precio a consultar" checked={!!editing.a_consultar} onChange={v => setEditing(p => ({ ...p, a_consultar: v }))} />
          <Chk label={<><ArrowDown size={14} strokeWidth={2} />Baja de precio</>} checked={!!editing.baja_precio} onChange={v => setEditing(p => ({ ...p, baja_precio: v }))} />
        </div>
        {editing.baja_precio && (
          <div className="mt-4">
            <Field label="Precio anterior UF (aparece tachado)">
              <Inp type="number" value={editing.precio_anterior_uf || ''} onChange={v => setEditing(p => ({ ...p, precio_anterior_uf: Number(v) }))} placeholder="Ej: 4200" />
            </Field>
          </div>
        )}
      </div>

      <div className="bg-[var(--off)]" style={{ borderRadius: 4, padding: '16px 20px', marginBottom: 20 }}>
        <div className="text-sdm-xs tracking-sdm-wide" style={{ fontWeight: 600, textTransform: 'uppercase', color: 'var(--navy-dark)', marginBottom: 14 }}>Características</div>
        {/* `items-end`: los rótulos de esta fila envuelven a distinta
            cantidad de líneas según el ancho —«Superficie construida m²»
            ocupa tres líneas a 390px donde «Superficie total m²» ocupa dos—
            y sin esto los inputs quedaban a 16px de distancia. Pegando las
            celdas abajo comparten línea de base sea cual sea el alto del
            rótulo. */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6 items-end">
          <Field label="Dormitorios"><Inp type="number" value={editing.dormitorios || ''} onChange={v => setEditing(p => ({ ...p, dormitorios: Number(v) }))} /></Field>
          <Field label="Baños"><Inp type="number" value={editing.banos || ''} onChange={v => setEditing(p => ({ ...p, banos: Number(v) }))} /></Field>
          <Field label="Superficie total m²"><Inp type="number" value={editing.superficie_total || ''} onChange={v => setEditing(p => ({ ...p, superficie_total: Number(v) }))} /></Field>
          <Field label="Superficie construida m²"><Inp type="number" value={editing.superficie_util || ''} onChange={v => setEditing(p => ({ ...p, superficie_util: Number(v) }))} /></Field>
          <Field label="Estacionamientos"><Inp type="number" value={editing.estacionamientos || ''} onChange={v => setEditing(p => ({ ...p, estacionamientos: Number(v) }))} placeholder="0" /></Field>
          <Field label="Bodegas"><Inp type="number" value={editing.bodegas || ''} onChange={v => setEditing(p => ({ ...p, bodegas: Number(v) }))} placeholder="0" /></Field>
          <Field label="Año construcción"><Inp type="number" value={editing.ano_construccion || ''} onChange={v => setEditing(p => ({ ...p, ano_construccion: Number(v) }))} placeholder="Ej: 2018" /></Field>
          <Field label="Estado conservación">
            <Sel value={editing.estado_conservacion || ''}
              onChange={v => setEditing(p => ({ ...p, estado_conservacion: v as 'nuevo' | 'seminuevo' | '' }))}
              options={[{value:'',label:'No especificado'},{value:'nuevo',label:'Nuevo'},{value:'seminuevo',label:'Seminuevo'}]} />
          </Field>
        </div>
      </div>

      <div className="bg-[var(--off)]" style={{ borderRadius: 4, padding: '16px 20px', marginBottom: 20 }}>
        <div className="text-sdm-xs tracking-sdm-wide" style={{ fontWeight: 600, textTransform: 'uppercase', color: 'var(--navy-dark)', marginBottom: 14 }}>Unidades disponibles</div>
        <UnidadesEditor
          items={editing.unidades || []}
          onChanged={items => setEditing(p => ({ ...p, unidades: items }))}
        />
      </div>

      {editing.categoria === 'proyecto_nuevo' && (
        <div className="bg-[var(--off)]" style={{ borderRadius: 4, padding: '16px 20px', marginBottom: 20 }}>
          <div className="text-sdm-xs tracking-sdm-wide" style={{ fontWeight: 600, textTransform: 'uppercase', color: 'var(--navy-dark)', marginBottom: 14 }}>Información del Proyecto</div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Field label="Etapa de construcción">
              <Sel value={editing.etapa_construccion || ''}
                onChange={v => setEditing(p => ({ ...p, etapa_construccion: v as Propiedad['etapa_construccion'] }))}
                options={[
                  { value: '', label: 'Seleccionar...' },
                  { value: 'en_blanco', label: 'En Blanco' },
                  { value: 'en_verde', label: 'En Verde' },
                  { value: 'planos', label: 'En Planos' },
                  { value: 'inicio', label: 'Inicio de obras' },
                  { value: 'avanzado', label: 'Obra avanzada' },
                  { value: 'proxima_entrega', label: 'Próxima entrega' },
                  { value: 'entrega_inmediata', label: 'Entrega inmediata' },
                ]} />
            </Field>
            <Field label="Fecha estimada de entrega">
              <Sel value={editing.fecha_entrega || ''}
                onChange={v => setEditing(p => ({ ...p, fecha_entrega: v }))}
                options={FECHA_ENTREGA_OPTIONS} />
            </Field>
            <Field label="% Avance de obra">
              <Sel value={editing.avance_obra !== undefined && editing.avance_obra !== null ? String(editing.avance_obra) : ''}
                onChange={v => setEditing(p => ({ ...p, avance_obra: v === '' ? undefined : Number(v) }))}
                options={AVANCE_OBRA_OPTIONS} />
            </Field>
            <div className="md:col-span-2">
              <Field label="Subsidios aplicables">
                <div style={{ border: '1px solid var(--border)', borderRadius: 4, padding: '12px 16px', maxHeight: 220, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {SUBSIDIO_OPTIONS.map(opt => {
                    const selected = editing.subsidios || []
                    return (
                      <Chk key={opt.value} label={opt.label} checked={selected.includes(opt.value)}
                        onChange={checked => setEditing(p => {
                          const current = p?.subsidios || []
                          const next = checked ? [...current, opt.value] : current.filter(v => v !== opt.value)
                          return { ...p, subsidios: next }
                        })} />
                    )
                  })}
                </div>
              </Field>
            </div>
          </div>
        </div>
      )}

      <div className="bg-[var(--off)]" style={{ borderRadius: 4, padding: '16px 20px', marginBottom: 20 }}>
        <div className="text-sdm-xs tracking-sdm-wide" style={{ fontWeight: 600, textTransform: 'uppercase', color: 'var(--navy-dark)', marginBottom: 14, display: 'flex', alignItems: 'center', gap: 6 }}><MapPin size={14} strokeWidth={2} />Ubicación en mapa</div>
        <MapPicker
          address={editing.map_address || ''}
          pais={editing.pais || 'Chile'}
          lat={editing.map_lat}
          lng={editing.map_lng}
          // `null` y no `undefined`: lo borrado tiene que viajar en el UPDATE.
          onUpdate={({ address, lat, lng }) => setEditing(p => ({ ...p, map_address: address || null, map_lat: lat, map_lng: lng }))}
          onPendiente={pendiente => { direccionPendiente.current = pendiente }}
        />
      </div>

      <div className="bg-[var(--off)]" style={{ borderRadius: 4, padding: '16px 20px', marginBottom: 20 }}>
        <div className="text-sdm-xs tracking-sdm-wide" style={{ fontWeight: 600, textTransform: 'uppercase', color: 'var(--navy-dark)', marginBottom: 14, display: 'flex', alignItems: 'center', gap: 6 }}><Briefcase size={14} strokeWidth={2} />Comisión y Beneficios</div>
        {/* `items-end` EN LA FILA, no alturas fijas en los campos.
            La celda de la derecha lleva la casilla «Bono Pie» encima de su
            campo, así que es más alta que la de la izquierda. Con el
            `stretch` por defecto las dos celdas ocupaban toda la fila pero
            su contenido quedaba pegado arriba, y los dos inputs terminaban a
            31px de distancia.
            Con `items-end` cada celda se pega abajo: el input de cada una
            queda en el borde inferior de la fila y comparten línea de base.
            Aguanta que el rótulo envuelva o que la casilla crezca, porque no
            depende de ninguna altura escrita a mano.
            Va en ESTA fila y no en `Field`: hacerlo global empujaría los
            campos cortos al fondo en las filas donde conviven con un
            `<Txa>`, que hoy están bien alineadas. */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-end">
          <Field label="Comisión corredora (%)">
            <Inp type="number" value={editing.comision_porcentaje ?? 2}
              onChange={v => setEditing(p => ({ ...p, comision_porcentaje: Number(v) }))} placeholder="2" />
          </Field>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <Chk label="Bono Pie" checked={!!editing.bono_pie}
              onChange={v => setEditing(p => ({ ...p, bono_pie: v }))} />
            {editing.bono_pie && (
              <Field label="% Bono Pie">
                <Inp type="number" value={editing.bono_pie_porcentaje || ''}
                  onChange={v => setEditing(p => ({ ...p, bono_pie_porcentaje: Number(v) }))} placeholder="Ej: 10" />
              </Field>
            )}
          </div>
        </div>
      </div>

      <div className="mb-6">
        <FieldGroup label={`Galería de imágenes (hasta ${MAX_FOTOS} fotos)`}>
          <PropImageManager
            imagenes={editing.imagenes || []}
            imagenPrincipal={editing.imagen_principal || ''}
            onChange={(imagenes, principal) => setEditing(p => ({ ...p, imagenes, imagen_principal: principal }))}
            onSubidas={recibirFotos}
          />
        </FieldGroup>
        <AvisoOg portada={editing.imagen_principal || editing.imagenes?.[0]} />
      </div>

      <div className="mb-6">
        <Field label={<><Youtube size={14} strokeWidth={2} />Link de YouTube</>}>
          <Inp
            value={editing.youtube_url || ''}
            onChange={v => setEditing(p => ({ ...p, youtube_url: v }))}
            placeholder="https://www.youtube.com/watch?v=..."
          />
        </Field>
      </div>

      <div className="mb-6">
        <Field label="WhatsApp de esta ficha (opcional)">
          <Inp
            value={editing.whatsapp_numero || ''}
            onChange={v => setEditing(p => ({ ...p, whatsapp_numero: v }))}
            placeholder="595992955053 — vacío = el número del sitio"
          />
          <div className="text-sdm-xs" style={{ color: 'var(--muted)', marginTop: 4 }}>
            Solo para el botón «Consultar por WhatsApp» de esta ficha. Con código de país y sin «+», espacios ni ceros iniciales: se limpia al guardar.
          </div>
        </Field>
      </div>

      <div className="mb-6 bg-[var(--off)]" style={{ borderRadius: 4, padding: '16px 20px' }}>
        <div className="text-sdm-xs tracking-sdm-wide" style={{ fontWeight: 600, textTransform: 'uppercase', color: 'var(--navy-dark)', marginBottom: 14, display: 'flex', alignItems: 'center', gap: 6 }}><File size={14} strokeWidth={2} />Dossiers / Fichas técnicas</div>
        <DossierUploader
          items={editing.dossiers || []}
          onChanged={items => setEditing(p => ({ ...p, dossiers: items }))}
          onSubidos={(nuevos, nombres) => recibirSubida(nombres, p => ({ ...p, dossiers: [...(p.dossiers || []), ...nuevos] }))}
        />
      </div>

      <div className="mb-6 bg-[var(--off)]" style={{ borderRadius: 4, padding: '16px 20px' }}>
        {/* El rótulo decía «botón de pago Flow». Flow está desactivado
            desde `c737689`: el botón abre `ReservaModal`, que cobra por
            transferencia. */}
        <Chk label="Mostrar botón «Reservar esta propiedad»"
          checked={editing.mostrar_boton_reserva !== false}
          onChange={v => setEditing(p => ({ ...p, mostrar_boton_reserva: v }))} />
      </div>

      <div className="mb-6">
        <FieldGroup label="Descripción">
          <RichTextEditor
            value={editing.descripcion || ''}
            // El editor de una propiedad ya cerrada no puede escribir en la
            // que se abrió después.
            onChange={v => { if (formularioAbierto.current === destino) setEditing(p => ({ ...p, descripcion: v })) }}
          />
        </FieldGroup>
      </div>

      <div className="flex gap-3">
        <SaveBtn onClick={save} loading={saving} />
        <button onClick={cerrarFormulario} className="btn-primary" style={{ background: 'var(--muted)' }}>Cancelar</button>
      </div>
    </div>
  )
}
