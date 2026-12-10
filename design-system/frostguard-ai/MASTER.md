# FrostGuard AI — Master Design System Specification

**Platform:** FrostGuard AI (Toronto, Canada Winter Emergency Response Platform)  
**Version:** 1.0.0  
**Last Updated:** 2026-12-10  
**Source Files:**
- Specification: `design-system/frostguard-ai/MASTER.md`
- Machine-Readable Tokens (W3C DTCG): `design-system/frostguard-ai/tokens.json`
- CSS Custom Properties: `design-system/frostguard-ai/tokens.css`

> **Usage Rule:** Always read this `MASTER.md` before building any FrostGuard AI screen or component. If a page-specific override exists under `design-system/frostguard-ai/pages/<page>.md`, apply those overrides on top of this Master specification. Never hardcode raw hex values, arbitrary spacing, or ad-hoc font sizes inside application components—always reference the semantic and component CSS custom properties in `tokens.css`.

---

## 1. Design Dials & Operational Aesthetic

| Dial | Setting | Operational Meaning |
| :--- | :--- | :--- |
| **Variance** | `4 / 10` (Balanced / Structured) | Predictable, repeatable App Shell layout optimized for rapid dispatch scanning. |
| **Motion** | `2 / 10` (Subtle / Functional) | Crisp state transitions (`120ms–180ms`) only; zero decorative motion, parallax, or pulsing glows. |
| **Density** | `8 / 10` (Dense / Operations) | Compact `4px/8px` grid rhythm, `12px` panel padding, and high-visibility data tables. |

### Core Guardrails
1. **Tactical Calm, Not Alert Fatigue:** Deep navy establishes a stable 24/7 dispatch canvas. Red and orange are **strictly reserved for active severity levels and hazardous thresholds**—never used for brand decoration, normal telemetry charts, or full-card fills.
2. **Flat Structural Hierarchy:** No glassmorphism (`backdrop-filter: blur`), no decorative gradients, and no heavy drop shadows on static panels. Hierarchy relies on **1px structural borders**, subtle luminance steps, and **2px left severity rails**.
3. **Never Color Alone:** Every severity state pairs **Color + Vector Icon + Monospace Code/Label** (e.g., `LVL-3 CRIT`, `LVL-2 HIGH`, `ADV-1`) so meaning holds under color-vision deficiency and snow glare.
4. **Toronto Operational Context:** Built for civic winter telemetry—Gardiner Expressway / DVP / Hwy 401 corridors, Toronto Hydro feeder outages, TTC surface route delays, plow/salt unit AVL, warming centre capacity, and `America/Toronto` (`EST`/`EDT`) timestamps in metric units (`°C`, `cm/hr`, `km/h`).

---

## 2. Three-Layer Token Architecture

FrostGuard AI follows a strict three-layer hierarchy:

```text
Primitive Tokens (raw palette, spacing, type scales)
        ↓
Semantic Tokens (purpose-based aliases + Command Dark / Daylight Field themes)
        ↓
Component Tokens (per-component CSS variables referencing semantic tokens)
```

- **Default Theme:** `command-dark` (`:root` and `[data-theme="command-dark"]`) for 24/7 dispatch operations centers.
- **Companion Theme:** `daylight-field` (`[data-theme="daylight-field"]`) for mobile and field supervisors operating in bright winter daylight and snow glare.

---

## 3. Color System

### 3.1 Primitive Palette

| Token | Hex | Role |
| :--- | :--- | :--- |
| `--fg-navy-950` | `#060E1A` | Deepest structural recess (app frame, map void) |
| `--fg-navy-900` | `#0B1626` | Primary command canvas |
| `--fg-navy-850` | `#102036` | Elevated panel, table, and drawer surface |
| `--fg-navy-800` | `#162B47` | Header, toolbar, and elevated surface |
| `--fg-navy-700` | `#223D61` | Subtle structural border |
| `--fg-navy-600` | `#32537D` | Strong border and active divider |
| `--fg-ice-50` | `#EFF8FF` | Daylight ice tint |
| `--fg-ice-200` | `#BAE6FD` | Ice highlight / daylight advisory border |
| `--fg-ice-400` | `#56C2F6` | Primary interactive ice accent (dark mode links, focus ring, active rail) |
| `--fg-ice-600` | `#0E5A9E` | Solid primary action fill (`#FFFFFF` text ≥ 4.5:1) |
| `--fg-ice-700` | `#0B467C` | Solid primary action hover fill |
| `--fg-ice-800` | `#0B3B6E` | Daylight primary action fill (`#FFFFFF` text) |
| `--fg-ice-900` | `#082C54` | Daylight primary action hover fill |
| `--fg-slate-50` | `#F1F5F9` | Primary text (dark mode) / Daylight canvas |
| `--fg-slate-200` | `#CBD5E1` | Secondary text (dark mode) / Daylight subtle border |
| `--fg-slate-400` | `#849BB5` | Muted telemetry labels (dark mode, ≥ 4.5:1 on `#102036`) |
| `--fg-slate-600` | `#475569` | Muted telemetry labels (daylight mode) |
| `--fg-slate-700` | `#334155` | Secondary text (daylight mode) |
| `--fg-slate-900` | `#091526` | Primary text (daylight mode) |
| `--fg-red-400` | `#F87171` | Critical icon / text on dark surface |
| `--fg-red-700` | `#B91C1C` | Critical solid badge / destructive fill (`#FFFFFF` text, ~6.5:1) |
| `--fg-red-900` | `#7F1D1D` | Critical dark border |
| `--fg-red-950` | `#2A1215` | Critical restrained surface tint (dark mode) |
| `--fg-orange-400` | `#FB923C` | High warning icon / text on dark surface |
| `--fg-orange-700` | `#C2410C` | High warning solid badge fill (`#FFFFFF` text, ~5.2:1) |
| `--fg-orange-900` | `#7C2D12` | High warning dark border |
| `--fg-orange-950` | `#2A190C` | High warning restrained surface tint (dark mode) |
| `--fg-emerald-300` | `#6EE7B7` | Nominal status text/icon on dark surface |
| `--fg-emerald-700` | `#047857` | Nominal status text/icon on daylight surface |
| `--fg-emerald-900` | `#145343` | Nominal dark border |
| `--fg-emerald-950` | `#0B2620` | Nominal dark surface tint |

### 3.2 Semantic Color Mapping

| Semantic Token | Command Dark (`default`) | Daylight Field (`[data-theme="daylight-field"]`) | Usage |
| :--- | :--- | :--- | :--- |
| `--color-bg-frame` | `#060E1A` | `#E2E8F0` | Outer app shell / map background |
| `--color-bg-canvas` | `#0B1626` | `#F1F5F9` | Main workspace background |
| `--color-bg-surface` | `#102036` | `#FFFFFF` | Panels, data tables, drawers |
| `--color-bg-elevated` | `#162B47` | `#F8FAFC` | Sticky headers, toolbars, secondary buttons |
| `--color-bg-hover` | `#1C3454` | `#E8F1FA` | Table row & nav hover state |
| `--color-bg-selected` | `#163759` | `#DCEDFC` | Active incident row / selected item |
| `--color-border-subtle` | `#223D61` | `#CBD5E1` | Hairline dividers & panel borders |
| `--color-border-strong` | `#32537D` | `#94A3B8` | Input borders & emphasized separators |
| `--color-text-primary` | `#F1F5F9` | `#091526` | Titles, primary telemetry, table values |
| `--color-text-secondary` | `#CBD5E1` | `#334155` | Descriptions, secondary table columns |
| `--color-text-muted` | `#849BB5` | `#475569` | Metadata, timestamps, field hints |
| `--color-action-primary` | `#0E5A9E` | `#0B3B6E` | Primary CTA button fill |
| `--color-action-primary-hover` | `#0B467C` | `#082C54` | Primary CTA hover fill |
| `--color-on-action-primary` | `#FFFFFF` | `#FFFFFF` | Text/icons inside primary buttons |
| `--color-accent-ice` | `#56C2F6` | `#0369A1` | Active indicators, links, chart primary series |
| `--color-accent-ice-tint` | `#102B46` | `#EFF8FF` | Subtle ice-blue callout / active pill fill |
| `--color-focus-ring` | `#56C2F6` | `#0369A1` | Visible keyboard focus outline |

### 3.3 Restrained Severity Indicators

| Level | Code | Command Dark (Text / Solid / Tint / Border) | Daylight Field (Text / Solid / Tint / Border) | Trigger Examples |
| :--- | :--- | :--- | :--- | :--- |
| **Critical** | `LVL-3` | `#F87171` / `#B91C1C` / `#2A1215` / `#7F1D1D` | `#B91C1C` / `#B91C1C` / `#FEF2F2` / `#FECACA` | Expressway closure, substation failure, life-safety emergency |
| **High Warning** | `LVL-2` | `#FB923C` / `#C2410C` / `#2A190C` / `#7C2D12` | `#C2410C` / `#C2410C` / `#FFF7ED` / `#FED7AA` | Freezing rain warning, arterial plow delay, shelter > 90% capacity |
| **Advisory** | `ADV-1` | `#56C2F6` / `#0E5A9E` / `#0E253D` / `#1D4E78` | `#0369A1` / `#0B3B6E` / `#F0F9FF` / `#BAE6FD` | Cold weather watch, active salt route, wind gust watch |
| **Nominal** | `OK` | `#6EE7B7` / `#059669` / `#0B2620` / `#145343` | `#047857` / `#059669` / `#ECFDF5` / `#A7F3D0` | Route cleared, unit available, telemetry feed nominal |
| **Stale / Offline** | `STALE` | `#849BB5` / `#32537D` / `#162B47` / `#223D61` | `#475569` / `#64748B` / `#F1F5F9` / `#CBD5E1` | Sensor offline > 10m, unit out of radio range |

---

## 4. Typography & Information Hierarchy

- **UI & Heading Family:** `IBM Plex Sans` (`400, 500, 600, 700`)  
  Fallback: `-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`
- **Telemetry & Monospace Family:** `JetBrains Mono` (`400, 500, 600`)  
  Fallback: `"Fira Code", ui-monospace, SFMono-Regular, Menlo, monospace`
- **Google Fonts Import:**
  ```css
  @import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap');
  ```
- **Tabular Numerals:** Apply `font-variant-numeric: tabular-nums` to all KPI counters, timestamps, temperatures, snowfall rates, road distances, coordinates, and incident IDs (`TOR-26-0419`).

| Role | Family | Size / Line Height | Weight | Tracking | Token Prefix |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **View / Incident Title** | IBM Plex Sans | `20px / 28px` (`1.25rem / 1.75rem`) | `600` | `-0.015em` | `--type-title-*` |
| **Section / Panel Header** | IBM Plex Sans | `13px / 18px` (`0.8125rem / 1.125rem`) | `600` | `0.04em` (Uppercase) | `--type-section-*` |
| **KPI Primary Value** | JetBrains Mono | `24px / 28px` (`1.5rem / 1.75rem`) | `600` | `-0.02em` | `--type-kpi-*` |
| **Body / Dispatch Note** | IBM Plex Sans | `14px / 20px` (`0.875rem / 1.25rem`) | `400` | `0` | `--type-body-*` |
| **Table Cell / Control** | IBM Plex Sans | `13px / 18px` (`0.8125rem / 1.125rem`) | `500` | `0` | `--type-ui-*` |
| **Micro-Telemetry / Meta** | JetBrains Mono | `11px / 16px` (`0.6875rem / 1rem`) | `500` | `0.02em` | `--type-mono-xs-*` |

---

## 5. Layout Architecture, Spacing & Elevation

### 5.1 Spacing & Radii
- **Spacing Scale (`4px` grid):**
  - `--space-0: 0`
  - `--space-1: 2px` (`0.125rem`) — micro icon/badge gap
  - `--space-2: 4px` (`0.25rem`) — tight inline gap
  - `--space-3: 8px` (`0.5rem`) — grid gutter, compact control gap
  - `--space-4: 12px` (`0.75rem`) — panel & cell horizontal/internal padding
  - `--space-5: 16px` (`1rem`) — drawer/section internal padding
  - `--space-6: 24px` (`1.5rem`) — major region spacing
  - `--space-7: 32px` (`2rem`) — outer section separation
- **Corner Radius (Utilitarian):**
  - `--radius-xs: 2px` (severity rails, inline tags)
  - `--radius-sm: 4px` (buttons, inputs, badges, panels, tables)
  - `--radius-md: 6px` (drawers, popovers, modal dialogs)
  - `--radius-full: 9999px` (status indicator dots only)
- **Elevation:**
  - Stationary panels & tables: `box-shadow: none; border: 1px solid var(--color-border-subtle);`
  - Floating overlays (dropdowns, command palette, modals): `var(--shadow-overlay)` (`0 8px 24px rgb(2 6 23 / 0.45)` in Command Dark, `0 8px 24px rgb(15 23 42 / 0.14)` in Daylight Field).

### 5.2 App Shell Geometry

```text
+-----------------------------------------------------------------------------+
| COMMAND TOP BAR (48px) — Brand | Storm Tier | EST Clock | Feed | Theme | CTA|
+------+----------------------------------------------------------------------+
| NAV  | ALERT BANNER (40px, conditional — max 1 persistent ECCC/feed banner) |
| RAIL +----------------------------------------------------------------------+
| 64px | KPI STATUS STRIP (64px) — 4–5 hairline-separated metric cells        |
| /    +------------------------------------------+---------------------------+
| 220px| MAP & TELEMETRY WORKSPACE (7–8 cols)     | PRIORITIZED QUEUE (4–5 c) |
|      | - Toronto Wards / Corridors              | - Filter & Search Bar     |
|      | - Layer Toggles + Time-Series Strip      | - Compact Incident Rows   |
+------+------------------------------------------+---------------------------+
                                            [ Contextual Detail Drawer: 440px ]
```

- **Breakpoints:** Verify responsive behavior at `375px` (field mobile: stacked map/queue, `44px` touch targets), `768px` (tablet), `1024px` (collapsed 64px nav rail), and `1440px` (full split command workspace).

---

## 6. Component Specifications

### 6.1 Severity Badge
- **Anatomy:** `[Icon 14px] + [Monospace Code] + [Label]` (`height: 22px`, `padding: 0 8px`, `border-radius: var(--radius-sm)`, `1px solid` semantic border).
- **Variants:**
  - `critical-solid` (unacknowledged `LVL-3` alerts): `--color-severity-critical-solid` bg, `#FFFFFF` text.
  - `critical` / `high` / `advisory` / `nominal` / `stale` (table & queue rows): semantic `-bg` fill, semantic `-border`, semantic foreground text.
- **Rule:** Never shrink below `11px` uppercase/mono; always include text code or label alongside icon.

### 6.2 Buttons
- **Sizes:**
  - `sm`: `height: 32px`, `padding: 0 10px`, `font-size: 13px` (table/toolbar actions)
  - `default`: `height: 36px`, `padding: 0 14px`, `font-size: 13px` (standard actions)
  - `field` / `lg`: `height: 44px`, `padding: 0 18px`, `font-size: 14px` (mobile/touch targets)
  - `icon`: `36px × 36px` (`44px × 44px` on touch viewports)
- **Variants:** `primary` (`--color-action-primary`), `secondary` (`--color-bg-elevated` + `--color-border-strong`), `outline` (`transparent` + `--color-border-strong`), `ghost` (`transparent`), `destructive` (`--color-severity-critical-solid` + confirmation modal).
- **Interaction:** `120ms` color/border transition; zero scale/translate jitter. Focus ring: `2px solid var(--color-focus-ring)` with `2px` offset.

### 6.3 KPI Status Strip
- **Layout:** Single horizontal grid row (`height: 64px`) divided by `1px solid var(--color-border-subtle)` vertical hairlines—not disconnected decorative cards.
- **Cell Anatomy:** Micro uppercase label (`11px`) + JetBrains Mono primary value (`24px`, `tabular-nums`) + concise inline delta/threshold tag (`+3 vs 1h`, `94% cap`).

### 6.4 Incident Queue Row & Dense Data Table
- **Queue Row:** `min-height: 48px`, `padding: 8px 12px`, `1px solid var(--color-border-subtle)` bottom border, `2px` solid left rail (`--color-severity-critical` or `--color-severity-high` when elevated). Displays mono ID, relative/EST timestamp, corridor/ward, severity badge, and assigned unit.
- **Data Table:** Sticky `36px` header (`--color-bg-elevated`), compact `40px` / default `48px` row height, left-aligned text, right-aligned tabular numbers, center-aligned status pills, sortable headers with `aria-sort`. Hover uses `--color-bg-hover`; selected row uses `--color-bg-selected` + `2px` Ice Blue left indicator.
- **Keyboard:** `↑`/`↓` moves row focus; `Enter` opens the `440px` Detail Drawer; `Esc` closes the drawer and restores focus to the triggering row.

### 6.5 Alert / Warning Banner
- **Dimensions:** Full workspace width, `40px` min-height, `1px` bottom border, `3px` left accent border.
- **Behavior:** Maximum **1** persistent banner above the workspace (e.g., ECCC Winter Storm Warning or CAD telemetry disconnect). Never auto-dismisses `LVL-3` critical alerts.

### 6.6 Telemetry & Anomaly Charts
- **Library:** `Chart.js` or `D3.js` using Canvas for high-frequency (`≥ 1,000 pts`) streams.
- **Visual Encoding:** Ice Blue (`--color-accent-ice`) primary solid line; distinct dashed/dotted styles for comparison series (e.g., 24h forecast vs. observed); restrained orange/red threshold reference lines and subtle shaded alert zones.
- **Accessibility:** Must include a **Pause/Resume** toggle for streaming charts, keyboard-focusable data inspection, and a synchronized summary/tabular fallback view.

### 6.7 Contextual Detail Drawer
- **Width:** `440px` (`100%` on `< 768px`), `--color-bg-surface`, `1px` left `--color-border-strong`.
- **Sections:** Header (Incident ID + Severity Badge + Close `[×]`), Location/Corridor Metadata, Dispatch Unit Assignment, Interactive SOP Checklist, Telemetry Timeline, and Audit Trail.

---

## 7. Iconography, Motion & Accessibility

### 7.1 Iconography
- **Library:** **Phosphor Icons** (`@phosphor-icons/react`), `regular` weight (`1.5px` stroke consistency).
- **Sizes:** `14px` (compact badges), `16px` (inline table/buttons), `20px` (top bar, nav rail, drawer headers).
- **Recommended Semantics:** `Warning`, `WarningCircle`, `ShieldCheck`, `Snowflake`, `ThermometerCold`, `Truck`, `MapTrifold`, `Path`, `Broadcast`, `Buildings`, `Lightning`, `Clock`.
- **Rules:** Never use emojis as UI icons. Set `aria-hidden="true"` on decorative icons beside visible text; provide explicit `aria-label` on icon-only controls.

### 7.2 Motion
- **Durations:** `--duration-fast: 120ms`, `--duration-normal: 180ms`, `--duration-drawer: 220ms` using `--ease-standard: cubic-bezier(0.2, 0, 0, 1)`.
- **Reduced Motion:** Wrap transitions in `@media (prefers-reduced-motion: reduce)` fallback (`0.01ms` / instant state transitions) so dispatchers sensitive to motion experience zero animation.

### 7.3 Accessibility (WCAG 2.2 AA)
- **Contrast:** Normal text ≥ `4.5:1`; large text, meaningful icons, and active borders ≥ `3:1` in both `command-dark` and `daylight-field`.
- **Focus Visibility:** Fixed `48px` Command Top Bar requires `scroll-padding-top: var(--layout-topbar-height)` on scroll containers so focused elements are never obscured.
- **Touch Targets:** Minimum `44px × 44px` hit areas on mobile/field viewports.
- **Live Updates:** Incoming dispatch alerts announce via polite `aria-live="polite"` regions without stealing keyboard focus from active triage forms.

---

## 8. Application Reuse & Extension

1. Import `design-system/frostguard-ai/tokens.css` once at the application entry point (`globals.css` / `main.tsx`).
2. Toggle themes by setting `data-theme="command-dark"` or `data-theme="daylight-field"` on `<html>` (`document.documentElement`).
3. If using Tailwind CSS, map utility colors (`canvas`, `surface`, `elevated`, `ice`, `severity-critical`, `severity-high`) directly to `var(--color-*)` tokens so zero raw hex values enter component code.
4. For page-specific layout deviations (e.g., `corridor-map`, `fleet-dispatch`), add a scoped override doc at `design-system/frostguard-ai/pages/<page>.md` without altering this Master token contract.
