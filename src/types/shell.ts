export type ThemeMode = 'command-dark' | 'daylight-field';

export type SeverityVariant = 'critical' | 'high' | 'advisory' | 'nominal' | 'stale';

export type WorkspaceViewId =
  | 'overview'
  | 'corridor-map'
  | 'fleet-dispatch'
  | 'warming-centres'
  | 'hydro-grid'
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
