import {
  FLOOR_META,
  METERS_PER_UNIT,
  NAV_EDGES,
  NAV_NODES,
  NODE_MAP,
} from '../data/buildingGraph';
import type {
  BazaarStand,
  FloorId,
  NavEdge,
  NavNode,
  RouteResult,
  RouteStep,
  StandCategory,
} from '../types/navigation';

export interface RouteOptions {
  /** Wenn aktiv, werden Treppen stark vermieden und der Aufzug bevorzugt */
  barrierefrei?: boolean;
}

interface AdjacencyEntry {
  to: string;
  edge: NavEdge;
  distanceMeters: number;
}

const ADJACENCY: Map<string, AdjacencyEntry[]> = (() => {
  const map = new Map<string, AdjacencyEntry[]>();
  for (const node of NAV_NODES) {
    map.set(node.id, []);
  }
  for (const edge of NAV_EDGES) {
    const a = NODE_MAP.get(edge.from);
    const b = NODE_MAP.get(edge.to);
    if (!a || !b) continue;
    const dist =
      edge.distanceMeters ??
      Math.max(1.5, Math.hypot(b.x - a.x, b.y - a.y) * METERS_PER_UNIT);
    map.get(edge.from)!.push({ to: edge.to, edge, distanceMeters: dist });
    map.get(edge.to)!.push({ to: edge.from, edge, distanceMeters: dist });
  }
  return map;
})();

/**
 * Berechnet den Kompasskurs in Grad (0° = Nord, 90° = Ost, 180° = Süd, 270° = West)
 * im SVG-Koordinatensystem (Norden = -Y, Osten = +X).
 */
export function computeBearingDeg(from: { x: number; y: number }, to: { x: number; y: number }): number {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (Math.hypot(dx, dy) < 0.001) return 0;
  // atan2(dx, -dy) -> 0° für (0, -1) Nord, 90° für (+1, 0) Ost, 180° für (0, +1) Süd
  const rad = Math.atan2(dx, -dy);
  return ((rad * 180) / Math.PI + 360) % 360;
}

/**
 * Liefert die kleinste signierte Winkeldifferenz in (-180, 180] Grad.
 * Positiv = rechts drehen, Negativ = links drehen.
 */
export function normalizeAngleDeltaDeg(deltaDeg: number): number {
  let d = ((deltaDeg + 180) % 360 + 360) % 360 - 180;
  if (d === -180) d = 180;
  return d;
}

/**
 * Berechnet die relative Pfeil-Ausrichtung (Yaw) gegenüber der Blickrichtung des Nutzers
 * sowie die vertikale Neigung (Pitch) für Stockwerkswechsel.
 */
export function computeArrowOrientation(params: {
  userHeadingDeg: number;
  targetBearingDeg: number;
  floorDelta: number;
}): { relativeYawDeg: number; pitchDeg: number } {
  const relativeYawDeg = normalizeAngleDeltaDeg(
    params.targetBearingDeg - params.userHeadingDeg,
  );
  let pitchDeg = 0;
  if (params.floorDelta > 0) pitchDeg = 32;
  else if (params.floorDelta < 0) pitchDeg = -32;
  return { relativeYawDeg, pitchDeg };
}

function edgeWeight(entry: AdjacencyEntry, barrierefrei: boolean): number {
  if (entry.edge.kind === 'stairs') {
    return barrierefrei ? 10000 + entry.distanceMeters : entry.distanceMeters;
  }
  if (entry.edge.kind === 'elevator') {
    return barrierefrei ? entry.distanceMeters * 0.7 : entry.distanceMeters + 45;
  }
  return entry.distanceMeters;
}

function heuristicMeters(a: NavNode, b: NavNode): number {
  const flatDist = Math.hypot(b.x - a.x, b.y - a.y) * METERS_PER_UNIT;
  const floorDiff = Math.abs(
    FLOOR_META[b.floor].levelIndex - FLOOR_META[a.floor].levelIndex,
  );
  return flatDist + floorDiff * 8;
}

/**
 * A*-Routenberechnung über EG, OG und DG.
 */
export function findRoute(
  startId: string,
  goalId: string,
  options: RouteOptions = {},
): RouteResult | null {
  const start = NODE_MAP.get(startId);
  const goal = NODE_MAP.get(goalId);
  if (!start || !goal) return null;

  if (startId === goalId) {
    return {
      nodes: [start],
      steps: [
        {
          index: 0,
          fromNode: start,
          toNode: goal,
          instruction: `Sie befinden sich bereits bei ${goal.label}`,
          detail: `${FLOOR_META[goal.floor].fullName} · ${goal.wing}`,
          distanceMeters: 0,
          bearingDeg: start.defaultFacingDeg ?? 0,
          turnAction: 'arrive',
          floorDelta: 0,
        },
      ],
      totalDistanceMeters: 0,
      estimatedMinutes: 0,
      floorChanges: 0,
      usesElevator: false,
    };
  }

  const barrierefrei = Boolean(options.barrierefrei);
  const openSet = new Set<string>([startId]);
  const cameFrom = new Map<string, { prevId: string; edge: NavEdge; dist: number }>();
  const gScore = new Map<string, number>([[startId, 0]]);
  const fScore = new Map<string, number>([[startId, heuristicMeters(start, goal)]]);

  while (openSet.size > 0) {
    let currentId = '';
    let bestF = Infinity;
    for (const id of openSet) {
      const f = fScore.get(id) ?? Infinity;
      if (f < bestF) {
        bestF = f;
        currentId = id;
      }
    }

    if (currentId === goalId) {
      return buildRouteResult(startId, goalId, cameFrom);
    }

    openSet.delete(currentId);
    const neighbors = ADJACENCY.get(currentId) ?? [];
    const currentG = gScore.get(currentId) ?? Infinity;

    for (const entry of neighbors) {
      const tentativeG = currentG + edgeWeight(entry, barrierefrei);
      if (tentativeG < (gScore.get(entry.to) ?? Infinity)) {
        cameFrom.set(entry.to, {
          prevId: currentId,
          edge: entry.edge,
          dist: entry.distanceMeters,
        });
        gScore.set(entry.to, tentativeG);
        const neighborNode = NODE_MAP.get(entry.to)!;
        fScore.set(entry.to, tentativeG + heuristicMeters(neighborNode, goal));
        openSet.add(entry.to);
      }
    }
  }

  return null;
}

function buildRouteResult(
  startId: string,
  goalId: string,
  cameFrom: Map<string, { prevId: string; edge: NavEdge; dist: number }>,
): RouteResult {
  const nodeIds: string[] = [goalId];
  const segmentEdges: { edge: NavEdge; dist: number }[] = [];

  let cursor = goalId;
  while (cursor !== startId) {
    const step = cameFrom.get(cursor)!;
    segmentEdges.push({ edge: step.edge, dist: step.dist });
    cursor = step.prevId;
    nodeIds.push(cursor);
  }

  nodeIds.reverse();
  segmentEdges.reverse();

  const nodes = nodeIds.map((id) => NODE_MAP.get(id)!);
  const steps: RouteStep[] = [];
  let totalDistanceMeters = 0;
  let floorChanges = 0;
  let usesElevator = false;

  for (let i = 0; i < nodes.length - 1; i++) {
    const fromNode = nodes[i];
    const toNode = nodes[i + 1];
    const { edge, dist } = segmentEdges[i];
    totalDistanceMeters += dist;

    const floorDelta =
      FLOOR_META[toNode.floor].levelIndex - FLOOR_META[fromNode.floor].levelIndex;

    const bearingDeg =
      floorDelta !== 0
        ? i > 0
          ? steps[i - 1].bearingDeg
          : fromNode.defaultFacingDeg ?? 0
        : computeBearingDeg(fromNode, toNode);

    const prevBearing =
      i > 0
        ? steps[i - 1].bearingDeg
        : fromNode.defaultFacingDeg ?? bearingDeg;

    const isFinalStep = i === nodes.length - 2;
    let turnAction: RouteStep['turnAction'] = 'straight';
    let instruction = '';
    let detail = `${FLOOR_META[toNode.floor].fullName} · ${toNode.wing}`;

    if (floorDelta !== 0) {
      floorChanges += 1;
      const targetFloorName = FLOOR_META[toNode.floor].shortName;
      if (edge.kind === 'elevator') {
        usesElevator = true;
        turnAction = floorDelta > 0 ? 'elevator-up' : 'elevator-down';
        instruction = `Aufzug ins ${targetFloorName} nehmen`;
        detail = floorDelta > 0
          ? `Barrierefrei ${Math.abs(floorDelta)} Stockwerk hoch fahren`
          : `Barrierefrei ${Math.abs(floorDelta)} Stockwerk runter fahren`;
      } else {
        turnAction = floorDelta > 0 ? 'stairs-up' : 'stairs-down';
        const stairName = fromNode.roomNumber
          ? `Treppe ${fromNode.roomNumber}`
          : fromNode.label;
        instruction = `${stairName} ins ${targetFloorName} nehmen`;
        detail = floorDelta > 0
          ? `${Math.abs(floorDelta)} Stockwerk nach oben gehen`
          : `${Math.abs(floorDelta)} Stockwerk nach unten gehen`;
      }
    } else if (isFinalStep) {
      const delta = normalizeAngleDeltaDeg(bearingDeg - prevBearing);
      turnAction = 'arrive';
      const sideText =
        delta > 28
          ? 'liegt rechts'
          : delta < -28
            ? 'liegt links'
            : 'liegt direkt voraus';
      const targetName = toNode.roomNumber
        ? `Raum ${toNode.roomNumber}`
        : toNode.label;
      instruction = `Ziel ${targetName} ${sideText}`;
      detail = `${toNode.label} · ${Math.round(dist)} m`;
    } else {
      const delta = normalizeAngleDeltaDeg(bearingDeg - prevBearing);
      if (i === 0) {
        turnAction = 'start';
        instruction = `Starten Richtung ${toNode.label}`;
      } else if (delta > 35 && delta < 145) {
        turnAction = 'right';
        instruction = `Rechts abbiegen in ${toNode.label}`;
      } else if (delta < -35 && delta > -145) {
        turnAction = 'left';
        instruction = `Links abbiegen in ${toNode.label}`;
      } else if (Math.abs(delta) >= 145) {
        turnAction = 'uturn';
        instruction = `Umkehren Richtung ${toNode.label}`;
      } else {
        turnAction = 'straight';
        instruction = `Geradeaus weiter durch ${toNode.label}`;
      }
      detail = `${Math.round(dist)} m · ${FLOOR_META[toNode.floor].shortName} (${toNode.wing})`;
    }

    steps.push({
      index: i,
      fromNode,
      toNode,
      instruction,
      detail,
      distanceMeters: Math.round(dist * 10) / 10,
      bearingDeg,
      turnAction,
      floorDelta,
    });
  }

  const roundedDistance = Math.round(totalDistanceMeters);
  const estimatedMinutes = Math.max(1, Math.ceil(roundedDistance / 65 + floorChanges * 0.5));

  return {
    nodes,
    steps,
    totalDistanceMeters: roundedDistance,
    estimatedMinutes,
    floorChanges,
    usesElevator,
  };
}

/**
 * Validiert und parst importierte JSON-Daten im Basar-Admin Stände-Editor.
 */
const VALID_CATEGORIES = new Set<StandCategory>(['essen', 'basteln', 'buehne', 'info']);
const VALID_FLOORS = new Set<FloorId>(['EG', 'OG', 'DG']);

export function parseImportedStandsJson(rawJson: string): {
  stands?: BazaarStand[];
  error?: string;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { error: 'Ungültiges JSON-Format. Bitte prüfen Sie die Datei.' };
  }

  if (!Array.isArray(parsed) || parsed.length === 0) {
    return { error: 'Die JSON-Datei muss eine nicht-leere Liste von Ständen enthalten.' };
  }

  const validated: BazaarStand[] = [];
  for (let i = 0; i < parsed.length; i++) {
    const item = parsed[i] as Partial<BazaarStand>;
    if (!item || typeof item !== 'object') {
      return { error: `Eintrag #${i + 1} ist kein gültiges Objekt.` };
    }
    if (!item.name || typeof item.name !== 'string' || !item.name.trim()) {
      return { error: `Eintrag #${i + 1} hat keinen gültigen Standnamen.` };
    }
    if (!item.nodeId || typeof item.nodeId !== 'string' || !NODE_MAP.has(item.nodeId)) {
      return { error: `Eintrag "${item.name}" verweist auf einen unbekannten Raumknoten (${item.nodeId ?? 'leer'}).` };
    }
    const node = NODE_MAP.get(item.nodeId)!;
    const category: StandCategory =
      item.category && VALID_CATEGORIES.has(item.category) ? item.category : 'info';
    const floor: FloorId =
      item.floor && VALID_FLOORS.has(item.floor) ? item.floor : node.floor;

    validated.push({
      id: typeof item.id === 'string' && item.id.trim() ? item.id.trim() : `stand-import-${i + 1}`,
      name: item.name.trim(),
      roomNumber:
        typeof item.roomNumber === 'string' && item.roomNumber.trim()
          ? item.roomNumber.trim()
          : node.roomNumber ?? node.id,
      nodeId: node.id,
      floor,
      category,
      description: typeof item.description === 'string' ? item.description.trim() : '',
      organizer: typeof item.organizer === 'string' ? item.organizer.trim() : undefined,
      schedule: typeof item.schedule === 'string' ? item.schedule.trim() : undefined,
      highlight: Boolean(item.highlight),
    });
  }

  return { stands: validated };
}
