import type { KpiSlot, NavRoute } from '@/types/shell';

export const NAV_ROUTES: NavRoute[] = [
  {
    id: 'overview',
    label: 'Command Overview',
    shortCode: 'CMD',
    description: 'Citywide Toronto winter operations shell and dispatch queue',
  },
  {
    id: 'corridor-map',
    label: 'Corridor Map',
    shortCode: 'MAP',
    description: 'Gardiner Expressway, DVP, Hwy 401, and TTC surface corridors',
  },
  {
    id: 'fleet-dispatch',
    label: 'Plow & Salt Fleet',
    shortCode: 'FLT',
    description: 'Municipal winter maintenance vehicle routing and AVL status',
  },
  {
    id: 'warming-centres',
    label: 'Warming Centres',
    shortCode: 'SHL',
    description: 'City of Toronto shelter & warming centre capacity tracking',
  },
  {
    id: 'hydro-grid',
    label: 'Hydro & Infra',
    shortCode: 'PWR',
    description: 'Toronto Hydro feeder alerts and critical winter infrastructure',
  },
  {
    id: 'incident-log',
    label: 'Incident Log',
    shortCode: 'LOG',
    description: 'Audit trail and closed-incident operational archive',
  },
];

export const KPI_SLOTS: KpiSlot[] = [
  {
    id: 'active-incidents',
    label: 'Active Incidents',
    unitHint: 'CAD',
    sourceName: 'Dispatch feed',
  },
  {
    id: 'corridors-restricted',
    label: 'Corridors Restricted',
    unitHint: 'ARTERIAL',
    sourceName: 'Traffic ops',
  },
  {
    id: 'units-deployed',
    label: 'Units Deployed',
    unitHint: 'AVL',
    sourceName: 'Fleet telemetry',
  },
  {
    id: 'warming-capacity',
    label: 'Warming Capacity',
    unitHint: 'SITES',
    sourceName: 'Shelter ops',
  },
  {
    id: 'toronto-weather',
    label: 'Toronto Weather',
    unitHint: 'ECCC',
    sourceName: 'Weather stream',
  },
];
