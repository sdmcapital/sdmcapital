import { useEffect, useRef, useState } from 'react'

interface PropertyMapProps {
  address?: string | null
  lat?: number | null
  lng?: number | null
  comuna?: string
  region?: string
  pais?: string
}

const MAPS_KEY = import.meta.env.VITE_GOOGLE_MAPS_KEY

declare global {
  interface Window {
    google: typeof google
    initMap: () => void
  }
}

export default function PropertyMap({ address, lat, lng, comuna, region, pais }: PropertyMapProps) {
  const mapRef = useRef<HTMLDivElement>(null)
  const mapInstance = useRef<google.maps.Map | null>(null)
  const markerRef = useRef<google.maps.Marker | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState(false)
  // Dónde va el mapa. `null` = todavía no se sabe, o Google no devolvió nada, y
  // en ese caso no se dibuja: un pin en el centro de Santiago sería un dato falso.
  const [centro, setCentro] = useState<{ lat: number; lng: number; zoom: number } | null>(null)

  // Load Google Maps script
  useEffect(() => {
    if (!MAPS_KEY) { setError(true); return }
    if (window.google?.maps) { setLoaded(true); return }

    const existing = document.getElementById('google-maps-script')
    if (existing) { existing.addEventListener('load', () => setLoaded(true)); return }

    const script = document.createElement('script')
    script.id = 'google-maps-script'
    script.src = `https://maps.googleapis.com/maps/api/js?key=${MAPS_KEY}&libraries=places`
    script.async = true
    script.onload = () => setLoaded(true)
    script.onerror = () => setError(true)
    document.head.appendChild(script)
  }, [])

  // Ubicar: las coordenadas guardadas o, sin ellas, lo que Google diga de la dirección
  useEffect(() => {
    setCentro(null)
    if (lat != null && lng != null) { setCentro({ lat, lng, zoom: 15 }); return }
    if (!loaded) return
    let vigente = true
    // El país sale de la propiedad: «Chile» fijo mandaba «La Colmena, Paraguarí» al Maule.
    const searchAddress = address || `${comuna}, ${region}, ${pais || 'Chile'}`
    new window.google.maps.Geocoder().geocode({ address: searchAddress }, (results, status) => {
      if (!vigente || status !== 'OK' || !results?.[0]) return
      const pos = results[0].geometry.location
      setCentro({ lat: pos.lat(), lng: pos.lng(), zoom: address ? 15 : 12 })
    })?.catch(() => { /* sin resultado no hay mapa */ })
    return () => { vigente = false }
  }, [loaded, lat, lng, address, comuna, region, pais])

  // Initialize map
  useEffect(() => {
    if (!loaded || !centro || !mapRef.current) return

    const center = { lat: centro.lat, lng: centro.lng }

    const map = new window.google.maps.Map(mapRef.current, {
      zoom: centro.zoom,
      center,
      mapTypeControl: false,
      streetViewControl: false,
      fullscreenControl: true,
      zoomControl: true,
      styles: [
        { featureType: 'poi', elementType: 'labels', stylers: [{ visibility: 'off' }] },
      ],
    })
    mapInstance.current = map

    markerRef.current = new window.google.maps.Marker({
      map,
      position: center,
      draggable: false,
      icon: {
        path: window.google.maps.SymbolPath.CIRCLE,
        scale: 10,
        fillColor: '#3DAA6E',
        fillOpacity: 1,
        strokeColor: '#fff',
        strokeWeight: 2,
      },
    })

    // Add circle for approximate area
    new window.google.maps.Circle({
      map,
      center,
      radius: 300,
      fillColor: '#3DAA6E',
      fillOpacity: 0.08,
      strokeColor: '#3DAA6E',
      strokeOpacity: 0.3,
      strokeWeight: 1,
    })
  }, [loaded, centro])

  if (error || !loaded || !centro) return null

  return (
    <div className="px-8 lg:px-12 py-10 border-t border-[var(--border)]">
      <div className="text-sdm-xs tracking-sdm-wide" style={{ textTransform: 'uppercase', color: 'var(--muted)', marginBottom: 12 }}>
        Ubicación aproximada
      </div>
      <div ref={mapRef} style={{ width: '100%', height: 320, borderRadius: 2, overflow: 'hidden', background: '#f0f4f7' }} />
      <p className="text-sdm-sm" style={{ color: 'var(--muted)', marginTop: 8, fontStyle: 'italic' }}>
        La ubicación mostrada es referencial. Consulta al agente para la dirección exacta.
      </p>
    </div>
  )
}
