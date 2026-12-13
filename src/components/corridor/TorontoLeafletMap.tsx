import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Crosshair, Minus, Plus } from '@phosphor-icons/react';
import { getRiskColorConfig } from '@/services/corridorProcessor';
import {
  escapeHtml,
  FLEET_STATUS_VISUALS,
  ROUTE_STATUS_VISUALS,
} from '@/services/fleetPresentation';
import { getRouteProgressPolyline } from '@/services/fleetSimulator';
import type {
  CriticalInfrastructure,
  FleetPosition,
  MapLayerVisibility,
  WeatherRiskZone,
  WinterCorridor,
} from '@/types/corridor';
import type { FleetRoute, FleetVehicle } from '@/types/fleet';
import type { FleetUnit, ThemeMode, WinterIncident } from '@/types/shell';

interface TorontoLeafletMapProps {
  theme: ThemeMode;
  corridors: WinterCorridor[];
  zones: WeatherRiskZone[];
  infrastructure: CriticalInfrastructure[];
  incidents: WinterIncident[];
  fleet: FleetUnit[];
  fleetPositions: FleetPosition[];
  layers: MapLayerVisibility;
  selectedCorridorId: string | null;
  selectedZoneId: string | null;
  selectedIncidentId: string | null;
  onSelectCorridor: (id: string) => void;
  onSelectZone: (id: string) => void;
  onSelectIncident: (incident: WinterIncident) => void;
  /** Rich fleet vehicles rendered with their simulated GPS position. */
  vehicles?: FleetVehicle[];
  /** Winter operations routes drawn over the corridor map. */
  routes?: FleetRoute[];
  selectedVehicleId?: string | null;
  selectedRouteId?: string | null;
  onSelectVehicle?: (id: string) => void;
  onSelectRoute?: (id: string) => void;
  heightClass?: string;
}

const TORONTO_CENTER: [number, number] = [43.702, -79.385];
const DEFAULT_ZOOM = 11;

// Approximate Lake Ontario & Toronto shoreline reference polygon for offline resilience
const TORONTO_LAND_OUTLINE: [number, number][] = [
  [43.58, -79.64],
  [43.82, -79.64],
  [43.85, -79.12],
  [43.78, -79.12],
  [43.71, -79.22],
  [43.66, -79.31],
  [43.63, -79.36],
  [43.63, -79.42],
  [43.61, -79.49],
  [43.58, -79.55],
];

export function TorontoLeafletMap({
  theme,
  corridors,
  zones,
  infrastructure,
  incidents,
  fleet,
  fleetPositions,
  layers,
  selectedCorridorId,
  selectedZoneId,
  selectedIncidentId,
  onSelectCorridor,
  onSelectZone,
  onSelectIncident,
  vehicles = [],
  routes = [],
  selectedVehicleId = null,
  selectedRouteId = null,
  onSelectVehicle,
  onSelectRoute,
  heightClass = 'h-[420px] sm:h-[480px]',
}: TorontoLeafletMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const baseLandLayerRef = useRef<L.Polygon | null>(null);
  const overlayGroupsRef = useRef<{
    zones: L.LayerGroup;
    snowIce: L.LayerGroup;
    corridors: L.LayerGroup;
    infrastructure: L.LayerGroup;
    incidents: L.LayerGroup;
    fleet: L.LayerGroup;
    routes: L.LayerGroup;
    vehicles: L.LayerGroup;
  } | null>(null);

  const [zoomLevel, setZoomLevel] = useState(DEFAULT_ZOOM);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: TORONTO_CENTER,
      zoom: DEFAULT_ZOOM,
      minZoom: 10,
      maxZoom: 16,
      zoomControl: false,
      attributionControl: true,
    });

    const baseLand = L.polygon(TORONTO_LAND_OUTLINE, {
      color: 'rgba(148, 163, 184, 0.25)',
      weight: 1,
      fillColor: '#0C2438',
      fillOpacity: 0.55,
      interactive: false,
    }).addTo(map);

    const groups = {
      zones: L.layerGroup().addTo(map),
      snowIce: L.layerGroup().addTo(map),
      corridors: L.layerGroup().addTo(map),
      infrastructure: L.layerGroup().addTo(map),
      incidents: L.layerGroup().addTo(map),
      fleet: L.layerGroup().addTo(map),
      routes: L.layerGroup().addTo(map),
      vehicles: L.layerGroup().addTo(map),
    };

    map.on('zoomend', () => {
      setZoomLevel(map.getZoom());
    });

    mapRef.current = map;
    baseLandLayerRef.current = baseLand;
    overlayGroupsRef.current = groups;

    return () => {
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      baseLandLayerRef.current = null;
      overlayGroupsRef.current = null;
    };
  }, []);

  // Sync base tile theme (Command Dark vs Daylight Field)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    const tileUrl = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

    const tiles = L.tileLayer(tileUrl, {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
    });

    tiles.addTo(map);
    tileLayerRef.current = tiles;

    if (baseLandLayerRef.current) {
      baseLandLayerRef.current.setStyle({
        fillColor: theme === 'command-dark' ? '#0C2438' : '#EBF2FA',
        color:
          theme === 'command-dark'
            ? 'rgba(148, 163, 184, 0.25)'
            : 'rgba(15, 23, 42, 0.16)',
      });
    }
  }, [theme]);

  // Render dynamic layers
  useEffect(() => {
    const groups = overlayGroupsRef.current;
    const map = mapRef.current;
    if (!groups || !map) return;

    Object.values(groups).forEach((g) => g.clearLayers());

    // 1 & 2. Weather Risk Zones & Snow/Ice-Affected Areas
    zones.forEach((zone) => {
      const isSnowIce = zone.kind === 'snow-ice-affected';
      if (isSnowIce && !layers.snowIceAreas) return;
      if (!isSnowIce && !layers.riskZones) return;

      const cfg = getRiskColorConfig(zone.riskLevel);
      const isSelected = zone.id === selectedZoneId;

      const poly = L.polygon(zone.polygon, {
        color: cfg.hex,
        weight: isSelected ? 2.5 : 1.4,
        dashArray: isSnowIce ? '6 4' : undefined,
        fillColor: cfg.fillHex,
        fillOpacity: isSelected ? 0.28 : isSnowIce ? 0.18 : 0.14,
      });

      poly.bindTooltip(
        `<strong>${zone.name}</strong><br/>${cfg.label} · Ice ${zone.iceProbabilityPct}% · ${zone.snowAffectedKm2} km²`,
        { className: 'fg-leaflet-tooltip', sticky: true },
      );

      poly.on('click', () => {
        onSelectZone(zone.id);
      });

      poly.addTo(isSnowIce ? groups.snowIce : groups.zones);
    });

    // 3. Toronto Road Corridors
    if (layers.corridors) {
      corridors.forEach((corridor) => {
        const cfg = getRiskColorConfig(corridor.riskLevel);
        const isSelected = corridor.id === selectedCorridorId;

        if (isSelected) {
          L.polyline(corridor.coordinates, {
            color: '#FFFFFF',
            weight: 9,
            opacity: 0.32,
            interactive: false,
          }).addTo(groups.corridors);
        }

        const line = L.polyline(corridor.coordinates, {
          color: cfg.hex,
          weight: isSelected ? 5.5 : 4,
          opacity: isSelected ? 1 : 0.85,
        });

        line.bindTooltip(
          `<strong>${corridor.shortName}</strong> (${corridor.roadCondition})<br/>${cfg.label} · ${corridor.temperatureC} °C · Snow ${corridor.snowAccumulationCm} cm`,
          { className: 'fg-leaflet-tooltip', sticky: true },
        );

        line.on('click', () => {
          onSelectCorridor(corridor.id);
        });

        line.addTo(groups.corridors);
      });
    }

    // 4. Critical Infrastructure Markers
    if (layers.infrastructure) {
      infrastructure.forEach((inf) => {
        const color =
          inf.status === 'Icing Watch'
            ? '#F97316'
            : inf.status === 'Elevated Load'
              ? '#EAB308'
              : '#38BDF8';

        const marker = L.circleMarker([inf.lat, inf.lng], {
          radius: 6,
          color: '#FFFFFF',
          weight: 1.5,
          fillColor: color,
          fillOpacity: 0.95,
        });

        marker.bindTooltip(
          `<strong>${inf.name}</strong><br/>${inf.kind} · ${inf.status}`,
          { className: 'fg-leaflet-tooltip' },
        );

        marker.on('click', () => {
          onSelectCorridor(inf.corridorId);
        });

        marker.addTo(groups.infrastructure);
      });
    }

    // 5. Incident Locations
    if (layers.incidents) {
      incidents.forEach((inc) => {
        if (inc.lat === undefined || inc.lng === undefined) return;
        const cfg = getRiskColorConfig(inc.riskLevel);
        const isSelected = inc.id === selectedIncidentId;

        const icon = L.divIcon({
          className: '',
          iconSize: [28, 28],
          iconAnchor: [14, 18],
          html: `<div style="display:flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:9999px;${
            isSelected ? 'box-shadow:0 0 0 2px #4ADE80;' : ''
          }">
            <svg width="24" height="22" viewBox="0 0 26 24" fill="none">
              <path d="M13 2L24 21H2L13 2Z" fill="${cfg.hex}" stroke="#FFFFFF" stroke-width="1.8" stroke-linejoin="round"/>
              <rect x="12" y="8" width="2" height="6" rx="1" fill="#FFFFFF"/>
              <circle cx="13" cy="17" r="1.2" fill="#FFFFFF"/>
            </svg>
          </div>`,
        });

        const marker = L.marker([inc.lat, inc.lng], { icon });
        marker.bindTooltip(
          `<strong>${inc.id}</strong> · ${inc.title}<br/>${inc.riskLevel} · ${inc.status}`,
          { className: 'fg-leaflet-tooltip' },
        );
        marker.on('click', () => onSelectIncident(inc));
        marker.addTo(groups.incidents);
      });
    }

    // 6. Fleet Positions
    if (layers.fleet) {
      fleetPositions.forEach((pos) => {
        const unit = fleet.find((u) => u.id === pos.unitId);
        const isDeployed = unit?.status === 'Deployed';
        const dotColor = isDeployed ? '#4ADE80' : '#38BDF8';

        const icon = L.divIcon({
          className: '',
          iconSize: [74, 22],
          iconAnchor: [37, 11],
          html: `<div style="display:inline-flex;align-items:center;gap:4px;padding:2px 6px;border-radius:9999px;background:rgba(6,21,34,0.92);border:1px solid ${dotColor};color:#F4F8FC;font-family:'JetBrains Mono',monospace;font-size:10px;font-weight:600;white-space:nowrap;box-shadow:0 2px 8px rgba(0,0,0,0.45);">
            <span style="width:6px;height:6px;border-radius:9999px;background:${dotColor};display:inline-block;"></span>
            <span>${pos.unitId}</span>
          </div>`,
        });

        const marker = L.marker([pos.lat, pos.lng], { icon });
        marker.bindTooltip(
          `<strong>${unit?.callSign ?? pos.unitId}</strong> (${unit?.type ?? 'Fleet'})<br/>${unit?.status ?? 'Active'} · ${pos.speedKmh} km/h · Ping ${pos.lastPingEst}`,
          { className: 'fg-leaflet-tooltip' },
        );
        marker.on('click', () => {
          onSelectCorridor(pos.corridorId);
        });
        marker.addTo(groups.fleet);
      });
    }

    // 7. Fleet Operations Routes (assigned, in-progress and completed)
    if (layers.routes) {
      routes.forEach((route) => {
        if (route.waypoints.length < 2) return;
        const visual = ROUTE_STATUS_VISUALS[route.status];
        const isSelected = route.id === selectedRouteId;
        const latlngs = route.waypoints.map(
          (point) => [point.lat, point.lng] as [number, number],
        );

        const baseLine = L.polyline(latlngs, {
          color: visual.hex,
          weight: isSelected ? 5 : 3,
          opacity: route.status === 'Completed' ? 0.35 : 0.62,
          dashArray: route.status === 'Assigned' ? '7 6' : undefined,
        });

        baseLine.bindTooltip(
          `<strong>${escapeHtml(route.code)}</strong> · ${escapeHtml(route.name)}<br/>${route.status} · ${route.completedKm.toFixed(1)} / ${route.totalKm.toFixed(1)} km${
            route.assignedVehicleId
              ? ` · ${escapeHtml(route.assignedVehicleId)}`
              : ''
          }`,
          { className: 'fg-leaflet-tooltip', sticky: true },
        );
        baseLine.on('click', () => {
          onSelectRoute?.(route.id);
        });
        baseLine.addTo(groups.routes);

        if (route.completedKm > 0 && route.totalKm > 0) {
          const progress = getRouteProgressPolyline(
            route.waypoints,
            route.completedKm / route.totalKm,
          );
          if (progress.length > 1) {
            L.polyline(
              progress.map(
                (point) => [point.lat, point.lng] as [number, number],
              ),
              {
                color: visual.hex,
                weight: isSelected ? 6.5 : 4.5,
                opacity: 0.95,
                interactive: false,
              },
            ).addTo(groups.routes);
          }
        }
      });
    }

    // 8. Simulated fleet vehicles (GPS-style AVL markers)
    if (layers.vehicles) {
      vehicles.forEach((vehicle) => {
        const visual = FLEET_STATUS_VISUALS[vehicle.status];
        const isSelected = vehicle.id === selectedVehicleId;
        const route = routes.find(
          (candidate) => candidate.id === vehicle.assignedRouteId,
        );

        const icon = L.divIcon({
          className: '',
          iconSize: [34, 34],
          iconAnchor: [17, 17],
          html: `<div style="position:relative;width:34px;height:34px;display:flex;align-items:center;justify-content:center;">
            <span style="position:absolute;top:-5px;left:50%;width:0;height:0;transform:translateX(-50%) rotate(${vehicle.telemetry.headingDeg}deg);border-left:4px solid transparent;border-right:4px solid transparent;border-bottom:7px solid ${visual.hex};opacity:0.9;"></span>
            <div style="width:26px;height:26px;border-radius:8px;background:${visual.hex};border:2px solid #FFFFFF;box-shadow:${
              isSelected
                ? `0 0 0 3px rgba(255,255,255,0.72), 0 0 16px ${visual.hex}`
                : '0 2px 8px rgba(0,0,0,0.5)'
            };display:flex;align-items:center;justify-content:center;">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M3 7h9v8H3V7Zm9 3h4l3 3v2h-7v-5Z" fill="#061522"/>
                <circle cx="7" cy="17" r="1.6" fill="#061522"/>
                <circle cx="16" cy="17" r="1.6" fill="#061522"/>
              </svg>
            </div>
          </div>`,
        });

        const marker = L.marker(
          [vehicle.telemetry.lat, vehicle.telemetry.lng],
          {
            icon,
            zIndexOffset: isSelected ? 1000 : 0,
          },
        );

        marker.bindTooltip(
          `<strong>${escapeHtml(vehicle.callSign)}</strong> · ${escapeHtml(vehicle.type)}<br/>${vehicle.status} · ${Math.round(vehicle.telemetry.speedKmh)} km/h · SIMULATED GPS${
            route ? `<br/>${escapeHtml(route.code)} · ${route.completedKm.toFixed(1)} / ${route.totalKm.toFixed(1)} km` : ''
          }`,
          { className: 'fg-leaflet-tooltip' },
        );

        marker.on('click', () => {
          onSelectVehicle?.(vehicle.id);
        });
        marker.addTo(groups.vehicles);
      });
    }
  }, [
    corridors,
    zones,
    infrastructure,
    incidents,
    fleet,
    fleetPositions,
    layers,
    selectedCorridorId,
    selectedZoneId,
    selectedIncidentId,
    selectedVehicleId,
    selectedRouteId,
    onSelectCorridor,
    onSelectZone,
    onSelectIncident,
    onSelectVehicle,
    onSelectRoute,
  ]);

  // Smooth pan when a corridor is selected
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedCorridorId) return;
    const target = corridors.find((c) => c.id === selectedCorridorId);
    if (target) {
      map.panTo(target.center, { animate: true });
    }
  }, [selectedCorridorId, corridors]);

  // Pan to a selected fleet vehicle (only on selection, not on every GPS tick)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedVehicleId) return;
    const target = vehicles.find(
      (vehicle) => vehicle.id === selectedVehicleId,
    );
    if (target) {
      map.panTo([target.telemetry.lat, target.telemetry.lng], {
        animate: true,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedVehicleId]);

  const handleZoomIn = () => mapRef.current?.zoomIn();
  const handleZoomOut = () => mapRef.current?.zoomOut();
  const handleRecenter = () =>
    mapRef.current?.setView(TORONTO_CENTER, DEFAULT_ZOOM, { animate: true });

  return (
    <div
      className={`relative w-full overflow-hidden rounded-[var(--radius-md)] border border-subtle ${heightClass}`}
    >
      <div
        ref={containerRef}
        className="fg-leaflet-map h-full w-full"
        aria-label="Interactive Toronto winter corridor risk map"
      />

      {/* Custom Zoom & Recenter Controls */}
      <div
        role="group"
        aria-label="Corridor map zoom controls"
        className="absolute bottom-3 left-3 z-[400] flex flex-col overflow-hidden rounded-[var(--radius-sm)] border border-white/15 bg-[#081A2A]/90 shadow-lg backdrop-blur-md"
      >
        <button
          type="button"
          onClick={handleZoomIn}
          aria-label="Zoom in corridor map"
          className="fg-focus-ring flex h-9 w-9 items-center justify-center border-b border-white/10 text-slate-200 transition-colors hover:bg-white/10 hover:text-white"
        >
          <Plus size={14} weight="bold" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={handleZoomOut}
          aria-label="Zoom out corridor map"
          className="fg-focus-ring flex h-9 w-9 items-center justify-center border-b border-white/10 text-slate-200 transition-colors hover:bg-white/10 hover:text-white"
        >
          <Minus size={14} weight="bold" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={handleRecenter}
          aria-label="Recenter map on Toronto GTA"
          className="fg-focus-ring flex h-9 w-9 items-center justify-center text-slate-200 transition-colors hover:bg-white/10 hover:text-white"
        >
          <Crosshair size={14} weight="regular" aria-hidden="true" />
        </button>
      </div>

      {/* Zoom Badge */}
      <div className="pointer-events-none absolute top-3 left-3 z-[400] rounded-[var(--radius-xs)] border border-white/15 bg-[#081A2A]/85 px-2 py-0.5 font-mono text-[10px] text-slate-200 backdrop-blur-md">
        TORONTO GTA · Z{zoomLevel}
      </div>
    </div>
  );
}
