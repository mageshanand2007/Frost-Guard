# ❄️ FrostGuard AI

### Smarter Winter Operations for Safer Cities

FrostGuard AI is a winter operations intelligence platform that helps cities monitor road conditions, weather risks, incidents, and emergency fleets from one unified interface.

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?logo=tailwindcss&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3ECF8E?logo=supabase&logoColor=white)
![Leaflet](https://img.shields.io/badge/Leaflet-199900?logo=leaflet&logoColor=white)

---

## Overview

Winter storms, snowfall, freezing rain, and black ice create serious challenges for urban transportation and emergency operations. Operational teams need visibility into many factors at once: weather conditions, road corridors, incidents, vehicle availability, and infrastructure.

FrostGuard AI brings that information together in a centralized platform. Built with a focus on Toronto's winter conditions, it improves situational awareness and supports faster, better-informed response decisions.

---

## Key Features

### 1. Operational Dashboard
- Centralized overview of winter operations
- Current weather conditions and forecast information
- Operational KPIs and recent incidents
- System status and quick-access actions

### 2. Interactive Live Operations Map
- Toronto-based interactive map built with Leaflet and OpenStreetMap
- Road corridors and operational risk zones
- Incident and fleet-position markers
- Infrastructure and warming-centre locations
- Weather-related map overlays
- Layer controls, risk filters, and map selection
- Operational details through map interactions

### 3. Corridor Monitoring
- Monitor important road corridors
- Search and filter corridor information
- View road-condition and risk information
- Identify corridors that need operational attention

### 4. Weather Intelligence
- Current weather information
- Seven-day weather forecast
- External weather alerts
- WeatherAPI integration
- Weather synchronization through a Supabase Edge Function

### 5. Risk Assessment
- Rule-based assessment using weather and operational indicators
- Configured thresholds for identifying potentially hazardous conditions
- Risk-level visualization to support operational awareness

> **Note:** The current risk assessment system is rule-based. It does not use a trained machine-learning model.

### 6. Incident Management
- Create and report winter-related incidents
- Record severity, category, location, and field notes
- View incident details
- Update incident status and assignments

### 7. Fleet Management
- Register and manage operational vehicles
- Monitor vehicle availability and status
- Create and assign routes
- Start and complete fleet routes
- Schedule vehicle maintenance
- View fleet activity and operational information

### 8. Simulated Fleet Tracking
- Simulated vehicle movement along assigned routes
- Periodic fleet-position updates
- Map-based vehicle visualization
- Position history and persistence

> **Note:** Fleet tracking currently uses simulated GPS movement rather than live telemetry from physical vehicles.

---

## System Architecture

```mermaid
flowchart TD
    A[React Frontend] --> B[Operational Data Provider]

    B --> C[Supabase Repository]
    B --> D[Seed Data / Fallback]

    C --> E[Supabase PostgreSQL]
    C --> F[Supabase Realtime]

    G[WeatherAPI] --> H[Weather Sync Edge Function]
    H --> E

    B --> I[Dashboard]
    B --> J[Live Operations Map]
    B --> K[Corridor Monitoring]
    B --> L[Incident Management]
    B --> M[Fleet Management]
```

| Component | Role |
|---|---|
| **Frontend Application** | React UI for dashboard monitoring, mapping, corridor analysis, incidents, and fleet operations |
| **Operational Data Provider** | Shared provider that coordinates operational state across modules, including data loading, updates, persistence, and realtime subscriptions |
| **Supabase Backend** | PostgreSQL storage, authentication, Row Level Security, and realtime capabilities |
| **Weather Synchronization** | A Supabase Edge Function that retrieves data from WeatherAPI, processes the response, and updates the relevant database records |

---

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React 19 |
| Language | TypeScript |
| Build Tool | Vite |
| Styling | Tailwind CSS |
| Mapping | Leaflet |
| Map Data | OpenStreetMap |
| Backend | Supabase |
| Database | PostgreSQL |
| Authentication | Supabase Auth |
| Realtime | Supabase Realtime |
| Serverless Functions | Supabase Edge Functions |
| Weather Integration | WeatherAPI |

---

## Data Flow

### Weather Data Flow

1. An authenticated request triggers the weather synchronization Edge Function.
2. The function communicates with WeatherAPI.
3. Current weather, forecast information, and provider alerts are retrieved.
4. The response is processed.
5. Weather information is stored in Supabase.
6. The frontend retrieves and displays the available information.

### Operational Data Flow

1. Application modules access shared operational state through the Operational Data Provider.
2. The provider communicates with the Supabase repository.
3. The repository performs database operations.
4. Configured realtime subscriptions listen for database changes.
5. Updated information is reflected in the application state.

Seed-data fallback behavior is available when backend data is unavailable.

---

## Security and Data Management

- Supabase handles backend data storage and authentication.
- Row Level Security (RLS) policies control database access.
- Browser-side database access uses the public Supabase client key.
- Sensitive weather API credentials are handled server-side by the Edge Function.
- Operational database updates go through the repository and backend functions.

> Actual permissions depend on the configured database policies.

---

## Challenges Addressed

- Consolidating weather, road-risk, incident, and fleet information
- Maintaining shared operational state across multiple application modules
- Visualizing geographically distributed operational information
- Integrating external weather services with backend persistence
- Supporting fleet coordination and route-based movement simulation
- Providing fallback behavior when backend data is unavailable

---

## Current Limitations

- Fleet GPS movement is simulated, not connected to physical vehicle tracking devices.
- Risk assessment uses configured rules rather than trained machine learning.
- Risk-zone boundaries are approximate operational representations.
- Weather information depends on the external WeatherAPI service.
- Real-world fleet telemetry and field sensor integrations are not established.
- Production deployment and complete end-to-end production verification are not claimed.

---

## Future Enhancements

- Integration with real-time fleet GPS devices
- Integration with road-weather information systems and field sensors
- Advanced predictive road-risk modelling
- Automated fleet dispatch recommendations
- Route optimization using live road conditions
- Expanded operational analytics and reporting
- Enhanced alerting and notification workflows

---

## Project Vision

FrostGuard AI aims to make winter operations more connected, visible, and responsive. By combining weather intelligence, road-risk monitoring, incident management, and fleet coordination, it provides a unified foundation for safer and more efficient winter operations.

**FrostGuard AI: Helping cities stay ahead of winter.** ❄️
