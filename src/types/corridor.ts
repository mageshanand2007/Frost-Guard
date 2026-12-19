import type { RiskLevel, WinterIncident } from '@/types/shell';

export type DataSourceKind = 'sample' | 'verified-live';

export interface DataProvenance {
  sourceKind: DataSourceKind;
  sourceName: string;
  verifiedAt: string | null;
}

export type GeographicArea =
  | 'Downtown / Waterfront'
  | 'Etobicoke'
  | 'Midtown / Don Valley'
  | 'North York'
  | 'Scarborough';

export type RoadCondition =
  | 'Bare & Wet'
  | 'Slushy'
  | 'Snow-Covered'
  | 'Black Ice'
  | 'Icy / Restricted';

export interface LatLngPoint {
  lat: number;
  lng: number;
}

/** Where a corridor's weather-derived fields came from. Written by the weather-sync function. */
export interface CorridorWeatherBasis {
  source: string;
  location: string;
  observedAt: string;
  forecastDate: string;
  activeHazards: string[];
  note: string;
}

export interface WinterCorridor {
  id: string;
  name: string;
  shortName: string;
  area: GeographicArea;
  riskLevel: RiskLevel;
  riskScore: number; // 0.0 to 1.0
  roadCondition: RoadCondition;
  temperatureC: number;
  windChillC: number;
  snowAccumulationCm: number;
  iceProbabilityPct: number;
  lastUpdatedEst: string;
  coordinates: [number, number][]; // [lat, lng]
  center: [number, number];
  notes: string;
  provenance: DataProvenance;
  /** Set once the weather sync has applied a forecast to this corridor. */
  weatherBasis?: CorridorWeatherBasis;
}

export interface WeatherRiskZone {
  id: string;
  name: string;
  area: GeographicArea;
  riskLevel: RiskLevel;
  kind: 'weather-risk' | 'snow-ice-affected';
  snowAffectedKm2: number;
  iceProbabilityPct: number;
  temperatureC: number;
  lastUpdatedEst: string;
  summary: string;
  polygon: [number, number][]; // [lat, lng]
  provenance: DataProvenance;
}

export type InfrastructureKind =
  | 'Hydro Substation'
  | 'Warming Centre'
  | 'Transit Hub'
  | 'Hospital Access'
  | 'Salt Depot';

export interface CriticalInfrastructure {
  id: string;
  name: string;
  kind: InfrastructureKind;
  area: GeographicArea;
  corridorId: string;
  lat: number;
  lng: number;
  status: 'Operational' | 'Elevated Load' | 'Icing Watch';
  detail: string;
  provenance: DataProvenance;
}

export interface WarmingCentre {
  id: string;
  name: string;
  address: string;
  area: GeographicArea;
  capacity: number;
  occupied: number;
  status: 'Open' | 'Near Capacity' | 'Standby';
  lat: number;
  lng: number;
  provenance: DataProvenance;
}

export interface FleetPosition {
  unitId: string;
  corridorId: string;
  lat: number;
  lng: number;
  speedKmh: number;
  headingDeg: number;
  lastPingEst: string;
  provenance: DataProvenance;
}

export interface CorridorFilterState {
  riskLevels: RiskLevel[];
  roadConditions: RoadCondition[];
  incidentTypes: WinterIncident['category'][];
  areas: GeographicArea[];
  searchQuery: string;
}

export interface MapLayerVisibility {
  corridors: boolean;
  riskZones: boolean;
  snowIceAreas: boolean;
  infrastructure: boolean;
  incidents: boolean;
  fleet: boolean;
  vehicles: boolean;
  routes: boolean;
  /** Optional: highlights High/Critical corridors. Absent means off, so existing maps are unchanged. */
  highRiskCorridors?: boolean;
  /** Optional: warming centre markers. Absent means off, so existing maps are unchanged. */
  warmingCentres?: boolean;
}
