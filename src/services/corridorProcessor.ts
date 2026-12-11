import type {
  CorridorFilterState,
  WeatherRiskZone,
  WinterCorridor,
} from '@/types/corridor';
import type { RiskLevel, WinterIncident } from '@/types/shell';

export interface RiskVisualConfig {
  level: RiskLevel;
  hex: string;
  fillHex: string;
  badgeClass: string;
  label: string;
}

const RISK_COLOR_MAP: Record<RiskLevel, RiskVisualConfig> = {
  Low: {
    level: 'Low',
    hex: '#22C55E',
    fillHex: '#22C55E',
    badgeClass: 'bg-status-nominal-bg border-status-nominal-border text-status-nominal',
    label: 'Low Risk',
  },
  Moderate: {
    level: 'Moderate',
    hex: '#EAB308',
    fillHex: '#EAB308',
    badgeClass: 'bg-sev-high-bg border-sev-high-border text-sev-high',
    label: 'Moderate Risk',
  },
  High: {
    level: 'High',
    hex: '#F97316',
    fillHex: '#F97316',
    badgeClass: 'bg-sev-high-bg border-sev-high-border text-sev-high',
    label: 'High Risk',
  },
  Critical: {
    level: 'Critical',
    hex: '#EF4444',
    fillHex: '#EF4444',
    badgeClass: 'bg-sev-critical-bg border-sev-critical-border text-sev-critical',
    label: 'Critical Risk',
  },
};

export function getRiskColorConfig(level: RiskLevel): RiskVisualConfig {
  return RISK_COLOR_MAP[level];
}

export function getCorridorActiveIncidents(
  corridor: WinterCorridor,
  incidents: WinterIncident[],
): WinterIncident[] {
  return incidents.filter((inc) => {
    if (inc.status === 'Contained') return false;
    if (inc.corridorId && inc.corridorId === corridor.id) return true;
    const corridorKey = corridor.shortName.toLowerCase();
    const incText = `${inc.corridor} ${inc.title}`.toLowerCase();
    if (corridor.id === 'COR-GAR' && incText.includes('gardiner')) return true;
    if (corridor.id === 'COR-DVP' && (incText.includes('dvp') || incText.includes('don valley'))) return true;
    if (corridor.id === 'COR-401' && incText.includes('401')) return true;
    if (corridor.id === 'COR-427' && (incText.includes('427') || incText.includes('rexdale') || incText.includes('etobicoke'))) return true;
    if (corridor.id === 'COR-LKS' && incText.includes('lake shore')) return true;
    if (corridor.id === 'COR-KNG' && incText.includes('kingston')) return true;
    if (corridor.id === 'COR-YNG' && incText.includes('yonge') && !incText.includes('401')) return true;
    return incText.includes(corridorKey);
  });
}

export function filterCorridors(
  corridors: WinterCorridor[],
  filters: CorridorFilterState,
  incidents: WinterIncident[],
): WinterCorridor[] {
  const q = filters.searchQuery.trim().toLowerCase();

  return corridors.filter((corridor) => {
    if (
      filters.riskLevels.length > 0 &&
      !filters.riskLevels.includes(corridor.riskLevel)
    ) {
      return false;
    }

    if (
      filters.roadConditions.length > 0 &&
      !filters.roadConditions.includes(corridor.roadCondition)
    ) {
      return false;
    }

    if (
      filters.areas.length > 0 &&
      !filters.areas.includes(corridor.area)
    ) {
      return false;
    }

    if (filters.incidentTypes.length > 0) {
      const activeForCorridor = getCorridorActiveIncidents(corridor, incidents);
      const matchesType = activeForCorridor.some((inc) =>
        filters.incidentTypes.includes(inc.category),
      );
      if (!matchesType) return false;
    }

    if (q) {
      const hay = `${corridor.name} ${corridor.shortName} ${corridor.area} ${corridor.roadCondition}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }

    return true;
  });
}

export function filterRiskZones(
  zones: WeatherRiskZone[],
  filters: CorridorFilterState,
): WeatherRiskZone[] {
  return zones.filter((zone) => {
    if (
      filters.riskLevels.length > 0 &&
      !filters.riskLevels.includes(zone.riskLevel)
    ) {
      return false;
    }
    if (filters.areas.length > 0 && !filters.areas.includes(zone.area)) {
      return false;
    }
    return true;
  });
}

export function filterIncidentsByCorridorFilters(
  incidents: WinterIncident[],
  corridors: WinterCorridor[],
  filters: CorridorFilterState,
): WinterIncident[] {
  const allowedCorridorIds = new Set(corridors.map((c) => c.id));
  return incidents.filter((inc) => {
    if (
      filters.riskLevels.length > 0 &&
      !filters.riskLevels.includes(inc.riskLevel)
    ) {
      return false;
    }
    if (
      filters.incidentTypes.length > 0 &&
      !filters.incidentTypes.includes(inc.category)
    ) {
      return false;
    }
    if (
      filters.roadConditions.length > 0 ||
      filters.areas.length > 0 ||
      filters.searchQuery.trim()
    ) {
      // Check if incident maps to any filtered corridor
      const matchesCorridor = corridors.some((c) =>
        getCorridorActiveIncidents(c, [inc]).length > 0,
      );
      if (inc.corridorId && !allowedCorridorIds.has(inc.corridorId)) {
        return false;
      }
      if (!matchesCorridor) return false;
    }
    return true;
  });
}
