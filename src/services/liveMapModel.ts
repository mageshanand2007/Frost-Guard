import type {
  CriticalInfrastructure,
  DataProvenance,
  FleetPosition,
  WarmingCentre,
  WeatherRiskZone,
  WinterCorridor,
} from '@/types/corridor';
import type { FleetRoute, FleetVehicle } from '@/types/fleet';
import type { RiskLevel, WinterIncident } from '@/types/shell';

/**
 * Pure view-model for the Live Map. No React, no network: everything here is
 * derived from rows that were read from Supabase, so the map never falls back
 * to bundled sample data on its own.
 */

/** Generous box around Toronto and the GTA. Points outside it are treated as bad data and not drawn. */
export const GTA_BOUNDS = { south: 43.2, north: 44.3, west: -80.3, east: -78.6 } as const;

/** Infrastructure rows of this kind are drawn from the warming_centres table instead, to avoid duplicate markers. */
const WARMING_INFRASTRUCTURE_KIND = 'Warming Centre';

export type RiskFilter = RiskLevel | 'All';

export function isHighRisk(level: RiskLevel): boolean {
  return level === 'High' || level === 'Critical';
}

/** True only for finite coordinates inside the GTA box. (0, 0) and out-of-range values are rejected. */
export function isPlottableLatLng(lat: unknown, lng: unknown): lat is number {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= GTA_BOUNDS.south &&
    lat <= GTA_BOUNDS.north &&
    lng >= GTA_BOUNDS.west &&
    lng <= GTA_BOUNDS.east
  );
}

/** Returns [lat, lng] when the point can be drawn, otherwise null. Narrows both values for the caller. */
export function asPlottable(lat: unknown, lng: unknown): [number, number] | null {
  if (typeof lng !== 'number' || !isPlottableLatLng(lat, lng)) return null;
  return [lat, lng];
}

/** A polyline needs at least two plottable points to be drawn. Invalid points are dropped. */
export function plottablePolyline(points: [number, number][] | undefined | null): [number, number][] {
  return (points ?? []).filter(
    (point): point is [number, number] => Array.isArray(point) && isPlottableLatLng(point[0], point[1]),
  );
}

export interface PositionSourceLabel {
  /** Short label shown on markers and in popups. */
  label: 'Live GPS' | 'Simulated GPS';
  /** True for everything that is not verified live telemetry. */
  simulated: boolean;
}

/**
 * Labels a position honestly. A position is only called live when its provenance
 * says it was verified live. Sample and simulated records are always labelled simulated.
 */
export function describePositionSource(provenance: DataProvenance | null | undefined): PositionSourceLabel {
  if (provenance?.sourceKind === 'verified-live') {
    return { label: 'Live GPS', simulated: false };
  }
  return { label: 'Simulated GPS', simulated: true };
}

/** Vehicle telemetry in this app is produced by the in-browser simulator, so it is always labelled simulated. */
export const VEHICLE_TELEMETRY_SOURCE: PositionSourceLabel = { label: 'Simulated GPS', simulated: true };

export interface LiveMapInput {
  corridors: WinterCorridor[];
  riskZones: WeatherRiskZone[];
  infrastructure: CriticalInfrastructure[];
  warmingCentres: WarmingCentre[];
  incidents: WinterIncident[];
  fleetPositions: FleetPosition[];
  vehicles: FleetVehicle[];
  routes: FleetRoute[];
}

export interface LiveMapModel {
  corridors: WinterCorridor[];
  highRiskCorridors: WinterCorridor[];
  riskZones: WeatherRiskZone[];
  infrastructure: CriticalInfrastructure[];
  warmingCentres: WarmingCentre[];
  /** Incidents with a plottable location. */
  incidents: WinterIncident[];
  /** Open incidents that have no usable coordinates. They are listed, never placed on an invented location. */
  unplacedIncidents: WinterIncident[];
  fleetPositions: FleetPosition[];
  vehicles: FleetVehicle[];
  /** Vehicles whose telemetry has no plottable location. */
  unplacedVehicles: FleetVehicle[];
  routes: FleetRoute[];
}

/** Apply the risk filter the same way for corridors, zones and incidents. */
function matchesRisk(level: RiskLevel, filter: RiskFilter): boolean {
  return filter === 'All' || level === filter;
}

/**
 * Build the drawable model from Supabase rows.
 * Filtering is by risk only; layer show/hide is a rendering concern handled by the map.
 */
export function buildLiveMapModel(input: LiveMapInput, risk: RiskFilter = 'All'): LiveMapModel {
  const corridors = input.corridors.filter((c) => matchesRisk(c.riskLevel, risk));
  const incidents = input.incidents.filter((i) => matchesRisk(i.riskLevel, risk));
  const placed = incidents.filter((i) => isPlottableLatLng(i.lat, i.lng));
  const unplacedIncidents = incidents.filter(
    (i) => i.status !== 'Contained' && !isPlottableLatLng(i.lat, i.lng),
  );
  const vehicles = input.vehicles.filter((v) => isPlottableLatLng(v.telemetry?.lat, v.telemetry?.lng));
  const unplacedVehicles = input.vehicles.filter(
    (v) => !isPlottableLatLng(v.telemetry?.lat, v.telemetry?.lng),
  );

  return {
    corridors,
    highRiskCorridors: corridors.filter((c) => isHighRisk(c.riskLevel)),
    riskZones: input.riskZones.filter((z) => matchesRisk(z.riskLevel, risk)),
    infrastructure: input.infrastructure.filter(
      (x) => x.kind !== WARMING_INFRASTRUCTURE_KIND && isPlottableLatLng(x.lat, x.lng),
    ),
    warmingCentres: input.warmingCentres.filter((w) => isPlottableLatLng(w.lat, w.lng)),
    incidents: placed,
    unplacedIncidents,
    fleetPositions: input.fleetPositions.filter((p) => isPlottableLatLng(p.lat, p.lng)),
    vehicles,
    unplacedVehicles,
    routes: input.routes.filter((r) => r.waypoints.some((p) => isPlottableLatLng(p.lat, p.lng))),
  };
}

/** Human-readable "why nothing is on the map" text for an empty layer, or null when there is data. */
export function emptyLayerMessage(layer: string, rawCount: number, shownCount: number): string | null {
  if (shownCount > 0) return null;
  if (rawCount === 0) return `No ${layer} in the database yet.`;
  return `${layer[0].toUpperCase()}${layer.slice(1)} exist but none match the current filters or have valid coordinates.`;
}
