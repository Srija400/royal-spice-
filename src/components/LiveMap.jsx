import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  MapContainer,
  TileLayer,
  Polyline,
  Marker,
  Popup,
  useMap,
  useMapEvents
} from 'react-leaflet';

import { Crosshair, Layers } from 'lucide-react';

import 'leaflet/dist/leaflet.css';

// =====================================================
// LIVE MAP
// - Street / Satellite layers
// - Smoothly animated delivery bike marker
// - Travelled trail + dashed line to customer
// - Optional auto-follow
// =====================================================

const TILES = {
  street: {
    label: 'Street',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    maxZoom: 19
  },
  satellite: {
    label: 'Satellite',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri',
    maxZoom: 19
  }
};

const bikeIcon = L.divIcon({
  className: 'rs-bike-marker',
  html: '<span class="rs-bike-pulse"></span><span class="rs-bike-body">🛵</span>',
  iconSize: [44, 44],
  iconAnchor: [22, 22],
  popupAnchor: [0, -22]
});

const homeIcon = L.divIcon({
  className: 'rs-pin-marker',
  html: '<span class="rs-pin rs-pin-home">🏠</span>',
  iconSize: [38, 38],
  iconAnchor: [19, 36],
  popupAnchor: [0, -34]
});

const kitchenIcon = L.divIcon({
  className: 'rs-pin-marker',
  html: '<span class="rs-pin rs-pin-kitchen">🍽️</span>',
  iconSize: [38, 38],
  iconAnchor: [19, 36],
  popupAnchor: [0, -34]
});

// Moves a marker smoothly between GPS updates
function AnimatedMarker({ position, children }) {
  const markerRef = useRef(null);
  const frameRef = useRef(null);
  const currentRef = useRef(null);
  const initialRef = useRef(null);

  // The React prop stays fixed; all movement is animated manually
  if (position && !initialRef.current) {
    initialRef.current = position;
  }

  useEffect(() => {
    const marker = markerRef.current;

    if (!marker || !position) return undefined;

    const from = currentRef.current || position;
    const to = position;
    const duration = 1300;
    const start = performance.now();

    cancelAnimationFrame(frameRef.current);

    const step = now => {
      const t = Math.min(1, (now - start) / duration);
      const ease = t < 0.5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 2) / 2;

      const lat = from.lat + (to.lat - from.lat) * ease;
      const lng = from.lng + (to.lng - from.lng) * ease;

      marker.setLatLng([lat, lng]);
      currentRef.current = { lat, lng };

      if (t < 1) {
        frameRef.current = requestAnimationFrame(step);
      }
    };

    frameRef.current = requestAnimationFrame(step);

    return () => cancelAnimationFrame(frameRef.current);
  }, [position?.lat, position?.lng]);

  if (!position || !initialRef.current) return null;

  return (
    <Marker
      ref={markerRef}
      position={[initialRef.current.lat, initialRef.current.lng]}
      icon={bikeIcon}
      zIndexOffset={1000}
    >
      {children}
    </Marker>
  );
}

function CameraController({ position, destination, origin, follow, onUserMove }) {
  const map = useMap();
  const fitted = useRef(false);

  useMapEvents({
    dragstart: () => onUserMove?.()
  });

  // First view: fit everything we know about
  useEffect(() => {
    if (fitted.current) return;

    const points = [position, destination, origin]
      .filter(Boolean)
      .map(point => [point.lat, point.lng]);

    if (points.length === 1) {
      map.setView(points[0], 16);
      fitted.current = true;
    } else if (points.length > 1) {
      map.fitBounds(points, { padding: [60, 60], maxZoom: 16 });
      fitted.current = true;
    }
  }, [position, destination, origin, map]);

  // Follow the delivery bike while enabled
  useEffect(() => {
    if (!follow || !position) return;

    map.panTo([position.lat, position.lng], {
      animate: true,
      duration: 1.2
    });
  }, [position?.lat, position?.lng, follow, map]);

  return null;
}

export default function LiveMap({
  position,
  trail = [],
  destination = null,
  origin = null,
  title = 'Delivery Partner',
  subtitle = '',
  heightClass = 'h-[360px] sm:h-[460px]',
  defaultCenter = [13.0827, 80.2707]
}) {
  const [layer, setLayer] = useState('street');
  const [follow, setFollow] = useState(true);

  const tile = TILES[layer];

  const toDestination = useMemo(() => {
    if (!position || !destination) return null;

    return [
      [position.lat, position.lng],
      [destination.lat, destination.lng]
    ];
  }, [position, destination]);

  return (
    <div className={`relative w-full overflow-hidden ${heightClass}`}>
      <MapContainer
        center={
          position
            ? [position.lat, position.lng]
            : destination
              ? [destination.lat, destination.lng]
              : defaultCenter
        }
        zoom={15}
        scrollWheelZoom
        className="h-full w-full"
      >
        <TileLayer
          key={layer}
          url={tile.url}
          attribution={tile.attribution}
          maxZoom={tile.maxZoom}
        />

        <CameraController
          position={position}
          destination={destination}
          origin={origin}
          follow={follow}
          onUserMove={() => setFollow(false)}
        />

        {trail.length > 1 && (
          <Polyline
            positions={trail}
            pathOptions={{
              color: layer === 'satellite' ? '#fde047' : '#d4af37',
              weight: 6,
              opacity: 0.95,
              lineCap: 'round'
            }}
          />
        )}

        {toDestination && (
          <Polyline
            positions={toDestination}
            pathOptions={{
              color: '#38bdf8',
              weight: 3,
              opacity: 0.9,
              dashArray: '8 10'
            }}
          />
        )}

        {origin && (
          <Marker position={[origin.lat, origin.lng]} icon={kitchenIcon}>
            <Popup>
              <strong>{origin.name || 'Royal Spice Kitchen'}</strong>
            </Popup>
          </Marker>
        )}

        {destination && (
          <Marker position={[destination.lat, destination.lng]} icon={homeIcon}>
            <Popup>
              <strong>Delivery destination</strong>
            </Popup>
          </Marker>
        )}

        <AnimatedMarker position={position}>
          <Popup>
            <div className="text-gray-900">
              <strong>{title}</strong>
              {subtitle && <p className="text-xs">{subtitle}</p>}
            </div>
          </Popup>
        </AnimatedMarker>
      </MapContainer>

      {/* MAP CONTROLS */}
      <div className="absolute right-3 top-3 z-[500] flex flex-col gap-2">
        <button
          type="button"
          onClick={() =>
            setLayer(layer === 'street' ? 'satellite' : 'street')
          }
          className="flex items-center gap-2 rounded-lg bg-navy-900/95 px-3 py-2 text-xs font-semibold text-gold-300 shadow-lg ring-1 ring-gold-500/40 hover:bg-navy-800"
        >
          <Layers size={14} />
          {layer === 'street' ? 'Satellite' : 'Street'}
        </button>

        {position && (
          <button
            type="button"
            onClick={() => setFollow(true)}
            className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold shadow-lg ring-1 ${
              follow
                ? 'bg-green-600 text-white ring-green-400'
                : 'bg-navy-900/95 text-gold-300 ring-gold-500/40 hover:bg-navy-800'
            }`}
          >
            <Crosshair size={14} />
            {follow ? 'Following' : 'Re-center'}
          </button>
        )}
      </div>
    </div>
  );
}
