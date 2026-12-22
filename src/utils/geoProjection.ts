import { FT_TO_M, SITE_METADATA } from '../data/layoutData';

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface SitePlacement {
  lat: number;
  lng: number;
  rotationDeg: number; // clockwise degrees around site centroid
  scale: number; // uniform scale multiplier (default 1.0)
  isCalibrated?: boolean;
}

export const PLACEMENT_STORAGE_KEY = 'dewada_plot_placement_v1';
export const PLACEMENT_EVENT_NAME = 'dewada-placement-updated';

export const DEFAULT_SITE_PLACEMENT: SitePlacement = {
  lat: SITE_METADATA.gps.lat,
  lng: SITE_METADATA.gps.lng,
  rotationDeg: 0,
  scale: 1,
  isCalibrated: false,
};

const METERS_PER_DEG_LAT = 111320;

export function loadSavedPlacement(): SitePlacement {
  try {
    const raw = localStorage.getItem(PLACEMENT_STORAGE_KEY);
    if (!raw) return DEFAULT_SITE_PLACEMENT;
    const parsed = JSON.parse(raw) as Partial<SitePlacement>;
    const lat = Number(parsed.lat);
    const lng = Number(parsed.lng);
    const rotationDeg = Number(parsed.rotationDeg ?? 0);
    const scale = Number(parsed.scale ?? 1);
    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      return DEFAULT_SITE_PLACEMENT;
    }
    return {
      lat,
      lng,
      rotationDeg: Number.isFinite(rotationDeg)
        ? Math.max(-180, Math.min(180, rotationDeg))
        : 0,
      scale: Number.isFinite(scale) ? Math.max(0.5, Math.min(2, scale)) : 1,
      isCalibrated: Boolean(parsed.isCalibrated),
    };
  } catch {
    return DEFAULT_SITE_PLACEMENT;
  }
}

export function savePlacement(placement: SitePlacement): void {
  const next: SitePlacement = {
    lat: Number(placement.lat.toFixed(6)),
    lng: Number(placement.lng.toFixed(6)),
    rotationDeg: Number(placement.rotationDeg.toFixed(1)),
    scale: Number(placement.scale.toFixed(2)),
    isCalibrated: true,
  };
  try {
    localStorage.setItem(PLACEMENT_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  window.dispatchEvent(new CustomEvent(PLACEMENT_EVENT_NAME, { detail: next }));
}

export function resetSavedPlacement(): void {
  try {
    localStorage.removeItem(PLACEMENT_STORAGE_KEY);
  } catch {
    // ignore
  }
  window.dispatchEvent(
    new CustomEvent(PLACEMENT_EVENT_NAME, { detail: DEFAULT_SITE_PLACEMENT })
  );
}

/**
 * Formats a LatLng coordinate nicely as "26.78300° N, 81.04230° E".
 */
export function formatLatLngLabel(lat: number, lng: number): string {
  const latDir = lat >= 0 ? 'N' : 'S';
  const lngDir = lng >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(5)}° ${latDir}, ${Math.abs(lng).toFixed(5)}° ${lngDir}`;
}

/**
 * Parses raw user-pasted coordinates ("26.7830, 81.0423", space-separated,
 * or full Google Maps URLs containing @lat,lng or q=lat,lng).
 */
export function parseLatLngInput(raw: string): LatLngPoint | null {
  const s = raw.trim();
  if (!s) return null;

  // Match @lat,lng or q=lat,lng or ll=lat,lng inside Google Maps URLs
  const urlMatch = s.match(/(?:@|[?&](?:q|ll|destination)=)(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/i);
  if (urlMatch) {
    const lat = Number(urlMatch[1]);
    const lng = Number(urlMatch[2]);
    if (Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
      return { lat, lng };
    }
  }

  // Plain "lat, lng" or "lat lng"
  const pairMatch = s.match(/^(-?\d+(?:\.\d+)?)\s*[,\s]\s*(-?\d+(?:\.\d+)?)$/);
  if (pairMatch) {
    const lat = Number(pairMatch[1]);
    const lng = Number(pairMatch[2]);
    if (Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
      return { lat, lng };
    }
  }

  return null;
}

/**
 * Projects a Dewada Green local layout coordinate (feet relative to site centroid,
 * where +x is East and +z is South) to a WGS84 LatLng point with optional
 * clockwise rotation (degrees) and uniform scale.
 */
export function siteFtToLatLng(
  xFt: number,
  zFt: number,
  origin: LatLngPoint,
  rotationDeg = 0,
  scale = 1
): LatLngPoint {
  const rawEastM = xFt * FT_TO_M * scale;
  const rawSouthM = zFt * FT_TO_M * scale;

  const rad = (rotationDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  // Rotate clockwise in East-North plane (north = -south)
  const north0 = -rawSouthM;
  const eastMeters = rawEastM * cos + north0 * sin;
  const northMeters = -rawEastM * sin + north0 * cos;

  const metersPerDegLng =
    METERS_PER_DEG_LAT * Math.cos((origin.lat * Math.PI) / 180);

  return {
    lat: origin.lat + northMeters / METERS_PER_DEG_LAT,
    lng: origin.lng + eastMeters / metersPerDegLng,
  };
}

export function polygonFtToLatLng(
  polyFt: [number, number][],
  origin: LatLngPoint,
  rotationDeg = 0,
  scale = 1
): LatLngPoint[] {
  return polyFt.map(([xFt, zFt]) =>
    siteFtToLatLng(xFt, zFt, origin, rotationDeg, scale)
  );
}

/**
 * Computes a bounding box enclosing a circle of the specified radius (in meters).
 */
export function circleBounds(
  center: LatLngPoint,
  radiusMeters: number
): google.maps.LatLngBoundsLiteral {
  const dLat = radiusMeters / METERS_PER_DEG_LAT;
  const dLng =
    radiusMeters /
    (METERS_PER_DEG_LAT * Math.cos((center.lat * Math.PI) / 180));
  return {
    north: center.lat + dLat,
    south: center.lat - dLat,
    east: center.lng + dLng,
    west: center.lng - dLng,
  };
}

/**
 * Computes a destination LatLng point at a given bearing (deg, 0=North) and distance (m).
 */
export function offsetLatLng(
  origin: LatLngPoint,
  distanceMeters: number,
  bearingDeg: number
): LatLngPoint {
  const rad = (bearingDeg * Math.PI) / 180;
  const northMeters = Math.cos(rad) * distanceMeters;
  const eastMeters = Math.sin(rad) * distanceMeters;
  const metersPerDegLng =
    METERS_PER_DEG_LAT * Math.cos((origin.lat * Math.PI) / 180);

  return {
    lat: origin.lat + northMeters / METERS_PER_DEG_LAT,
    lng: origin.lng + eastMeters / metersPerDegLng,
  };
}

/**
 * Straight-line Haversine distance in meters between two WGS84 points.
 */
export function haversineDistanceMeters(a: LatLngPoint, b: LatLngPoint): number {
  const R = 6371000;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h =
    sinDLat * sinDLat +
    Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}
