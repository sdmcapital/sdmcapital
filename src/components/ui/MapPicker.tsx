import { MapPin } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'

const MAPS_KEY = import.meta.env.VITE_GOOGLE_MAPS_KEY
const SANTIAGO = { lat: -33.4489, lng: -70.6693 }
// Margen tras salir del campo: elegir una sugerencia también puede sacar el foco,
// y la sugerencia manda sobre la búsqueda del texto a medio escribir.
const ESPERA_SUGERENCIA = 250
const ESPERA_GOOGLE = 10000

declare global { interface Window { google: typeof google } }

// Las sugerencias se limitan al país de la ficha, de a uno. Con una lista fija no
// alcanza: Google aplica solo los cinco primeros de `componentRestrictions` y
// descarta el resto sin error. Un país que no esté acá, o mal escrito, deja las
// sugerencias sin restricción.
const PAISES: Record<string, string> = {
  chile: 'cl', paraguay: 'py', argentina: 'ar', uruguay: 'uy', bolivia: 'bo', peru: 'pe', brasil: 'br', brazil: 'br',
  colombia: 'co', ecuador: 'ec', venezuela: 've', mexico: 'mx', panama: 'pa', 'costa rica': 'cr',
  'republica dominicana': 'do', 'estados unidos': 'us', eeuu: 'us', usa: 'us', 'united states': 'us', canada: 'ca',
  espana: 'es', spain: 'es', portugal: 'pt', francia: 'fr', italia: 'it', alemania: 'de', 'reino unido': 'gb',
}

const codigoPais = (pais: string) =>
  PAISES[pais.normalize('NFD').replace(/[\u0300-\u036f.]/g, '').trim().toLowerCase()] ?? null

interface MapPickerProps {
  address: string
  /** País de la ficha, tal como está escrito. Limita las sugerencias. */
  pais: string
  lat?: number | null
  lng?: number | null
  /** Ubicación confirmada. Con el campo vaciado llega `''` y las coordenadas en `null`. */
  onUpdate: (data: { address: string; lat: number | null; lng: number | null }) => void
  /** `true` mientras lo escrito no esté confirmado: quien guarda tiene que esperar. */
  onPendiente: (pendiente: boolean) => void
}

// En qué va una dirección escrita a mano.
type Estado =
  | { fase: 'limpio' }
  | { fase: 'escrito' }
  | { fase: 'buscando' }
  | { fase: 'propuesta'; lat: number; lng: number; ubicado: string; aproximada: boolean }
  | { fase: 'a_mano'; sinResultado: boolean }

export default function MapPicker({ address, pais, lat, lng, onUpdate, onPendiente }: MapPickerProps) {
  const inputRef  = useRef<HTMLInputElement>(null)
  const mapRef    = useRef<HTMLDivElement>(null)
  const mapObj    = useRef<google.maps.Map | null>(null)
  const marker    = useRef<google.maps.Marker | null>(null)
  const autocomplete = useRef<google.maps.places.Autocomplete | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [showMap, setShowMap] = useState(!!(lat && lng))
  const [estado, setEstado] = useState<Estado>({ fase: 'limpio' })

  // ─── LO ESCRITO A MANO NO SE DA POR BUENO SOLO ─────────────────────────────
  // Al salir del campo se geocodifica y se MUESTRA el pin; recién al confirmar
  // —o al poner el pin a mano— sube al formulario. Google contesta «OK» con el
  // centro de la comuna para una calle que no existe, así que sin ver el pin no
  // hay forma de saber qué se está guardando.
  const escrito  = useRef<string | null>(null)   // texto sin confirmar; null = nada pendiente
  const porBuscar = useRef(false)
  const propuesto = useRef<{ lat: number; lng: number } | null>(null)
  const turno    = useRef(0)                     // descarta respuestas atrasadas
  const espera   = useRef<number | undefined>(undefined)

  // ─── LOS LISTENERS DE GOOGLE MAPS LEEN DE ACÁ, NO DE LA CLAUSURA ───────────
  // `place_changed`, `dragend` y `click` se registran UNA vez —el efecto que
  // los cuelga sale temprano si `mapObj.current` ya existe— y a partir de ahí
  // viven fuera del ciclo de React. Si leen las props directamente, leen las
  // del render en que se registraron y ahí se quedan.
  //
  // El defecto concreto que esto arregla: editabas una propiedad que ya tenía
  // coordenadas —así que `showMap` nacía en `true` y el mapa se construía en el
  // primer render—, elegías otra dirección en el autocomplete y arrastrabas el
  // pin. `dragend` guardaba las coordenadas NUEVAS con la dirección VIEJA.
  //
  // NO SE ARREGLA METIENDO LAS DEPENDENCIAS AL ARRAY. `[loaded, showMap,
  // address, lat, lng, onUpdate]` vuelve a correr el efecto en cada tecla de la
  // dirección, y como `onUpdate` es una flecha inline en `FormularioPropiedad.tsx`, en
  // cada render del formulario. El efecto construye un `Map` y un `Marker`
  // nuevos, así que sería recrear el mapa —perdiendo zoom y encuadre— para
  // arreglar un valor.
  const actual = useRef({ address, lat, lng, onUpdate, onPendiente })
  // Sin array de dependencias a propósito: corre después de CADA render. Va
  // declarado antes que los efectos que lo leen, que es lo que garantiza que
  // ellos vean el valor de este mismo render y no el del anterior.
  useEffect(() => { actual.current = { address, lat, lng, onUpdate, onPendiente } })

  // Estas funciones solo tocan refs y setters, así que son estables: los
  // listeners de Google, registrados una vez, pueden quedarse con ellas.
  const moverPin = useCallback((pos: { lat: number; lng: number } | null, zoom: number) => {
    const destino = pos ?? SANTIAGO
    mapObj.current?.setCenter(destino)
    mapObj.current?.setZoom(pos ? zoom : 12)
    marker.current?.setPosition(destino)
  }, [])

  const soltar = useCallback(() => {
    turno.current += 1
    window.clearTimeout(espera.current)
    escrito.current = null
    propuesto.current = null
    porBuscar.current = false
    setEstado({ fase: 'limpio' })
    actual.current.onPendiente(false)
  }, [])

  const confirmar = useCallback((direccion: string, la: number | null, ln: number | null) => {
    soltar()
    actual.current.onUpdate({ address: direccion, lat: la, lng: ln })
  }, [soltar])

  // Pin puesto a mano: confirma, con el texto que se haya escrito.
  const ponerPin = useCallback((la: number, ln: number) => {
    confirmar(escrito.current ?? actual.current.address, la, ln)
  }, [confirmar])

  const buscar = useCallback(() => {
    const texto = escrito.current
    if (!texto) return
    const t = ++turno.current
    setShowMap(true)
    const aMano = (sinResultado: boolean) => {
      window.clearTimeout(espera.current)
      setEstado({ fase: 'a_mano', sinResultado })
    }
    if (!window.google?.maps) { aMano(false); return }
    setEstado({ fase: 'buscando' })
    espera.current = window.setTimeout(() => { turno.current += 1; aMano(false) }, ESPERA_GOOGLE)
    new window.google.maps.Geocoder().geocode({ address: texto }, (results, status) => {
      if (t !== turno.current) return
      const r = status === 'OK' ? results?.[0] : undefined
      if (!r) { aMano(status === 'ZERO_RESULTS'); return }
      window.clearTimeout(espera.current)
      const pos = { lat: r.geometry.location.lat(), lng: r.geometry.location.lng() }
      const aproximada = !!r.partial_match || r.geometry.location_type === 'APPROXIMATE'
      propuesto.current = pos
      moverPin(pos, aproximada ? 14 : 16)
      setEstado({ fase: 'propuesta', ...pos, ubicado: r.formatted_address, aproximada })
    })?.catch(() => { /* el estado ya lo resolvió el callback */ })
  }, [moverPin])

  const alEscribir = (valor: string) => {
    const texto = valor.trim()
    // Volver a lo guardado no es un cambio.
    if (texto === actual.current.address.trim()) {
      soltar()
      moverPin(actual.current.lat && actual.current.lng ? { lat: actual.current.lat, lng: actual.current.lng } : null, 16)
      return
    }
    turno.current += 1
    window.clearTimeout(espera.current)
    escrito.current = texto
    propuesto.current = null
    porBuscar.current = true
    setEstado({ fase: 'escrito' })
    actual.current.onPendiente(true)
  }

  const alSalir = () => {
    if (escrito.current === null || !porBuscar.current) return
    // Se guarda lo que se ve: recorrer sugerencias con las flechas cambia el campo
    // sin avisar.
    escrito.current = inputRef.current?.value.trim() ?? escrito.current
    // Campo vaciado: se borran dirección y coordenadas, sin nada que confirmar.
    if (escrito.current === '') { confirmar('', null, null); moverPin(null, 12); return }
    porBuscar.current = false
    window.clearTimeout(espera.current)
    espera.current = window.setTimeout(buscar, ESPERA_SUGERENCIA)
  }

  const descartar = () => {
    if (inputRef.current) inputRef.current.value = actual.current.address
    soltar()
    moverPin(actual.current.lat && actual.current.lng ? { lat: actual.current.lat, lng: actual.current.lng } : null, 16)
  }

  // Al cerrar el formulario, nada de lo que esté en vuelo debe seguir.
  useEffect(() => () => { turno.current += 1; window.clearTimeout(espera.current) }, [])

  // Load Maps + Places script
  useEffect(() => {
    if (window.google?.maps?.places) { setLoaded(true); return }
    const existing = document.getElementById('google-maps-script')
    if (existing) { existing.addEventListener('load', () => setLoaded(true)); return }
    const s = document.createElement('script')
    s.id = 'google-maps-script'
    s.src = `https://maps.googleapis.com/maps/api/js?key=${MAPS_KEY}&libraries=places`
    s.async = true
    s.onload = () => setLoaded(true)
    document.head.appendChild(s)
  }, [])

  // Setup Autocomplete on input
  useEffect(() => {
    if (!loaded || !inputRef.current) return
    const ac = new window.google.maps.places.Autocomplete(inputRef.current, {
      fields: ['formatted_address', 'geometry'],
    })
    autocomplete.current = ac

    ac.addListener('place_changed', () => {
      const place = ac.getPlace()
      if (!place.geometry?.location) return
      const newLat = place.geometry.location.lat()
      const newLng = place.geometry.location.lng()
      const newAddr = place.formatted_address || ''
      confirmar(newAddr, newLat, newLng)
      setShowMap(true)
      // Update map
      if (mapObj.current) {
        mapObj.current.setCenter({ lat: newLat, lng: newLng })
        mapObj.current.setZoom(16)
        marker.current?.setPosition({ lat: newLat, lng: newLng })
      }
    })
  }, [loaded, confirmar])

  // Va después del efecto que crea el autocomplete: en el mismo render, ya existe.
  const codigo = codigoPais(pais)
  useEffect(() => {
    autocomplete.current?.setComponentRestrictions(codigo ? { country: codigo } : null)
  }, [loaded, codigo])

  // Init map when showMap becomes true
  useEffect(() => {
    if (!loaded || !showMap || !mapRef.current || mapObj.current) return
    // El encuadre inicial sí quiere el valor del momento en que el mapa nace,
    // pero se lee por la ref igual que el resto: en este punto vale lo mismo
    // —el efecto de sincronía ya corrió— y deja el array de dependencias
    // diciendo la verdad sobre lo que hace correr al efecto.
    const { lat: lat0, lng: lng0 } = propuesto.current ?? actual.current
    const center = { lat: lat0 || SANTIAGO.lat, lng: lng0 || SANTIAGO.lng }
    const map = new window.google.maps.Map(mapRef.current, {
      zoom: lat0 ? 16 : 12,
      center,
      mapTypeControl: false,
      streetViewControl: false,
    })
    mapObj.current = map

    const m = new window.google.maps.Marker({
      map,
      position: center,
      draggable: true,
      icon: {
        path: window.google.maps.SymbolPath.CIRCLE,
        scale: 12,
        fillColor: '#3DAA6E',
        fillOpacity: 1,
        strokeColor: '#fff',
        strokeWeight: 3,
      },
    })
    marker.current = m

    // Update coords when pin is dragged
    m.addListener('dragend', () => {
      const pos = m.getPosition()
      if (!pos) return
      ponerPin(pos.lat(), pos.lng())
    })

    // Click on map moves pin
    map.addListener('click', (e: google.maps.MapMouseEvent) => {
      if (!e.latLng) return
      m.setPosition(e.latLng)
      ponerPin(e.latLng.lat(), e.latLng.lng())
    })
  }, [loaded, showMap, ponerPin])

  return (
    <div>
      {/* Autocomplete input */}
      {/* El rótulo «Dirección» ya estaba, pero como <div>: visible y sin
          asociar. El contenedor pasa a <label> y el rótulo a <span>, los dos
          con display: block explícito — ninguno de los dos es flex y el
          marginBottom no se comporta igual en inline. */}
      <label style={{ display: 'block', marginBottom: 12 }}>
        <span className="text-sdm-xs tracking-sdm-wide" style={{ display: 'block', textTransform: 'uppercase', color: 'var(--muted)', marginBottom: 6 }}>
          Dirección
        </span>
        <input className="text-sdm-base"
          ref={inputRef}
          defaultValue={address}
          onChange={e => alEscribir(e.target.value)}
          onBlur={alSalir}
          onKeyDown={e => { if (e.key === 'Enter') alSalir() }}
          placeholder="Escribe la dirección — aparecerán sugerencias"
          style={{ width: '100%', border: 'none', borderBottom: '1px solid var(--border)',
            padding: '8px 0', fontFamily: 'inherit',
            color: 'var(--ink)', background: 'transparent' }}
        />
      </label>

      {estado.fase !== 'limpio' && (
        <div role="status" className="text-sdm-sm" style={{ marginBottom: 12, padding: '10px 14px', background: '#fff', borderLeft: '3px solid var(--navy)', color: 'var(--navy-dark)' }}>
          {estado.fase === 'escrito' && 'Dirección sin confirmar: al salir del campo se busca en el mapa.'}
          {estado.fase === 'buscando' && 'Buscando la dirección…'}
          {estado.fase === 'propuesta' && (
            <>
              Google la ubicó en <strong>{estado.ubicado}</strong>.{' '}
              {estado.aproximada && 'Es una ubicación aproximada: puede ser solo la calle o la comuna. '}
              Si no es ahí, arrastra el pin o haz clic en el lugar correcto.
            </>
          )}
          {estado.fase === 'a_mano' && (estado.sinResultado
            ? 'Google no encontró esa dirección. Pon el pin a mano: haz clic en el mapa o arrástralo.'
            : 'No se pudo consultar a Google. Pon el pin a mano en el mapa, o edita la dirección para intentarlo de nuevo.')}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 8 }}>
            {estado.fase === 'propuesta' && (
              <button type="button" className="btn-primary" onClick={() => confirmar(escrito.current ?? '', estado.lat, estado.lng)}>Confirmar ubicación</button>
            )}
            <button type="button" onClick={descartar} style={{ color: 'var(--navy)', background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'inherit', textDecoration: 'underline', padding: 0 }}>Descartar lo escrito</button>
          </div>
        </div>
      )}

      {/* Map */}
      {showMap ? (
        <div>
          <div ref={mapRef} style={{ width: '100%', height: 280, borderRadius: 2, overflow: 'hidden', background: '#f0f4f7', marginBottom: 8 }} />
          <p className="text-sdm-xs" style={{ color: 'var(--muted)', fontStyle: 'italic' }}>
            <MapPin size={13} strokeWidth={2} style={{ display: 'inline', verticalAlign: '-2px' }} /> Arrastra el pin verde o haz clic en el mapa para ajustar la ubicación exacta.
          </p>
        </div>
      ) : (
        <button className="text-sdm-sm"
          type="button"
          onClick={() => setShowMap(true)}
          style={{ color: 'var(--green-dark)', background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'inherit', textDecoration: 'underline', padding: 0 }}
        >
          + Mostrar mapa para ajustar pin
        </button>
      )}

      {/* Coords display */}
      {lat && lng && (
        <div className="text-sdm-xs" style={{ color: 'var(--muted)', marginTop: 6 }}>
          Coordenadas: {lat.toFixed(6)}, {lng.toFixed(6)}
        </div>
      )}
    </div>
  )
}
