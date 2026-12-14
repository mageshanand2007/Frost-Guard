import { memo, useMemo } from 'react';

/**
 * Decorative frosted-winter Toronto backdrop (sky, light streaks, skyline,
 * pines, snowbanks and frozen lake). Purely presentational: fixed behind the
 * app, aria-hidden, no pointer events. All colours come from theme tokens so
 * it uses the icy light blue & white palette.
 */

interface Building {
  x: number;
  w: number;
  h: number;
  far: boolean;
}

const VIEW_W = 1600;
const VIEW_H = 360;
const BASELINE = 296;

// Deterministic pseudo-random generator so the skyline is stable across renders.
function seeded(seed: number) {
  let value = seed;
  return () => {
    value = (value * 1664525 + 1013904223) % 4294967296;
    return value / 4294967296;
  };
}

function buildSkyline(): Building[] {
  const rand = seeded(2026);
  const buildings: Building[] = [];
  const center = 820;

  // Far layer: wide, lower silhouette
  for (let x = 330; x < 1290; ) {
    const w = 10 + Math.floor(rand() * 18);
    const dist = Math.abs(x - center) / 470;
    const h = 18 + rand() * 70 * (1 - dist * 0.75);
    buildings.push({ x, w, h, far: true });
    x += w + 1;
  }

  // Near layer: taller downtown core clustered around the tower
  for (let x = 430; x < 1200; ) {
    const w = 9 + Math.floor(rand() * 16);
    const dist = Math.abs(x - center) / 380;
    const h = 22 + rand() * 120 * Math.max(0.12, 1 - dist);
    buildings.push({ x, w, h, far: false });
    x += w + 2 + Math.floor(rand() * 6);
  }

  return buildings;
}

function pinePath(cx: number, base: number, height: number): string {
  const w = height * 0.42;
  const tiers = 4;
  let d = '';
  for (let i = 0; i < tiers; i += 1) {
    const top = base - height + (i * height) / (tiers + 0.6);
    const bottom = top + height / 2.4;
    const half = (w * (i + 1.4)) / (tiers + 0.6);
    d += `M${cx} ${top} L${cx + half} ${bottom} L${cx - half} ${bottom} Z `;
  }
  d += `M${cx - 2.5} ${base - height * 0.12} h5 v${height * 0.14} h-5 Z`;
  return d;
}

const LEFT_PINES: [number, number][] = [
  [18, 120], [52, 92], [84, 140], [118, 84], [150, 110], [196, 72], [232, 58],
];
const RIGHT_PINES: [number, number][] = [
  [1372, 64], [1410, 88], [1448, 122], [1488, 96], [1526, 150], [1566, 112], [1596, 130],
];

function FrostBackdropImpl() {
  const skyline = useMemo(buildSkyline, []);

  return (
    <div className="fg-backdrop" aria-hidden="true">
      {/* Sweeping aurora / light streaks */}
      <svg
        className="absolute inset-0 h-full w-full"
        viewBox="0 0 1600 900"
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id="fg-streak-a" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor="var(--fg-streak)" stopOpacity="0" />
            <stop offset="0.45" stopColor="var(--fg-streak)" stopOpacity="0.9" />
            <stop offset="1" stopColor="var(--fg-streak)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M-80 110 C 320 60, 620 120, 900 260 S 1400 330, 1700 210"
          fill="none"
          stroke="url(#fg-streak-a)"
          strokeWidth="3"
        />
        <path
          d="M-80 150 C 300 110, 640 170, 940 300 S 1420 380, 1700 260"
          fill="none"
          stroke="url(#fg-streak-a)"
          strokeWidth="1.5"
          opacity="0.7"
        />
        <path
          d="M300 0 C 520 90, 700 170, 980 220"
          fill="none"
          stroke="url(#fg-streak-a)"
          strokeWidth="40"
          opacity="0.22"
        />
        <path
          d="M1250 620 C 1380 540, 1500 500, 1700 470"
          fill="none"
          stroke="url(#fg-streak-a)"
          strokeWidth="2"
          opacity="0.8"
        />
      </svg>

      {/* Decorative snowflake */}
      <svg
        className="absolute top-[16%] right-[1.5%] hidden h-24 w-24 opacity-40 xl:block"
        viewBox="0 0 100 100"
        fill="none"
        stroke="var(--fg-streak)"
        strokeWidth="3"
        strokeLinecap="round"
      >
        {[0, 60, 120].map((angle) => (
          <g key={angle} transform={`rotate(${angle} 50 50)`}>
            <path d="M50 6 V94" />
            <path d="M50 20 l-9 -9 M50 20 l9 -9 M50 80 l-9 9 M50 80 l9 9" />
            <path d="M50 34 l-12 -10 M50 34 l12 -10 M50 66 l-12 10 M50 66 l12 10" />
          </g>
        ))}
      </svg>

      {/* Skyline, pines and frozen lake */}
      <svg
        className="absolute bottom-0 left-0 h-[30vh] min-h-[170px] w-full"
        viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
        preserveAspectRatio="xMidYMax slice"
      >
        <defs>
          <linearGradient id="fg-lake-gradient" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="var(--fg-snow-shade)" />
            <stop offset="1" stopColor="var(--fg-snow)" />
          </linearGradient>
          <linearGradient id="fg-skyline-fade" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="var(--fg-skyline-near)" />
            <stop offset="1" stopColor="var(--fg-skyline-far)" />
          </linearGradient>
        </defs>

        {/* Distant snowy hills */}
        <path
          d="M0 270 C 120 230, 260 236, 380 262 L 380 300 L 0 300 Z"
          fill="var(--fg-snow-shade)"
          opacity="0.75"
        />
        <path
          d="M1180 276 C 1260 236, 1330 214, 1400 228 C 1470 240, 1540 250, 1600 244 L 1600 300 L 1180 300 Z"
          fill="var(--fg-snow-shade)"
          opacity="0.8"
        />
        <path
          d="M1290 236 C 1330 222, 1368 214, 1400 228 C 1380 232, 1340 236, 1290 236 Z"
          fill="var(--fg-snow)"
          opacity="0.9"
        />

        {/* Far skyline */}
        <g fill="var(--fg-skyline-far)">
          {skyline
            .filter((b) => b.far)
            .map((b) => (
              <rect key={`f-${b.x}`} x={b.x} y={BASELINE - b.h} width={b.w} height={b.h} />
            ))}
        </g>

        {/* Stadium dome */}
        <path
          d="M700 296 C 708 266, 772 260, 790 296 Z"
          fill="var(--fg-snow)"
          stroke="var(--fg-skyline-near)"
          strokeWidth="2"
        />

        {/* Near skyline */}
        <g fill="url(#fg-skyline-fade)">
          {skyline
            .filter((b) => !b.far)
            .map((b) => (
              <rect key={`n-${b.x}`} x={b.x} y={BASELINE - b.h} width={b.w} height={b.h} />
            ))}
        </g>
        <g fill="var(--fg-skyline-window)">
          {skyline
            .filter((b) => !b.far && b.h > 60)
            .map((b) => (
              <rect
                key={`w-${b.x}`}
                x={b.x + b.w / 2 - 1}
                y={BASELINE - b.h + 8}
                width="2"
                height={b.h - 16}
                opacity="0.6"
              />
            ))}
        </g>

        {/* Communications tower */}
        <g fill="var(--fg-skyline-near)">
          <path d="M814 296 L818 120 L822 120 L826 296 Z" />
          <ellipse cx="820" cy="150" rx="13" ry="6" />
          <rect x="810" y="144" width="20" height="6" rx="2" fill="var(--fg-skyline-window)" />
          <ellipse cx="820" cy="112" rx="5" ry="3" />
          <rect x="819" y="30" width="2" height="84" />
        </g>

        {/* Frozen lake */}
        <rect x="0" y="292" width={VIEW_W} height={VIEW_H - 292} className="fg-backdrop-lake" />
        <path
          d="M380 318 L 520 312 M 620 330 L 820 322 L 990 334 M 1040 316 L 1180 322 M 260 340 L 450 346"
          stroke="var(--fg-snow)"
          strokeWidth="1.5"
          opacity="0.8"
          fill="none"
        />

        {/* Foreground snowbanks */}
        <path
          d="M0 300 C 90 282, 200 290, 300 312 C 360 326, 420 340, 470 360 L 0 360 Z"
          fill="var(--fg-snow)"
        />
        <path
          d="M1600 296 C 1500 282, 1400 292, 1310 314 C 1250 330, 1190 344, 1140 360 L 1600 360 Z"
          fill="var(--fg-snow)"
        />

        {/* Pines */}
        <g fill="var(--fg-pine)">
          {LEFT_PINES.map(([cx, h]) => (
            <path key={`lp-${cx}`} d={pinePath(cx, 306, h)} />
          ))}
          {RIGHT_PINES.map(([cx, h]) => (
            <path key={`rp-${cx}`} d={pinePath(cx, 304, h)} />
          ))}
        </g>
        <path
          d="M0 322 C 140 300, 260 314, 380 340 L 420 360 L 0 360 Z"
          fill="var(--fg-snow)"
        />
        <path
          d="M1600 318 C 1480 300, 1360 314, 1260 338 L 1220 360 L 1600 360 Z"
          fill="var(--fg-snow)"
        />
      </svg>
    </div>
  );
}

export const FrostBackdrop = memo(FrostBackdropImpl);
