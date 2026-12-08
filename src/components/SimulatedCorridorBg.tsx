import { FLOOR_META } from '../data/buildingGraph';
import type { NavNode } from '../types/navigation';

interface SimulatedCorridorBgProps {
  currentNode: NavNode;
  headingDeg: number;
  floorDelta: number;
}

/**
 * Realistisch wirkender, perspektivischer Schulflur- & Weihnachtsbasar-Hintergrund
 * für den automatischen Demo-/Simulationsmodus (Desktop / ohne Kamera).
 * Bewegt sich flüssig mit dem virtuellen Kompass mit.
 */
export function SimulatedCorridorBg({
  currentNode,
  headingDeg,
  floorDelta,
}: SimulatedCorridorBgProps) {
  // Subtle horizontal parallax shift tied to heading
  const normalizedAngle = ((headingDeg % 360) + 360) % 360;
  const parallaxX = Math.sin((normalizedAngle * Math.PI) / 180) * 34;

  const isStairs = currentNode.kind === 'stairs' || floorDelta !== 0;
  const isHall = currentNode.id === 'EG-159a' || currentNode.id === 'OG-259' || currentNode.id === 'EG-128' || currentNode.id === 'EG-129';

  return (
    <div
      className="absolute inset-0 overflow-hidden bg-[#0a1b15]"
      data-testid="simulated-corridor-bg"
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 1200 900"
        preserveAspectRatio="xMidYMid slice"
        className="h-full w-full transition-transform duration-150 ease-out"
        style={{ transform: `translateX(${parallaxX * 0.45}px) scale(1.06)` }}
      >
        <defs>
          <linearGradient id="ceilingGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#091611" />
            <stop offset="100%" stopColor="#162e25" />
          </linearGradient>
          <linearGradient id="floorGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1b2b24" />
            <stop offset="40%" stopColor="#263930" />
            <stop offset="100%" stopColor="#101c17" />
          </linearGradient>
          <linearGradient id="wallLeft" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#13261f" />
            <stop offset="100%" stopColor="#213d32" />
          </linearGradient>
          <linearGradient id="wallRight" x1="1" y1="0" x2="0" y2="0">
            <stop offset="0%" stopColor="#10211b" />
            <stop offset="100%" stopColor="#1e382e" />
          </linearGradient>
          <radialGradient id="warmLantern" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#F5C968" stopOpacity="0.65" />
            <stop offset="55%" stopColor="#E5A93B" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#E5A93B" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Ceiling */}
        <polygon points="0,0 1200,0 820,290 380,290" fill="url(#ceilingGrad)" />
        {/* Floor */}
        <polygon points="0,900 1200,900 820,610 380,610" fill="url(#floorGrad)" />
        {/* Left Corridor Wall */}
        <polygon points="0,0 380,290 380,610 0,900" fill="url(#wallLeft)" />
        {/* Right Corridor Wall */}
        <polygon points="1200,0 820,290 820,610 1200,900" fill="url(#wallRight)" />
        {/* Far End Wall */}
        <rect x="380" y="290" width="440" height="320" fill="#182f27" />

        {/* Architectural perspective ceiling beams & floor seams */}
        {[0, 1, 2, 3].map((i) => {
          const t = i / 4;
          const xL = 60 + t * 320;
          const xR = 1140 - t * 320;
          const yTop = 45 + t * 245;
          const yBot = 855 - t * 245;
          return (
            <g key={i} opacity={0.48 - t * 0.08}>
              <line x1={xL} y1={yTop} x2={xR} y2={yTop} stroke="#365c4d" strokeWidth="2" />
              <line x1={xL} y1={yBot} x2={xR} y2={yBot} stroke="#365c4d" strokeWidth="1.5" />
              {/* Warm recessed ceiling light */}
              <ellipse cx="600" cy={yTop + 14} rx={58 - t * 32} ry={8 - t * 4} fill="#F3C969" opacity="0.55" />
              <circle cx="600" cy={yTop + 18} r={95 - t * 40} fill="url(#warmLantern)" />
            </g>
          );
        })}

        {/* Perspective floor tile lines */}
        <line x1="600" y1="610" x2="600" y2="900" stroke="#2d493d" strokeWidth="1.5" />
        <line x1="490" y1="610" x2="260" y2="900" stroke="#2d493d" strokeWidth="1.5" />
        <line x1="710" y1="610" x2="940" y2="900" stroke="#2d493d" strokeWidth="1.5" />

        {/* Classroom Doors on Left & Right Walls */}
        <polygon points="95,210 215,280 215,695 95,785" fill="#2a241d" stroke="#534636" strokeWidth="3" />
        <polygon points="108,228 202,284 202,685 108,762" fill="#3a2f22" opacity="0.7" />
        <polygon points="270,305 338,340 338,630 270,670" fill="#262019" stroke="#4d4132" strokeWidth="2.5" />

        <polygon points="1105,210 985,280 985,695 1105,785" fill="#2a241d" stroke="#534636" strokeWidth="3" />
        <polygon points="1092,228 998,284 998,685 1092,762" fill="#3a2f22" opacity="0.7" />
        <polygon points="930,305 862,340 862,630 930,670" fill="#262019" stroke="#4d4132" strokeWidth="2.5" />

        {/* Festive Pine Garland & Warm Fairy Lights across corridor */}
        <path
          d="M 190 140 Q 600 240 1010 140"
          fill="none"
          stroke="#19432d"
          strokeWidth="16"
          strokeLinecap="round"
        />
        <path
          d="M 190 140 Q 600 240 1010 140"
          fill="none"
          stroke="#276042"
          strokeWidth="8"
          strokeDasharray="10 12"
          strokeLinecap="round"
        />
        {[0.12, 0.24, 0.36, 0.5, 0.64, 0.76, 0.88].map((t, idx) => {
          const gx = 190 + (1010 - 190) * t;
          const gy = 140 + Math.sin(t * Math.PI) * 52;
          return (
            <g key={idx}>
              <circle cx={gx} cy={gy} r="14" fill="url(#warmLantern)" />
              <circle cx={gx} cy={gy} r="4.5" fill={idx % 2 === 0 ? '#FFE299' : '#DF4747'} />
            </g>
          );
        })}

        {/* Far End Architectural Feature: Staircase steps OR Bazaar archway */}
        {isStairs ? (
          <g>
            {[0, 1, 2, 3, 4, 5].map((s) => (
              <rect
                key={s}
                x={430 + s * 8}
                y={575 - s * 22}
                width={340 - s * 16}
                height="16"
                fill={s % 2 === 0 ? '#2b473b' : '#213a2f'}
                stroke="#4d7866"
                strokeWidth="1"
              />
            ))}
            <line x1="435" y1="595" x2="475" y2="445" stroke="#d9aa43" strokeWidth="4" />
            <line x1="765" y1="595" x2="725" y2="445" stroke="#d9aa43" strokeWidth="4" />
          </g>
        ) : isHall ? (
          <g>
            <rect x="425" y="340" width="350" height="250" rx="8" fill="#132820" stroke="#c99c3c" strokeWidth="2" opacity="0.85" />
            {/* Stylized Christmas tree silhouette in background hall */}
            <polygon points="600,370 555,465 645,465" fill="#1b4d36" />
            <polygon points="600,415 540,520 660,520" fill="#17422e" />
            <polygon points="600,465 525,575 675,575" fill="#143827" />
            <circle cx="600" cy="368" r="8" fill="#F3C969" />
          </g>
        ) : (
          <g>
            <rect x="495" y="370" width="210" height="240" fill="#142921" stroke="#365c4d" strokeWidth="3" />
            <rect x="515" y="395" width="76" height="105" fill="#1c3c31" stroke="#426b5b" strokeWidth="1.5" />
            <rect x="609" y="395" width="76" height="105" fill="#1c3c31" stroke="#426b5b" strokeWidth="1.5" />
          </g>
        )}

        {/* Wall Plaque on Left Wall showing current Wing & Floor */}
        <g transform="translate(248, 390) skewY(16)">
          <rect x="0" y="0" width="78" height="42" rx="4" fill="#0c1e17" stroke="#dfb043" strokeWidth="1.5" />
          <text x="39" y="18" textAnchor="middle" fill="#f3c969" fontSize="11" fontWeight="700" fontFamily="monospace">
            {FLOOR_META[currentNode.floor].shortName}
          </text>
          <text x="39" y="32" textAnchor="middle" fill="#e5e0d5" fontSize="9" fontFamily="sans-serif">
            {currentNode.roomNumber ?? currentNode.wing.slice(0, 10)}
          </text>
        </g>
      </svg>

      {/* Subtle directional vignette for high-contrast HUD legibility */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#071510]/70 via-transparent to-[#071510]/85" />
    </div>
  );
}
