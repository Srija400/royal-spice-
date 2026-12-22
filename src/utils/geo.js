// =====================================================
// GEO HELPERS (live tracking, demo GPS route, distance)
// =====================================================

// Royal Spice kitchen (Chennai - T. Nagar branch)
export const RESTAURANT = {
  lat: 13.0418,
  lng: 80.2341,
  name: 'Royal Spice Kitchen'
};

// Used for demo GPS when the customer did not share exact coordinates
export const DEFAULT_DEMO_DESTINATION = {
  lat: 13.0604,
  lng: 80.2496
};

export const isValidCoord = (lat, lng) =>
  lat !== null &&
  lat !== undefined &&
  lng !== null &&
  lng !== undefined &&
  Number.isFinite(Number(lat)) &&
  Number.isFinite(Number(lng)) &&
  Math.abs(Number(lat)) <= 90 &&
  Math.abs(Number(lng)) <= 180;

// Reads coordinates saved inside an order address,
// e.g. "... GPS: 13.04180, 80.23410" or "Current location (13.04, 80.23)"
export function parseDestination(address = '') {
  const text = String(address || '');

  const patterns = [
    /GPS:\s*(-?\d{1,3}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)/i,
    /Current location\s*\(\s*(-?\d{1,3}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)\s*\)/i
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);

    if (match && isValidCoord(match[1], match[2])) {
      return { lat: Number(match[1]), lng: Number(match[2]) };
    }
  }

  return null;
}

export function haversineKm(a, b) {
  const R = 6371;
  const toRad = deg => (deg * Math.PI) / 180;

  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);

  const x =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) *
      Math.cos(toRad(b.lat)) *
      Math.sin(dLng / 2) ** 2;

  return 2 * R * Math.asin(Math.sqrt(x));
}

// Road route from OpenStreetMap OSRM public server.
// Returns [[lat, lng], ...] or null when unavailable.
export async function fetchRoadRoute(from, to) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);

  try {
    const url =
      `https://router.project-osrm.org/route/v1/driving/` +
      `${from.lng},${from.lat};${to.lng},${to.lat}` +
      `?overview=full&geometries=geojson`;

    const response = await fetch(url, { signal: controller.signal });

    if (!response.ok) return null;

    const data = await response.json();
    const coords = data?.routes?.[0]?.geometry?.coordinates;

    if (!Array.isArray(coords) || coords.length < 2) return null;

    return coords.map(([lng, lat]) => [lat, lng]);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// Straight line fallback when the road service is unreachable
export function straightRoute(from, to, steps = 40) {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;

    return [
      from.lat + (to.lat - from.lat) * t,
      from.lng + (to.lng - from.lng) * t
    ];
  });
}

// Converts a long polyline into `steps + 1` evenly spaced points
export function samplePath(path, steps = 60) {
  if (!Array.isArray(path) || path.length < 2) return [];

  const distances = [0];

  for (let i = 1; i < path.length; i += 1) {
    distances.push(
      distances[i - 1] +
        haversineKm(
          { lat: path[i - 1][0], lng: path[i - 1][1] },
          { lat: path[i][0], lng: path[i][1] }
        )
    );
  }

  const total = distances[distances.length - 1] || 1;
  const result = [];
  let segment = 1;

  for (let i = 0; i <= steps; i += 1) {
    const target = (total * i) / steps;

    while (
      segment < distances.length - 1 &&
      distances[segment] < target
    ) {
      segment += 1;
    }

    const start = path[segment - 1];
    const end = path[segment];
    const span = distances[segment] - distances[segment - 1] || 1;
    const ratio = Math.min(
      1,
      Math.max(0, (target - distances[segment - 1]) / span)
    );

    result.push({
      lat: start[0] + (end[0] - start[0]) * ratio,
      lng: start[1] + (end[1] - start[1]) * ratio
    });
  }

  return result;
}

export function formatDistance(km) {
  if (!Number.isFinite(km)) return '-';
  return km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1)} km`;
}
