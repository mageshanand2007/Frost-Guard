export type ThemeMode = 'command-dark' | 'daylight-field';

export type SeverityVariant = 'critical' | 'high' | 'advisory' | 'nominal' | 'stale';

export type RiskLevel = 'Low' | 'Moderate' | 'High' | 'Critical';

export type WorkspaceViewId =
  | 'dashboard'
  | 'live-map'
  | 'monitoring'
  | 'prediction'
  | 'incidents'
  | 'resources'
  | 'reports';

export type OperationsModuleId =
  | 'command-overview'
  | 'live-map'
  | 'corridor-map'
  | 'plow-salt-fleet'
  | 'warming-centres'
  | 'hydro-infra'
  | 'incident-log';

export interface NavRoute {
  id: WorkspaceViewId;
  label: string;
  shortCode: string;
  description: string;
}

export interface KpiSlot {
  id: string;
  label: string;
  unitHint: string;
  sourceName: string;
}

export interface WeatherSummary {
  temperatureC: number;
  locationLabel: string;
  windKmh: number;
  humidityPct: number;
  snowfallCmHr: number;
  riskLevel: RiskLevel;
  conditionLabel: string;
}

export interface WinterIncident {
  id: string;
  title: string;
  corridor: string;
  ward: string;
  category: 'Collision / Black Ice' | 'Plow Delay' | 'Visibility / Squall' | 'Hydro Icing' | 'Warming Surge';
  riskLevel: RiskLevel;
  reportedAgo: string;
  timestampEst: string;
  roadTempC: number;
  assignedUnitId: string | null;
  status: 'Active' | 'Dispatched' | 'Contained';
  summary: string;
  mapX: number; // SVG 0..760 viewBox coordinate
  mapY: number; // SVG 0..440 viewBox coordinate
  corridorId?: string;
  lat?: number;
  lng?: number;
}

export interface ForecastPoint {
  hourOffset: number;
  label: string;
  riskIndex: number; // 0.0 to 1.0
  snowfallCm: number;
  windChillC: number;
}

export interface SubsystemStatus {
  id: string;
  name: string;
  status: 'Online' | 'Degraded';
  detail: string;
  latencyLabel: string;
}

export interface FleetUnit {
  id: string;
  callSign: string;
  type: 'Expressway Plow' | 'Salt Spreader' | 'Hydro Bucket Crew' | 'EMS Cold Unit';
  corridor: string;
  status: 'Deployed' | 'Available' | 'Refilling';
  saltPct: number;
}

export interface SensorNode {
  id: string;
  station: string;
  corridor: string;
  surfaceTempC: number;
  gripIndex: number;
  precipRateMmHr: number;
  status: 'Online' | 'Warning';
}

/** Operational alert lifecycle. Mirrors the alerts.status column (see migration 20261216100000). */
export type AlertStatus = 'Open' | 'Acknowledged' | 'Resolved';

export interface AlertRecord {
  id: string;
  createdAt: string;
  title: string;
  corridor: string;
  riskLevel: RiskLevel;
  channel: 'City 311' | 'Toronto Hydro' | 'EMS CAD' | 'Internal';
  incidentId: string | null;
  status: AlertStatus;
  /** Normalised corridor + title. Only one live alert may share a key. */
  dedupeKey: string;
  acknowledgedAt: string | null;
  resolvedAt: string | null;
  /** 'weather' for alerts issued by the weather sync; absent or 'operator' for dispatcher alerts. */
  source?: 'operator' | 'weather';
  /** Human-readable basis for the alert (weather alerts). */
  detail?: string;
}

/** WeatherAPI alert mirrored by the weather-sync function. Read-only in the dashboard. */
export interface WeatherAlertRecord {
  id: string;
  headline: string;
  severity: string | null;
  event: string | null;
  effective: string | null;
  expires: string | null;
}
