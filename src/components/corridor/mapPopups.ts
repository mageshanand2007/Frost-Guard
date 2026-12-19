import { describePositionSource, VEHICLE_TELEMETRY_SOURCE } from '@/services/liveMapModel';
import { getRiskColorConfig } from '@/services/corridorProcessor';
import { escapeHtml, ROUTE_STATUS_VISUALS } from '@/services/fleetPresentation';
import type {
  CriticalInfrastructure,
  FleetPosition,
  WarmingCentre,
  WeatherRiskZone,
  WinterCorridor,
} from '@/types/corridor';
import type { FleetRoute, FleetVehicle } from '@/types/fleet';
import type { WinterIncident } from '@/types/shell';

/**
 * HTML for Leaflet popups on the Live Map. Every value that comes from the
 * database goes through escapeHtml. Positions are always labelled with their
 * source, so simulated positions are never presented as live GPS.
 */

const row = (label: string, value: string) =>
  `<div class="fg-popup-row"><span class="fg-popup-label">${escapeHtml(label)}</span><span>${value}</span></div>`;

const title = (text: string, sub?: string) =>
  `<div class="fg-popup-title">${escapeHtml(text)}</div>${
    sub ? `<div class="fg-popup-sub">${escapeHtml(sub)}</div>` : ''
  }`;

const badge = (text: string, tone: 'live' | 'simulated' | 'neutral') => {
  const cls =
    tone === 'live'
      ? 'fg-popup-badge-live'
      : tone === 'simulated'
        ? 'fg-popup-badge-sim'
        : 'fg-popup-badge-neutral';
  return `<span class="fg-popup-badge ${cls}">${escapeHtml(text)}</span>`;
};

export function corridorPopupHtml(c: WinterCorridor): string {
  const cfg = getRiskColorConfig(c.riskLevel);
  return `${title(c.name, c.area)}
    <div class="fg-popup-body">
      ${row('Risk', `${escapeHtml(cfg.label)} · score ${Math.round(c.riskScore * 100)}%`)}
      ${row('Road', escapeHtml(c.roadCondition))}
      ${row('Pavement / wind chill', `${c.temperatureC} °C / ${c.windChillC} °C`)}
      ${row('Snow forecast today', `${c.snowAccumulationCm} cm`)}
      ${row('Ice indicator', `${c.iceProbabilityPct}% (forecast-based)`)}
      ${row('Updated', escapeHtml(c.lastUpdatedEst))}
      ${row('Source', escapeHtml(c.provenance.sourceName))}
    </div>
    ${c.weatherBasis ? `<div class="fg-popup-note">Weather: ${escapeHtml(c.weatherBasis.source)} · observed ${escapeHtml(c.weatherBasis.observedAt)}${c.weatherBasis.activeHazards.length ? ` · active: ${escapeHtml(c.weatherBasis.activeHazards.join(', '))}` : ''}</div>` : ''}
    ${c.notes ? `<div class="fg-popup-note">${escapeHtml(c.notes)}</div>` : ''}`;
}

export function riskZonePopupHtml(z: WeatherRiskZone): string {
  const cfg = getRiskColorConfig(z.riskLevel);
  return `${title(z.name, z.kind === 'snow-ice-affected' ? 'Snow & ice affected area' : 'Weather risk zone')}
    <div class="fg-popup-body">
      ${row('Risk', escapeHtml(cfg.label))}
      ${row('Ice chance', `${z.iceProbabilityPct}%`)}
      ${row('Affected area', `${z.snowAffectedKm2} km²`)}
      ${row('Temperature', `${z.temperatureC} °C`)}
      ${row('Updated', escapeHtml(z.lastUpdatedEst))}
    </div>
    ${z.summary ? `<div class="fg-popup-note">${escapeHtml(z.summary)}</div>` : ''}`;
}

export function incidentPopupHtml(inc: WinterIncident): string {
  const cfg = getRiskColorConfig(inc.riskLevel);
  return `${title(`${inc.id} · ${inc.title}`, inc.corridor)}
    <div class="fg-popup-body">
      ${row('Risk', `${escapeHtml(cfg.label)} · ${escapeHtml(inc.status)}`)}
      ${row('Category', escapeHtml(inc.category))}
      ${row('Ward', escapeHtml(inc.ward))}
      ${row('Road temperature', `${inc.roadTempC} °C`)}
      ${row('Assigned unit', escapeHtml(inc.assignedUnitId ?? 'Unassigned'))}
      ${row('Reported', escapeHtml(`${inc.reportedAgo} · ${inc.timestampEst}`))}
    </div>
    ${inc.summary ? `<div class="fg-popup-note">${escapeHtml(inc.summary)}</div>` : ''}`;
}

export function warmingCentrePopupHtml(w: WarmingCentre): string {
  const free = Math.max(0, w.capacity - w.occupied);
  return `${title(w.name, w.area)}
    <div class="fg-popup-body">
      ${row('Address', escapeHtml(w.address))}
      ${row('Status', escapeHtml(w.status))}
      ${row('Occupancy', `${w.occupied} of ${w.capacity} (${free} free)`)}
      ${row('Source', escapeHtml(w.provenance.sourceName))}
    </div>`;
}

export function infrastructurePopupHtml(x: CriticalInfrastructure): string {
  return `${title(x.name, `${x.kind} · ${x.area}`)}
    <div class="fg-popup-body">
      ${row('Status', escapeHtml(x.status))}
      ${row('Source', escapeHtml(x.provenance.sourceName))}
    </div>
    ${x.detail ? `<div class="fg-popup-note">${escapeHtml(x.detail)}</div>` : ''}`;
}

export function fleetPositionPopupHtml(pos: FleetPosition, callSign: string | null): string {
  const source = describePositionSource(pos.provenance);
  return `${title(callSign ?? pos.unitId, `Dispatch unit · ${pos.unitId}`)}
    <div class="fg-popup-body">
      ${badge(source.label, source.simulated ? 'simulated' : 'live')}
      ${row('Speed · heading', `${Math.round(pos.speedKmh)} km/h · ${Math.round(pos.headingDeg)}°`)}
      ${row('Last ping', escapeHtml(pos.lastPingEst))}
      ${row('Corridor', escapeHtml(pos.corridorId))}
    </div>`;
}

export function vehiclePopupHtml(vehicle: FleetVehicle, route: FleetRoute | undefined): string {
  return `${title(vehicle.callSign, `${vehicle.type} · ${vehicle.area}`)}
    <div class="fg-popup-body">
      ${badge(VEHICLE_TELEMETRY_SOURCE.label, 'simulated')}
      ${row('Status', escapeHtml(vehicle.status))}
      ${row('Speed · heading', `${Math.round(vehicle.telemetry.speedKmh)} km/h · ${Math.round(vehicle.telemetry.headingDeg)}°`)}
      ${row('Last ping', escapeHtml(vehicle.telemetry.lastPingEst))}
      ${row('Route', route ? escapeHtml(`${route.code} · ${route.name}`) : 'No route assigned')}
      ${row('Salt load · fuel', `${Math.round(vehicle.saltLoadPct)}% · ${Math.round(vehicle.fuelPct)}%`)}
    </div>`;
}

export function routePopupHtml(route: FleetRoute): string {
  const visual = ROUTE_STATUS_VISUALS[route.status];
  const pct = route.totalKm > 0 ? Math.round((route.completedKm / route.totalKm) * 100) : 0;
  return `${title(`${route.code} · ${route.name}`, route.area)}
    <div class="fg-popup-body">
      <span class="fg-popup-badge fg-popup-badge-neutral" style="color:${visual.hex}">${escapeHtml(route.status)}</span>
      ${row('Progress', `${route.completedKm.toFixed(1)} of ${route.totalKm.toFixed(1)} km (${pct}%)`)}
      ${row('Priority', escapeHtml(route.priority))}
      ${row('Assigned vehicle', escapeHtml(route.assignedVehicleId ?? 'None'))}
      ${row('Salt used', `${route.saltUsedT.toFixed(1)} t`)}
    </div>`;
}
