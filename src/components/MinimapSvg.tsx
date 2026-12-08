import { useMemo, useRef, useState } from 'react';
import { RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import {
  CORRIDOR_SHAPES,
  FLOOR_META,
  MAP_HEIGHT,
  MAP_WIDTH,
  ROOM_SHAPES,
} from '../data/buildingGraph';
import { CATEGORY_META } from '../data/stands';
import type { BazaarStand, FloorId, NavNode, RouteResult, StandCategory } from '../types/navigation';
import {
  FLOOR_ZONE_BANNERS,
  MAP_FILTER_OPTIONS,
  getFriendlyRoomSubtitle,
  getFriendlyStandShortName,
  matchesMapFilter,
  type MapFilterId,
} from '../utils/mapLabels';

interface MinimapSvgProps {
  activeFloor: FloorId;
  onFloorChange: (floor: FloorId) => void;
  currentNode: NavNode;
  targetNode: NavNode | null;
  route: RouteResult | null;
  headingDeg: number;
  stands: BazaarStand[];
  expanded: boolean;
  selectedNodeId?: string | null;
  onSelectRoom?: (nodeId: string) => void;
}

const FLOORS: FloorId[] = ['EG', 'OG', 'DG'];

const FRIENDLY_FLOOR_LABELS: Record<FloorId, { full: string; compact: string }> = {
  EG: { full: 'Erdgeschoss', compact: 'EG' },
  OG: { full: '1. Stock', compact: '1. OG' },
  DG: { full: 'Dachgeschoss', compact: 'DG' },
};

/** Crisp tiny SVG pictogram inside bazaar stands so parents & kids recognize stand types at a glance */
function renderCategoryIconSvg(category: StandCategory, x: number, y: number, color: string) {
  switch (category) {
    case 'essen':
      // Simple warm cup/mug pictogram
      return (
        <g transform={`translate(${x - 4.5}, ${y - 4.5})`} className="pointer-events-none">
          <rect x="1" y="2.5" width="5.5" height="5.5" rx="1.2" fill={color} />
          <path d="M 6.5 3.8 Q 8.8 3.8 8.8 5.2 Q 8.8 6.6 6.5 6.6" fill="none" stroke={color} strokeWidth="1.2" />
          <path d="M 2.5 1.3 L 2.5 0.3 M 4.8 1.3 L 4.8 0.3" stroke={color} strokeWidth="1" strokeLinecap="round" />
        </g>
      );
    case 'basteln':
      // Crisp 4-point star pictogram
      return (
        <path
          d={`M ${x} ${y - 5} L ${x + 1.6} ${y - 1.6} L ${x + 5} ${y} L ${x + 1.6} ${y + 1.6} L ${x} ${y + 5} L ${x - 1.6} ${y + 1.6} L ${x - 5} ${y} L ${x - 1.6} ${y - 1.6} Z`}
          fill={color}
          className="pointer-events-none"
        />
      );
    case 'buehne':
      // Crisp music note pictogram
      return (
        <g transform={`translate(${x - 4}, ${y - 4.5})`} className="pointer-events-none">
          <path d="M 3 7.5 L 3 2 L 8 1 L 8 6.5" fill="none" stroke={color} strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="2" cy="7.5" r="1.5" fill={color} />
          <circle cx="7" cy="6.5" r="1.5" fill={color} />
        </g>
      );
    case 'info':
    default:
      // Crisp info / service circle
      return (
        <g className="pointer-events-none">
          <circle cx={x} cy={y} r="4.5" fill={color} />
          <text
            x={x}
            y={y + 2.6}
            textAnchor="middle"
            fill="#071510"
            fontSize="7"
            fontWeight="800"
            fontFamily="sans-serif"
          >
            i
          </text>
        </g>
      );
  }
}

export function MinimapSvg({
  activeFloor,
  onFloorChange,
  currentNode,
  targetNode,
  route,
  headingDeg,
  stands,
  expanded,
  selectedNodeId = null,
  onSelectRoom,
}: MinimapSvgProps) {
  const [activeFilter, setActiveFilter] = useState<MapFilterId>('alle');
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [panOffset, setPanOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragRef = useRef<{
    active: boolean;
    moved: boolean;
    startClientX: number;
    startClientY: number;
    startPanX: number;
    startPanY: number;
  }>({
    active: false,
    moved: false,
    startClientX: 0,
    startClientY: 0,
    startPanX: 0,
    startPanY: 0,
  });

  const corridors = useMemo(
    () => CORRIDOR_SHAPES.filter((c) => c.floor === activeFloor),
    [activeFloor],
  );

  const rooms = useMemo(
    () => ROOM_SHAPES.filter((r) => r.floor === activeFloor),
    [activeFloor],
  );

  const zoneBanners = useMemo(
    () => FLOOR_ZONE_BANNERS.filter((z) => z.floor === activeFloor),
    [activeFloor],
  );

  const standByNodeId = useMemo(() => {
    const map = new Map<string, BazaarStand>();
    for (const s of stands) {
      map.set(s.nodeId, s);
    }
    return map;
  }, [stands]);

  // Count matching items on other floors when a visitor filter is active (helpful floor-switch hint!)
  const otherFloorMatches = useMemo(() => {
    if (!expanded || activeFilter === 'alle') return [];
    const results: Array<{ floor: FloorId; count: number }> = [];
    for (const fl of FLOORS) {
      if (fl === activeFloor) continue;
      const count = ROOM_SHAPES.filter(
        (r) => r.floor === fl && matchesMapFilter(r, standByNodeId.get(r.nodeId), activeFilter),
      ).length;
      if (count > 0) {
        results.push({ floor: fl, count });
      }
    }
    return results;
  }, [expanded, activeFilter, activeFloor, standByNodeId]);

  // Split route into contiguous polyline segments on the active floor
  const routePolylines = useMemo(() => {
    if (!route || route.nodes.length < 2) return [];
    const segments: string[] = [];
    let currentPoints: string[] = [];

    for (const node of route.nodes) {
      if (node.floor === activeFloor) {
        currentPoints.push(`${node.x},${node.y}`);
      } else if (currentPoints.length > 0) {
        if (currentPoints.length >= 2) {
          segments.push(currentPoints.join(' '));
        }
        currentPoints = [];
      }
    }
    if (currentPoints.length >= 2) {
      segments.push(currentPoints.join(' '));
    }
    return segments;
  }, [route, activeFloor]);

  // Identify deduplicated floor transition nodes along the route on this floor
  const transitionNodes = useMemo(() => {
    if (!route) return [];
    const byNodeId = new Map<string, { node: NavNode; direction: 'up' | 'down' }>();
    for (const step of route.steps) {
      if (step.floorDelta !== 0) {
        const direction: 'up' | 'down' = step.floorDelta > 0 ? 'up' : 'down';
        if (step.fromNode.floor === activeFloor) {
          byNodeId.set(step.fromNode.id, { node: step.fromNode, direction });
        } else if (step.toNode.floor === activeFloor && !byNodeId.has(step.toNode.id)) {
          byNodeId.set(step.toNode.id, { node: step.toNode, direction });
        }
      }
    }
    return Array.from(byNodeId.values());
  }, [route, activeFloor]);

  // Find the actively selected room shape on the visible floor (for glowing overlay & infobox)
  const selectedRoom = useMemo(
    () => (selectedNodeId ? rooms.find((r) => r.nodeId === selectedNodeId) ?? null : null),
    [rooms, selectedNodeId],
  );

  // Base viewBox before zoom/pan
  const baseBox = useMemo(() => {
    if (expanded) {
      if (activeFloor === 'DG') {
        return { x: 310, y: 120, w: 320, h: 250 };
      }
      return { x: 16, y: 8, w: MAP_WIDTH - 20, h: MAP_HEIGHT - 4 };
    }

    if (activeFloor === 'DG') {
      return { x: 350, y: 140, w: 245, h: 200 };
    }

    if (currentNode.floor === activeFloor) {
      const boxW = 440;
      const boxH = 250;
      const vx = Math.max(16, Math.min(MAP_WIDTH - boxW, currentNode.x - boxW / 2));
      const vy = Math.max(16, Math.min(MAP_HEIGHT - boxH, currentNode.y - boxH / 2));
      return { x: vx, y: vy, w: boxW, h: boxH };
    }
    return { x: 24, y: 20, w: MAP_WIDTH - 36, h: MAP_HEIGHT - 16 };
  }, [expanded, activeFloor, currentNode]);

  // Effective viewBox applying smooth visitor zoom & pan in expanded mode
  const viewBox = useMemo(() => {
    if (!expanded || zoomLevel <= 1) {
      return `${baseBox.x} ${baseBox.y} ${baseBox.w} ${baseBox.h}`;
    }
    const w = baseBox.w / zoomLevel;
    const h = baseBox.h / zoomLevel;
    const centerX = baseBox.x + baseBox.w / 2 + panOffset.x;
    const centerY = baseBox.y + baseBox.h / 2 + panOffset.y;
    const clampedX = Math.max(baseBox.x - 40, Math.min(baseBox.x + baseBox.w - w + 40, centerX - w / 2));
    const clampedY = Math.max(baseBox.y - 40, Math.min(baseBox.y + baseBox.h - h + 40, centerY - h / 2));
    return `${clampedX.toFixed(1)} ${clampedY.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}`;
  }, [expanded, baseBox, zoomLevel, panOffset]);

  // Floors touched by current route
  const routeFloors = useMemo(() => {
    const set = new Set<FloorId>();
    if (route) {
      route.nodes.forEach((n) => set.add(n.floor));
    }
    return set;
  }, [route]);

  // View cone SVG path pointing in headingDeg (0 = North / -Y)
  const conePath = useMemo(() => {
    const r = expanded ? 56 : 48;
    const spreadRad = (28 * Math.PI) / 180;
    const centerRad = ((headingDeg - 90) * Math.PI) / 180;
    const x1 = currentNode.x + Math.cos(centerRad - spreadRad) * r;
    const y1 = currentNode.y + Math.sin(centerRad - spreadRad) * r;
    const x2 = currentNode.x + Math.cos(centerRad + spreadRad) * r;
    const y2 = currentNode.y + Math.sin(centerRad + spreadRad) * r;
    return `M ${currentNode.x} ${currentNode.y} L ${x1} ${y1} A ${r} ${r} 0 0 1 ${x2} ${y2} Z`;
  }, [currentNode, headingDeg, expanded]);

  const handleResetView = () => {
    setZoomLevel(1);
    setPanOffset({ x: 0, y: 0 });
  };

  const handleFloorSwitch = (fl: FloorId) => {
    handleResetView();
    onFloorChange(fl);
  };

  return (
    <div className="flex h-full w-full flex-col" data-testid="minimap-container">
      {/* Row 1: Floor Selector + Zoom Controls (expanded) */}
      <div className="flex items-center justify-between gap-2 pb-2">
        <div
          className="inline-flex items-center rounded-lg bg-[#071510] p-0.5 border border-[#F3C969]/20"
          role="tablist"
          aria-label="Stockwerk wählen"
        >
          {FLOORS.map((fl) => {
            const isActive = fl === activeFloor;
            const hasRoute = routeFloors.has(fl);
            const isUserHere = currentNode.floor === fl;
            return (
              <button
                key={fl}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={(e) => {
                  e.stopPropagation();
                  handleFloorSwitch(fl);
                }}
                className={`min-h-[38px] px-2.5 sm:px-3.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-[#F3C969] text-[#071510]'
                    : 'text-[#F5F2EA]/75 hover:text-[#F5F2EA]'
                }`}
              >
                <span className="sm:hidden">{FRIENDLY_FLOOR_LABELS[fl].compact}</span>
                <span className="hidden sm:inline">
                  {expanded ? FRIENDLY_FLOOR_LABELS[fl].full : FRIENDLY_FLOOR_LABELS[fl].compact}
                </span>
                {isUserHere && !isActive ? ' · Hier' : hasRoute && !isActive ? ' · Weg' : ''}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {expanded && (
            <div className="flex items-center gap-1" aria-label="Kartenansicht zoomen">
              <button
                type="button"
                onClick={() => setZoomLevel((z) => Math.min(2.4, Number((z + 0.45).toFixed(2))))}
                disabled={zoomLevel >= 2.35}
                aria-label="Karte vergrößern"
                className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border border-white/15 bg-[#0D221B] text-[#F5F2EA] hover:border-[#F3C969]/50 disabled:opacity-40 cursor-pointer"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setZoomLevel((z) => {
                    const next = Math.max(1, Number((z - 0.45).toFixed(2)));
                    if (next <= 1) setPanOffset({ x: 0, y: 0 });
                    return next;
                  });
                }}
                disabled={zoomLevel <= 1}
                aria-label="Karte verkleinern"
                className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border border-white/15 bg-[#0D221B] text-[#F5F2EA] hover:border-[#F3C969]/50 disabled:opacity-40 cursor-pointer"
              >
                <ZoomOut className="h-4 w-4" />
              </button>
              {zoomLevel > 1 && (
                <button
                  type="button"
                  onClick={handleResetView}
                  aria-label="Ganze Etage zeigen"
                  className="flex min-h-[38px] items-center gap-1 rounded-lg border border-[#F3C969]/35 bg-[#122D23] px-2.5 text-[11px] font-semibold text-[#F3C969] hover:bg-[#193D30] whitespace-nowrap cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Übersicht</span>
                </button>
              )}
            </div>
          )}
          <span className="pl-1 text-[11px] font-medium text-[#F5F2EA]/65 whitespace-nowrap">
            N ↑
          </span>
        </div>
      </div>

      {/* Row 2: Visitor-Friendly Quick Filter Bar ("Was suchst du?" — expanded mode only) */}
      {expanded && (
        <div
          className="mb-2 flex items-center gap-1.5 overflow-x-auto pb-0.5"
          role="group"
          aria-label="Orte auf dem Plan hervorheben"
          data-testid="map-visitor-filters"
        >
          {MAP_FILTER_OPTIONS.map((opt) => {
            const isActive = activeFilter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={isActive}
                onClick={() => setActiveFilter(opt.id)}
                className={`min-h-[38px] rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-[#F3C969] text-[#071510]'
                    : 'border border-white/12 bg-[#0D221B] text-[#F5F2EA]/80 hover:border-[#F3C969]/40 hover:text-[#F5F2EA]'
                }`}
              >
                <span className="sm:hidden">{opt.shortLabel}</span>
                <span className="hidden sm:inline">{opt.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Interactive simplified vector SVG floor plan */}
      <div
        className={`relative flex-1 overflow-hidden rounded-xl border border-[#F3C969]/20 bg-[#081712] ${
          expanded && zoomLevel > 1 ? 'cursor-grab active:cursor-grabbing' : ''
        }`}
        onPointerDown={(e) => {
          if (!expanded || zoomLevel <= 1) return;
          dragRef.current = {
            active: true,
            moved: false,
            startClientX: e.clientX,
            startClientY: e.clientY,
            startPanX: panOffset.x,
            startPanY: panOffset.y,
          };
        }}
        onPointerMove={(e) => {
          if (!dragRef.current.active) return;
          const dx = e.clientX - dragRef.current.startClientX;
          const dy = e.clientY - dragRef.current.startClientY;
          if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
            dragRef.current.moved = true;
          }
          const scale = (baseBox.w / zoomLevel) / Math.max(320, e.currentTarget.clientWidth);
          setPanOffset({
            x: dragRef.current.startPanX - dx * scale,
            y: dragRef.current.startPanY - dy * scale,
          });
        }}
        onPointerUp={() => {
          dragRef.current.active = false;
        }}
        onPointerLeave={() => {
          dragRef.current.active = false;
        }}
      >
        <svg
          viewBox={viewBox}
          className="h-full w-full select-none"
          role="img"
          aria-label={`Gebäudekarte ${FLOOR_META[activeFloor].fullName}`}
        >
          <defs>
            <radialGradient id="userConeGrad" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#F3C969" stopOpacity="0.6" />
              <stop offset="100%" stopColor="#F3C969" stopOpacity="0.02" />
            </radialGradient>
            <pattern id="mapGrid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path
                d="M 40 0 L 0 0 0 40"
                fill="none"
                stroke="#163529"
                strokeWidth="0.7"
                opacity="0.35"
              />
            </pattern>
          </defs>

          <rect x="0" y="0" width={MAP_WIDTH} height={MAP_HEIGHT} fill="url(#mapGrid)" />

          {/* Clear Wing / Area Orientation Headers for visitors who don't know the school */}
          {expanded &&
            zoneBanners.map((zone) => (
              <text
                key={zone.id}
                x={zone.x}
                y={zone.y}
                textAnchor="middle"
                fill="#A8C7B9"
                fontSize="10.5"
                fontWeight="700"
                letterSpacing="1.2"
                fontFamily="Plus Jakarta Sans, sans-serif"
                className="pointer-events-none"
              >
                {zone.label}
              </text>
            ))}

          {/* Architectural Lichthof / lightwell void on EG between Atrium 183 and Mitteltrakt */}
          {activeFloor === 'EG' && (
            <g opacity="0.32" className="pointer-events-none">
              <rect
                x="302"
                y="284"
                width="44"
                height="134"
                rx="4"
                fill="#071510"
                stroke="#2e5e4b"
                strokeWidth="1.2"
                strokeDasharray="4 3"
              />
              <line x1="302" y1="284" x2="346" y2="418" stroke="#2e5e4b" strokeWidth="0.9" />
              <line x1="346" y1="284" x2="302" y2="418" stroke="#2e5e4b" strokeWidth="0.9" />
              {expanded && (
                <text
                  x="324"
                  y="354"
                  textAnchor="middle"
                  fill="#84a89a"
                  fontSize="7.5"
                  fontFamily="sans-serif"
                  transform="rotate(-90 324 354)"
                >
                  Lichthof
                </text>
              )}
            </g>
          )}

          {/* Unmistakable "Eingang" landmark arrow at main north doorway into Halle 159a (EG) */}
          {expanded && activeFloor === 'EG' && (
            <g className="pointer-events-none">
              <rect
                x="304"
                y="142"
                width="74"
                height="22"
                rx="6"
                fill="#193E30"
                stroke="#F3C969"
                strokeWidth="1.3"
              />
              <text
                x="341"
                y="156.5"
                textAnchor="middle"
                fill="#FDE68A"
                fontSize="9.5"
                fontWeight="700"
                fontFamily="Plus Jakarta Sans, sans-serif"
              >
                Eingang ↓
              </text>
              <line
                x1="341"
                y1="164"
                x2="341"
                y2="218"
                stroke="#F3C969"
                strokeWidth="1.4"
                strokeDasharray="3 3"
                opacity="0.7"
              />
            </g>
          )}

          {/* Architectural roof context silhouette on OG (Sporthalle & Atrium below) */}
          {activeFloor === 'OG' && (
            <g opacity="0.24" className="pointer-events-none">
              <rect
                x="350"
                y="486"
                width="242"
                height="198"
                rx="6"
                fill="#112920"
                stroke="#2e5e4b"
                strokeWidth="1.4"
                strokeDasharray="6 4"
              />
              <text
                x="471"
                y="588"
                textAnchor="middle"
                fill="#9fb8ad"
                fontSize="11"
                fontFamily="sans-serif"
              >
                Darunter: Sporthalle (EG)
              </text>
              <rect
                x="156"
                y="282"
                width="142"
                height="138"
                rx="6"
                fill="#112920"
                stroke="#2e5e4b"
                strokeWidth="1.2"
                strokeDasharray="5 4"
              />
              <text
                x="227"
                y="354"
                textAnchor="middle"
                fill="#9fb8ad"
                fontSize="9.5"
                fontFamily="sans-serif"
              >
                Darunter: Atrium (EG)
              </text>
            </g>
          )}

          {/* Building core silhouette on DG */}
          {activeFloor === 'DG' && (
            <g opacity="0.28" className="pointer-events-none">
              <rect
                x="350"
                y="186"
                width="246"
                height="126"
                rx="6"
                fill="#132e24"
                stroke="#2a5746"
                strokeWidth="1.5"
                strokeDasharray="6 4"
              />
              <text
                x="473"
                y="179"
                textAnchor="middle"
                fill="#9fb8ad"
                fontSize="9"
                fontFamily="sans-serif"
              >
                Direkt über dem Haupteingang (Halle 159a)
              </text>
            </g>
          )}

          {/* Walkable Corridors — visibly lighter so parents immediately recognize walking paths */}
          {corridors.map((c) => (
            <g key={c.id} className="pointer-events-none">
              <rect
                x={c.x}
                y={c.y}
                width={c.w}
                height={c.h}
                rx="4"
                fill="#1A3E30"
                stroke="#356E58"
                strokeWidth="1.2"
              />
              {expanded && c.label && (
                <text
                  x={c.labelX ?? c.x + c.w / 2}
                  y={c.labelY ?? c.y + c.h / 2 + 3}
                  textAnchor="middle"
                  fill="#9BC2B2"
                  fontSize="8.5"
                  fontWeight="600"
                  transform={
                    c.rotateLabel
                      ? `rotate(-90 ${c.x + c.w / 2} ${c.y + c.h / 2})`
                      : undefined
                  }
                >
                  {c.label}
                </text>
              )}
            </g>
          ))}

          {/* Rooms — bazaar stands, toilets, stairs & elevator stand out clearly over quiet classrooms */}
          {rooms.map((room) => {
            const stand = standByNodeId.get(room.nodeId);
            const isTarget = targetNode?.id === room.nodeId;
            const isCurrent = currentNode.id === room.nodeId;
            const isSelected = selectedNodeId === room.nodeId;
            const clickable = Boolean(onSelectRoom);
            const filterActive = expanded && activeFilter !== 'alle';
            const matchesFilter = !filterActive || matchesMapFilter(room, stand, activeFilter);
            const isKeyPlace =
              Boolean(stand) ||
              room.category === 'wc' ||
              room.category === 'elevator' ||
              room.category === 'stairs' ||
              room.category === 'hall' ||
              room.category === 'sports' ||
              room.category === 'atrium';

            // Calm figure-ground hierarchy: empty classrooms stay quiet; bazaar stands & facilities pop
            let fill = isKeyPlace ? '#122C23' : '#0D211A';
            let stroke = isKeyPlace ? '#2D5E4C' : '#1E4134';
            if (room.category === 'hall') fill = '#183C2F';
            if (room.category === 'sports') fill = '#15362A';
            if (room.category === 'atrium') fill = '#123328';
            if (room.category === 'wc') {
              fill = '#153C42';
              stroke = '#4BB2C0';
            }
            if (room.category === 'stairs') {
              fill = '#2F2615';
              stroke = '#C89B3C';
            }
            if (room.category === 'elevator') {
              fill = '#1B3A54';
              stroke = '#60A5FA';
            }
            if (stand) {
              fill = '#1E4433';
              stroke = CATEGORY_META[stand.category].accent;
            }
            if (isTarget) {
              fill = '#541F22';
              stroke = '#F3C969';
            }
            if (isSelected) {
              fill = '#2D5944';
              stroke = '#FDE68A';
            }

            const dimRoom = filterActive && !matchesFilter && !isSelected && !isTarget;
            const cx = room.id === 'r-eg-159a' ? room.x + 48 : room.x + room.w / 2;
            const cy = room.id === 'r-eg-159a' ? room.y + 34 : room.y + room.h / 2;
            const shortStandName = stand ? getFriendlyStandShortName(stand) : null;
            const showStandNameOnRoom =
              expanded &&
              Boolean(shortStandName) &&
              (room.w >= 46 ||
                room.id === 'r-eg-159a' ||
                (shortStandName !== null && shortStandName.length <= 4 && room.w >= 28));
            const showSmallWcTag = expanded && !stand && room.category === 'wc' && room.w >= 34;
            const isVerticalStairs =
              room.category === 'stairs' && room.h > room.w * 1.4 && room.w < 32;

            const accessibleName = stand
              ? `${stand.name} (Raum ${room.roomNumber})`
              : `${room.label} – ${getFriendlyRoomSubtitle(room)}`;

            return (
              <g
                key={room.id}
                role={clickable ? 'button' : undefined}
                tabIndex={clickable ? 0 : undefined}
                aria-label={clickable ? accessibleName : undefined}
                aria-pressed={clickable ? isSelected : undefined}
                data-room-node={room.nodeId}
                data-filter-match={matchesFilter ? 'true' : 'false'}
                opacity={dimRoom ? 0.28 : 1}
                onClick={
                  clickable
                    ? (e) => {
                        e.stopPropagation();
                        if (dragRef.current.moved) {
                          dragRef.current.moved = false;
                          return;
                        }
                        onSelectRoom?.(room.nodeId);
                      }
                    : undefined
                }
                onKeyDown={
                  clickable
                    ? (e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          e.stopPropagation();
                          onSelectRoom?.(room.nodeId);
                        }
                      }
                    : undefined
                }
                className={clickable ? 'sgg-room-clickable' : undefined}
              >
                <title>{accessibleName}</title>
                {room.customPath ? (
                  <path
                    d={room.customPath}
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={
                      isSelected ? 3.2 : isTarget || isCurrent || (filterActive && matchesFilter) ? 2.5 : stand ? 1.8 : 1.15
                    }
                    className="sgg-room-body"
                  />
                ) : (
                  <rect
                    x={room.x}
                    y={room.y}
                    width={room.w}
                    height={room.h}
                    rx={
                      room.id === 'r-eg-101' ||
                      room.id === 'r-eg-102' ||
                      room.id === 'r-eg-106' ||
                      room.id === 'r-eg-134' ||
                      room.id === 'r-eg-133' ||
                      room.id === 'r-eg-132' ||
                      room.id === 'r-eg-131'
                        ? 10
                        : 4
                    }
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={
                      isSelected ? 3.2 : isTarget || isCurrent || (filterActive && matchesFilter) ? 2.5 : stand ? 1.8 : 1.15
                    }
                    className="sgg-room-body"
                  />
                )}

                {/* Friendly primary text inside room: Bazaar Stand Name > WC/Aufzug/Treppe > quiet Room Number */}
                {showStandNameOnRoom && shortStandName ? (
                  <g className="pointer-events-none">
                    <text
                      x={cx}
                      y={cy - (room.h >= 34 ? 1 : 0)}
                      textAnchor="middle"
                      fill={isSelected || isTarget ? '#FDE68A' : '#FFFFFF'}
                      fontSize={
                        room.w >= 88
                          ? 11.5
                          : shortStandName.length >= 8 && room.w < 62
                            ? 7.6
                            : room.w >= 58
                              ? 9.6
                              : room.w >= 42
                                ? 8.4
                                : 7.6
                      }
                      fontWeight="700"
                      fontFamily="Plus Jakarta Sans, sans-serif"
                    >
                      {shortStandName}
                    </text>
                    {room.h >= 34 && (
                      <text
                        x={cx}
                        y={cy + (room.h >= 42 ? 11 : 9.5)}
                        textAnchor="middle"
                        fill="#BFD8CC"
                        fontSize={room.w < 38 ? 6.8 : 7.6}
                        fontWeight="600"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {room.roomNumber}
                      </text>
                    )}
                  </g>
                ) : showSmallWcTag ? (
                  <text
                    x={cx}
                    y={cy + 3.5}
                    textAnchor="middle"
                    fill="#A5F3FC"
                    fontSize={room.h < 22 ? 7.2 : 8.5}
                    fontWeight="700"
                    fontFamily="Plus Jakarta Sans, sans-serif"
                    className="pointer-events-none"
                  >
                    WC
                  </text>
                ) : room.category === 'elevator' ? (
                  <text
                    x={cx}
                    y={cy + 3}
                    textAnchor="middle"
                    fill="#DBEAFE"
                    fontSize="7.4"
                    fontWeight="700"
                    fontFamily="Plus Jakarta Sans, sans-serif"
                    className="pointer-events-none"
                  >
                    ⇅ Lift
                  </text>
                ) : isVerticalStairs ? (
                  <text
                    x={cx}
                    y={cy + 3}
                    textAnchor="middle"
                    fill="#F5D88E"
                    fontSize="7.4"
                    fontWeight="700"
                    fontFamily="Plus Jakarta Sans, sans-serif"
                    transform={`rotate(-90 ${cx} ${cy})`}
                    className="pointer-events-none"
                  >
                    Treppe
                  </text>
                ) : (
                  <text
                    x={cx}
                    y={cy + 3.5}
                    textAnchor="middle"
                    fill={
                      isSelected || isTarget
                        ? '#FDE68A'
                        : room.category === 'stairs'
                          ? '#F5D88E'
                          : stand
                            ? '#FFFFFF'
                            : '#87A99B'
                    }
                    fontSize={room.w < 32 || room.h < 22 ? 7 : room.w < 42 ? 8.2 : 9.4}
                    fontWeight={isSelected || stand || isTarget || room.category === 'stairs' ? '700' : '500'}
                    fontFamily="JetBrains Mono, monospace"
                    className="pointer-events-none"
                  >
                    {room.category === 'stairs' && expanded && room.w >= 48
                      ? 'Treppe'
                      : room.roomNumber}
                  </text>
                )}

                {/* Crisp category vector icon on bazaar stand rooms (only when room is wide enough to avoid text collision) */}
                {stand &&
                  (expanded
                    ? room.w >= 46 || room.id === 'r-eg-159a'
                      ? renderCategoryIconSvg(
                          stand.category,
                          room.id === 'r-eg-159a' ? room.x + 14 : room.x + room.w - 10,
                          room.id === 'r-eg-159a' ? room.y + 13 : room.y + 10,
                          CATEGORY_META[stand.category].accent,
                        )
                      : null
                    : (
                        <circle
                          cx={room.x + room.w - 8}
                          cy={room.y + 8}
                          r={3.5}
                          fill={CATEGORY_META[stand.category].accent}
                          stroke="#071510"
                          strokeWidth="1.2"
                          className="pointer-events-none"
                        />
                      ))}
              </g>
            );
          })}

          {/* Animated A* Route Path */}
          {routePolylines.map((points, idx) => (
            <g key={idx} className="pointer-events-none">
              <polyline
                points={points}
                fill="none"
                stroke="#071510"
                strokeWidth="8.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.75"
              />
              <polyline
                points={points}
                fill="none"
                stroke="#F3C969"
                strokeWidth="4.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="route-path-animated"
              />
            </g>
          ))}

          {/* Floor transition markers along route */}
          {transitionNodes.map((t, i) => (
            <g key={`${t.node.id}-${i}`} className="pointer-events-none">
              <circle
                cx={t.node.x}
                cy={t.node.y}
                r="11.5"
                fill="#0D221B"
                stroke="#F3C969"
                strokeWidth="2.2"
              />
              <text
                x={t.node.x}
                y={t.node.y + 4}
                textAnchor="middle"
                fill="#F3C969"
                fontSize="11.5"
                fontWeight="800"
              >
                {t.direction === 'up' ? '↑' : '↓'}
              </text>
            </g>
          ))}

          {/* Target Destination Marker */}
          {targetNode && targetNode.floor === activeFloor && (
            <g className="pointer-events-none">
              <circle
                cx={targetNode.x}
                cy={targetNode.y}
                r="14"
                fill="#C83232"
                fillOpacity="0.3"
              />
              <circle
                cx={targetNode.x}
                cy={targetNode.y}
                r="8.5"
                fill="#C83232"
                stroke="#FDE68A"
                strokeWidth="2.5"
              />
            </g>
          )}

          {/* User Position + Live Compass Viewing Cone + Clear "Du bist hier" Flag */}
          {currentNode.floor === activeFloor && (
            <g className="pointer-events-none">
              <path d={conePath} fill="url(#userConeGrad)" />
              <circle
                cx={currentNode.x}
                cy={currentNode.y}
                r="11"
                fill="#F3C969"
                fillOpacity="0.3"
              />
              <circle
                cx={currentNode.x}
                cy={currentNode.y}
                r="6.5"
                fill="#F3C969"
                stroke="#071510"
                strokeWidth="2.2"
              />
              {expanded && !selectedRoom && (
                <g transform={`translate(${Math.max(58, Math.min(MAP_WIDTH - 64, currentNode.x))}, ${currentNode.y - 26})`}>
                  <rect
                    x="-40"
                    y="-10"
                    width="80"
                    height="18"
                    rx="5"
                    fill="#F3C969"
                    stroke="#071510"
                    strokeWidth="1.4"
                  />
                  <text
                    x="0"
                    y="2.5"
                    textAnchor="middle"
                    fill="#071510"
                    fontSize="8.8"
                    fontWeight="800"
                    fontFamily="Plus Jakarta Sans, sans-serif"
                  >
                    Du bist hier
                  </text>
                </g>
              )}
            </g>
          )}

          {/* Active Selected Room Visual Overlay: luminous pulsing beacon + floating callout infobox */}
          {selectedRoom &&
            (() => {
              const rcx =
                selectedRoom.id === 'r-eg-159a'
                  ? selectedRoom.x + 48
                  : selectedRoom.x + selectedRoom.w / 2;
              const rcy =
                selectedRoom.id === 'r-eg-159a'
                  ? selectedRoom.y + 34
                  : selectedRoom.y + selectedRoom.h / 2;
              const stand = standByNodeId.get(selectedRoom.nodeId);
              const rawTitle = stand ? stand.name : selectedRoom.label;
              const titleText = rawTitle.length > 26 ? `${rawTitle.slice(0, 25)}…` : rawTitle;
              const subText = stand
                ? `Raum ${selectedRoom.roomNumber} · ${CATEGORY_META[stand.category].shortLabel}`
                : getFriendlyRoomSubtitle(selectedRoom);
              const boxW = Math.max(
                148,
                Math.min(224, Math.max(titleText.length, subText.length) * 6.2 + 28),
              );
              const boxH = 42;
              const placeBelow = selectedRoom.y < 115;
              const minX = activeFloor === 'DG' ? 320 : 28;
              const maxX = (activeFloor === 'DG' ? 620 : MAP_WIDTH - 24) - boxW;
              const boxX = Math.max(minX, Math.min(maxX, rcx - boxW / 2));
              const boxY = placeBelow
                ? selectedRoom.y + selectedRoom.h + 14
                : selectedRoom.y - boxH - 14;
              const pointerTipY = placeBelow
                ? selectedRoom.y + selectedRoom.h + 4
                : selectedRoom.y - 4;
              const pointerBaseY = placeBelow ? boxY : boxY + boxH;
              const clampedTipX = Math.max(boxX + 14, Math.min(boxX + boxW - 14, rcx));

              return (
                <g className="pointer-events-none" data-testid="selected-room-overlay">
                  {expanded ? (
                    selectedRoom.customPath ? (
                      <path
                        d={selectedRoom.customPath}
                        fill="none"
                        stroke="#FDE68A"
                        strokeWidth="4.5"
                        strokeOpacity="0.65"
                        className="selected-room-ring"
                      />
                    ) : (
                      <rect
                        x={selectedRoom.x - 3}
                        y={selectedRoom.y - 3}
                        width={selectedRoom.w + 6}
                        height={selectedRoom.h + 6}
                        rx="7"
                        fill="none"
                        stroke="#FDE68A"
                        strokeWidth="3.2"
                        className="selected-room-ring"
                      />
                    )
                  ) : (
                    <>
                      <circle
                        cx={rcx}
                        cy={rcy}
                        r={12}
                        fill="#F3C969"
                        fillOpacity="0.28"
                        stroke="#FDE68A"
                        strokeWidth="2"
                        className="selected-room-ring"
                      />
                      <g className="selected-room-beacon">
                        <circle
                          cx={rcx}
                          cy={rcy}
                          r={8}
                          fill="#F3C969"
                          stroke="#071510"
                          strokeWidth="2.2"
                        />
                        <circle cx={rcx} cy={rcy} r={2.8} fill="#071510" />
                      </g>
                    </>
                  )}

                  {expanded && (
                    <g>
                      <polygon
                        points={`${clampedTipX},${pointerTipY} ${clampedTipX - 6},${pointerBaseY} ${clampedTipX + 6},${pointerBaseY}`}
                        fill="#FDE68A"
                      />
                      <rect
                        x={boxX}
                        y={boxY}
                        width={boxW}
                        height={boxH}
                        rx="8"
                        fill="#071510"
                        fillOpacity="0.96"
                        stroke="#FDE68A"
                        strokeWidth="1.8"
                      />
                      <text
                        x={boxX + boxW / 2}
                        y={boxY + 16}
                        textAnchor="middle"
                        fill="#FDE68A"
                        fontSize="10.2"
                        fontWeight="700"
                        fontFamily="Plus Jakarta Sans, sans-serif"
                      >
                        {titleText}
                      </text>
                      <text
                        x={boxX + boxW / 2}
                        y={boxY + 31}
                        textAnchor="middle"
                        fill="#D4E3DC"
                        fontSize="9"
                        fontWeight="500"
                        fontFamily="Plus Jakarta Sans, sans-serif"
                      >
                        {subText.length > 32 ? `${subText.slice(0, 31)}…` : subText}
                      </text>
                    </g>
                  )}
                </g>
              );
            })()}
        </svg>

        {/* Cross-floor discovery hint when a visitor filters e.g. "Basteln" or "Essen" */}
        {expanded && activeFilter !== 'alle' && otherFloorMatches.length > 0 && (
          <div className="absolute left-2.5 top-2.5 z-10 flex flex-wrap items-center gap-2 rounded-xl border border-[#F3C969]/35 bg-[#091C15]/95 px-3 py-1.5 text-[11px] text-[#F5F2EA] shadow-lg">
            <span className="text-[#F5F2EA]/80">Auch auf anderer Etage:</span>
            {otherFloorMatches.map(({ floor, count }) => (
              <button
                key={floor}
                type="button"
                onClick={() => handleFloorSwitch(floor)}
                className="font-semibold text-[#F3C969] underline underline-offset-2 hover:text-[#FDE68A] cursor-pointer"
              >
                {FRIENDLY_FLOOR_LABELS[floor].full} ({count})
              </button>
            ))}
          </div>
        )}

        {/* Friendly Plain-German Visitor Legend (replaces technical codes) */}
        {expanded && !selectedNodeId && (
          <div className="pointer-events-none absolute bottom-2.5 left-2.5 right-2.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-lg border border-[#F3C969]/15 bg-[#071510]/92 px-3 py-1.5 text-[11px] text-[#F5F2EA]/85">
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#F3C969]" />
                <span>Du bist hier</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#C83232] ring-1 ring-[#FDE68A]" />
                <span>Ziel</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-sm bg-[#153C42] ring-1 ring-[#4BB2C0]" />
                <span>WC</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-sm bg-[#1B3A54] ring-1 ring-[#60A5FA]" />
                <span>Aufzug</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-sm bg-[#2F2615] ring-1 ring-[#C89B3C]" />
                <span>Treppe</span>
              </span>
            </span>
            <span className="text-[#F5F2EA]/65">
              {zoomLevel > 1 ? 'Ziehen zum Verschieben · ' : ''}Tippe auf einen Stand oder Raum
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
