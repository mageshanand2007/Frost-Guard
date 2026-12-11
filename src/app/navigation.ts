import type { NavRoute } from '@/types/shell';

export const NAV_ROUTES: NavRoute[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    shortCode: 'CMD',
    description: 'Toronto winter risk intelligence, corridor map, and live dispatch overview',
  },
  {
    id: 'monitoring',
    label: 'Monitoring',
    shortCode: 'MON',
    description: 'Live RWIS road weather stations, hydro feeders, and corridor telemetry',
  },
  {
    id: 'prediction',
    label: 'Prediction',
    shortCode: 'PRD',
    description: '72-hour winter storm accumulation, black-ice risk, and wind-chill modeling',
  },
  {
    id: 'incidents',
    label: 'Incidents',
    shortCode: 'INC',
    description: 'Active Toronto winter emergency incidents, severity triage, and dispatch',
  },
  {
    id: 'resources',
    label: 'Resources',
    shortCode: 'RES',
    description: 'Snowplow & salt fleet deployment and City of Toronto warming centres',
  },
  {
    id: 'reports',
    label: 'Reports',
    shortCode: 'RPT',
    description: 'Shift operational summaries and downloadable winter response logs',
  },
];
