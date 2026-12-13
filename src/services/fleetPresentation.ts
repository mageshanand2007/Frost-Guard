import type { SeverityVariant } from '@/types/shell';
import type { FleetRouteStatus, FleetVehicleStatus } from '@/types/fleet';

export interface FleetStatusVisual {
  hex: string;
  badgeClass: string;
  label: string;
  description: string;
}

export const FLEET_STATUS_VISUALS: Record<
  FleetVehicleStatus,
  FleetStatusVisual
> = {
  Active: {
    hex: '#0E9C70',
    badgeClass:
      'bg-status-nominal-bg border-status-nominal-border text-status-nominal',
    label: 'Active',
    description: 'Deployed on an assigned winter route',
  },
  Available: {
    hex: '#168BEB',
    badgeClass: 'bg-sev-advisory-bg border-sev-advisory-border text-sev-advisory',
    label: 'Available',
    description: 'Depot-ready for dispatch',
  },
  Maintenance: {
    hex: '#D97706',
    badgeClass: 'bg-sev-high-bg border-sev-high-border text-sev-high',
    label: 'Maintenance',
    description: 'In service bay or awaiting parts',
  },
  Offline: {
    hex: '#60758D',
    badgeClass: 'bg-status-stale-bg border-status-stale-border text-status-stale',
    label: 'Offline',
    description: 'Out of service / no telemetry',
  },
};

export const FLEET_STATUS_ORDER: FleetVehicleStatus[] = [
  'Active',
  'Available',
  'Maintenance',
  'Offline',
];

export function getVehicleStatusVariant(
  status: FleetVehicleStatus,
): SeverityVariant {
  if (status === 'Active') return 'nominal';
  if (status === 'Available') return 'advisory';
  if (status === 'Maintenance') return 'high';
  return 'stale';
}

export const ROUTE_STATUS_VISUALS: Record<
  FleetRouteStatus,
  { hex: string; badgeClass: string }
> = {
  Unassigned: {
    hex: '#60758D',
    badgeClass:
      'bg-status-stale-bg border-status-stale-border text-status-stale',
  },
  Assigned: {
    hex: '#168BEB',
    badgeClass:
      'bg-sev-advisory-bg border-sev-advisory-border text-sev-advisory',
  },
  'In Progress': {
    hex: '#0E9C70',
    badgeClass:
      'bg-status-nominal-bg border-status-nominal-border text-status-nominal',
  },
  Completed: {
    hex: '#16A34A',
    badgeClass:
      'bg-status-nominal-bg border-status-nominal-border text-status-nominal',
  },
};

export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function clampPct(value: number): number {
  return Math.min(100, Math.max(0, value));
}

export function getFluidBarColor(pct: number): string {
  if (pct <= 20) return '#EF4444';
  if (pct <= 40) return '#F97316';
  if (pct <= 60) return '#D97706';
  return '#16A34A';
}

export function getHealthBarColor(pct: number): string {
  if (pct < 60) return '#EF4444';
  if (pct < 80) return '#F97316';
  if (pct < 90) return '#D97706';
  return '#16A34A';
}
