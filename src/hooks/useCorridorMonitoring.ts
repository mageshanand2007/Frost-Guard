import { useCallback, useMemo, useState } from 'react';
import {
  CRITICAL_INFRASTRUCTURE,
  TORONTO_CORRIDORS,
  TORONTO_RISK_ZONES,
} from '@/data/corridorMonitoringData';
import {
  filterCorridors,
  filterIncidentsByCorridorFilters,
  filterRiskZones,
} from '@/services/corridorProcessor';
import type {
  CorridorFilterState,
  GeographicArea,
  MapLayerVisibility,
  RoadCondition,
} from '@/types/corridor';
import type { RiskLevel, WinterIncident } from '@/types/shell';

const INITIAL_FILTERS: CorridorFilterState = {
  riskLevels: [],
  roadConditions: [],
  incidentTypes: [],
  areas: [],
  searchQuery: '',
};

const INITIAL_LAYERS: MapLayerVisibility = {
  corridors: true,
  riskZones: true,
  snowIceAreas: true,
  infrastructure: true,
  incidents: true,
  fleet: true,
  vehicles: false,
  routes: false,
};

function toggleArrayItem<T>(list: T[], item: T): T[] {
  return list.includes(item) ? list.filter((i) => i !== item) : [...list, item];
}

export function useCorridorMonitoring(incidents: WinterIncident[]) {
  const [filters, setFilters] = useState<CorridorFilterState>(INITIAL_FILTERS);
  const [layers, setLayers] = useState<MapLayerVisibility>(INITIAL_LAYERS);
  const [selectedCorridorId, setSelectedCorridorId] = useState<string | null>(
    TORONTO_CORRIDORS[0]?.id ?? null,
  );
  const [selectedZoneId, setSelectedZoneId] = useState<string | null>(null);

  const filteredCorridors = useMemo(
    () => filterCorridors(TORONTO_CORRIDORS, filters, incidents),
    [filters, incidents],
  );

  const filteredZones = useMemo(
    () => filterRiskZones(TORONTO_RISK_ZONES, filters),
    [filters],
  );

  const filteredIncidents = useMemo(
    () => filterIncidentsByCorridorFilters(incidents, filteredCorridors, filters),
    [incidents, filteredCorridors, filters],
  );

  const filteredInfrastructure = useMemo(() => {
    if (filters.areas.length === 0) return CRITICAL_INFRASTRUCTURE;
    return CRITICAL_INFRASTRUCTURE.filter((inf) =>
      filters.areas.includes(inf.area),
    );
  }, [filters.areas]);

  const selectedCorridor = useMemo(
    () =>
      TORONTO_CORRIDORS.find((c) => c.id === selectedCorridorId) ??
      filteredCorridors[0] ??
      null,
    [selectedCorridorId, filteredCorridors],
  );

  const selectedZone = useMemo(
    () => TORONTO_RISK_ZONES.find((z) => z.id === selectedZoneId) ?? null,
    [selectedZoneId],
  );

  const selectCorridor = useCallback((id: string | null) => {
    setSelectedCorridorId(id);
    if (id) setSelectedZoneId(null);
  }, []);

  const selectZone = useCallback((id: string | null) => {
    setSelectedZoneId(id);
    if (id) setSelectedCorridorId(null);
  }, []);

  const toggleRiskLevel = useCallback((level: RiskLevel) => {
    setFilters((prev) => ({
      ...prev,
      riskLevels: toggleArrayItem(prev.riskLevels, level),
    }));
  }, []);

  const toggleRoadCondition = useCallback((condition: RoadCondition) => {
    setFilters((prev) => ({
      ...prev,
      roadConditions: toggleArrayItem(prev.roadConditions, condition),
    }));
  }, []);

  const toggleIncidentType = useCallback((category: WinterIncident['category']) => {
    setFilters((prev) => ({
      ...prev,
      incidentTypes: toggleArrayItem(prev.incidentTypes, category),
    }));
  }, []);

  const toggleArea = useCallback((area: GeographicArea) => {
    setFilters((prev) => ({
      ...prev,
      areas: toggleArrayItem(prev.areas, area),
    }));
  }, []);

  const setSearchQuery = useCallback((searchQuery: string) => {
    setFilters((prev) => ({ ...prev, searchQuery }));
  }, []);

  const resetFilters = useCallback(() => {
    setFilters(INITIAL_FILTERS);
  }, []);

  const toggleLayer = useCallback((key: keyof MapLayerVisibility) => {
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  const activeFilterCount =
    filters.riskLevels.length +
    filters.roadConditions.length +
    filters.incidentTypes.length +
    filters.areas.length +
    (filters.searchQuery.trim() ? 1 : 0);

  return {
    filters,
    layers,
    filteredCorridors,
    filteredZones,
    filteredIncidents,
    filteredInfrastructure,
    selectedCorridor,
    selectedZone,
    activeFilterCount,
    selectCorridor,
    selectZone,
    toggleRiskLevel,
    toggleRoadCondition,
    toggleIncidentType,
    toggleArea,
    setSearchQuery,
    resetFilters,
    toggleLayer,
  };
}
