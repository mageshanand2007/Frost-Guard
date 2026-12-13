import type { LatLngPoint } from '@/types/corridor';
import type {
  FleetRoute,
  FleetVehicle,
  SimulatedRouteTickResult,
  VehicleType,
} from '@/types/fleet';

/**
 * Deterministic simulation helpers for the GPS-style fleet feed.
 *
 * The same pure functions will be used by a future AVL adapter: replace
 * advanceRouteTick() with a socket/HTTP source and keep the UI unchanged.
 */

export const SIMULATION_TICK_MS = 2000;
export const SIMULATION_SPEED_MULTIPLIER = 60;

const SALT_BURN_T_PER_KM: Record<VehicleType, number> = {
  Snowplow: 0.035,
  'Salt Truck': 0.052,
  'Brine Tanker': 0.028,
  Maintenance: 0.006,
};

const TORONTO_TIME_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Toronto',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

function toRadians(value: number): number {
  return (value * Math.PI) / 180;
}

export function haversineKm(a: LatLngPoint, b: LatLngPoint): number {
  const earthRadiusKm = 6371;
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const lat1 = toRadians(a.lat);
  const lat2 = toRadians(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * earthRadiusKm * Math.asin(Math.min(1, Math.sqrt(h)));
}

function bearingDeg(a: LatLngPoint, b: LatLngPoint): number {
  const lat1 = toRadians(a.lat);
  const lat2 = toRadians(b.lat);
  const dLng = toRadians(b.lng - a.lng);
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return (Math.atan2(y, x) * 180) / Math.PI + 360;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function getPolylineLengthKm(points: LatLngPoint[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    total += haversineKm(points[i - 1], points[i]);
  }
  return total;
}

export interface RoutePoint {
  lat: number;
  lng: number;
  headingDeg: number;
}

/**
 * Returns a point at a given fraction (0..1) of the route polyline.
 */
export function getPointAlongPolyline(
  points: LatLngPoint[],
  fraction: number,
): RoutePoint {
  if (points.length === 0) {
    return { lat: 43.702, lng: -79.385, headingDeg: 0 };
  }
  if (points.length === 1) {
    return { ...points[0], headingDeg: 0 };
  }

  const lengths: number[] = [];
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    const segment = haversineKm(points[i - 1], points[i]);
    lengths.push(segment);
    total += segment;
  }

  if (total === 0) {
    return { ...points[0], headingDeg: bearingDeg(points[0], points[1]) % 360 };
  }

  const target = clamp(fraction, 0, 1) * total;
  let traversed = 0;

  for (let i = 0; i < lengths.length; i += 1) {
    const segment = lengths[i];
    if (traversed + segment >= target || i === lengths.length - 1) {
      const t = segment === 0 ? 0 : (target - traversed) / segment;
      const start = points[i];
      const end = points[i + 1];
      return {
        lat: start.lat + (end.lat - start.lat) * clamp(t, 0, 1),
        lng: start.lng + (end.lng - start.lng) * clamp(t, 0, 1),
        headingDeg: bearingDeg(start, end) % 360,
      };
    }
    traversed += segment;
  }

  const last = points[points.length - 1];
  const previous = points[points.length - 2];
  return { ...last, headingDeg: bearingDeg(previous, last) % 360 };
}

/**
 * Slices the route polyline at the completed fraction, for the map progress overlay.
 */
export function getRouteProgressPolyline(
  points: LatLngPoint[],
  fraction: number,
): LatLngPoint[] {
  if (points.length < 2) return [...points];
  const targetFraction = clamp(fraction, 0, 1);
  if (targetFraction <= 0) return [];
  if (targetFraction >= 1) return [...points];

  const progressPoint = getPointAlongPolyline(points, targetFraction);
  let total = 0;
  const lengths: number[] = [];
  for (let i = 1; i < points.length; i += 1) {
    const segment = haversineKm(points[i - 1], points[i]);
    lengths.push(segment);
    total += segment;
  }

  const target = targetFraction * total;
  let traversed = 0;
  const result: LatLngPoint[] = [points[0]];

  for (let i = 0; i < lengths.length; i += 1) {
    if (traversed + lengths[i] > target) break;
    traversed += lengths[i];
    result.push(points[i + 1]);
  }

  result.push({ lat: progressPoint.lat, lng: progressPoint.lng });
  return result;
}

export function formatTorontoTime(date: Date = new Date()): string {
  return `${TORONTO_TIME_FORMATTER.format(date)} EST`;
}

/**
 * Advances one in-progress route by one simulation tick.
 * Distance, salt burn and fuel burn are all simulated.
 */
export function advanceRouteTick(
  route: FleetRoute,
  vehicle: FleetVehicle,
  tickMs: number = SIMULATION_TICK_MS,
): SimulatedRouteTickResult {
  if (route.status !== 'In Progress' || route.assignedVehicleId !== vehicle.id) {
    return { route, vehicle };
  }

  const speedKmh = Math.max(vehicle.telemetry.speedKmh, 24);
  const simulatedHours =
    (tickMs * SIMULATION_SPEED_MULTIPLIER) / (1000 * 60 * 60);
  const remainingKm = Math.max(0, route.totalKm - route.completedKm);
  const deltaKm = Math.min(speedKmh * simulatedHours, remainingKm);
  const completedKm = clamp(route.completedKm + deltaKm, 0, route.totalKm);
  const fraction = route.totalKm === 0 ? 1 : completedKm / route.totalKm;
  const point = getPointAlongPolyline(route.waypoints, fraction);

  const capacity = Math.max(vehicle.saltCapacityT, 0.1);
  const saltBurnedT =
    deltaKm * SALT_BURN_T_PER_KM[vehicle.type] * (vehicle.saltLoadPct > 0 ? 1 : 0);
  const saltLoadPct = clamp(
    vehicle.saltLoadPct - (saltBurnedT / capacity) * 100,
    0,
    100,
  );
  const fuelPct = clamp(vehicle.fuelPct - deltaKm * 0.045, 0, 100);
  const isComplete = completedKm >= route.totalKm - 0.001;
  const now = Date.now();

  const updatedVehicle: FleetVehicle = {
    ...vehicle,
    status: isComplete ? 'Available' : 'Active',
    assignedRouteId: isComplete ? null : route.id,
    saltLoadPct: Math.round(saltLoadPct * 10) / 10,
    fuelPct: Math.round(fuelPct * 10) / 10,
    odometerKm: Math.round((vehicle.odometerKm + deltaKm) * 10) / 10,
    distanceTodayKm: Math.round((vehicle.distanceTodayKm + deltaKm) * 10) / 10,
    saltUsedTodayT:
      Math.round((vehicle.saltUsedTodayT + saltBurnedT) * 100) / 100,
    telemetry: {
      lat: point.lat,
      lng: point.lng,
      headingDeg: Math.round(point.headingDeg),
      speedKmh: isComplete ? 0 : Math.round(speedKmh),
      lastPingEst: formatTorontoTime(new Date(now)),
    },
  };

  const updatedRoute: FleetRoute = {
    ...route,
    completedKm: Math.round(completedKm * 100) / 100,
    saltUsedT: Math.round((route.saltUsedT + saltBurnedT) * 100) / 100,
    status: isComplete ? 'Completed' : route.status,
    closedAtEst: isComplete ? formatTorontoTime(new Date(now)) : route.closedAtEst,
  };

  return { route: updatedRoute, vehicle: updatedVehicle };
}
