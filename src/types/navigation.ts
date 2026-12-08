export type FloorId = 'EG' | 'OG' | 'DG';

export type NodeKind =
  | 'room'
  | 'corridor'
  | 'junction'
  | 'stairs'
  | 'elevator'
  | 'entrance';

export type StandCategory =
  | 'essen'
  | 'basteln'
  | 'buehne'
  | 'info';

export interface NavNode {
  id: string;
  floor: FloorId;
  x: number; // Coordinate in 0..840 map units (1 unit ≈ 0.14m -> ~120m width)
  y: number; // Coordinate in 0..820 map units (North = -Y / up, East = +X / right)
  label: string;
  roomNumber?: string;
  wing: string;
  kind: NodeKind;
  qrCode?: string; // e.g., "SGG-EG-159A"
  qrOrientationHint?: string; // Wall mounting compass tip for QR print sheet
  defaultFacingDeg?: number; // Compass bearing (0=N, 90=E, 180=S, 270=W) when standing at this checkpoint facing into corridor
}

export interface NavEdge {
  from: string;
  to: string;
  kind: 'walk' | 'stairs' | 'elevator';
  /** Optional override cost in meters; otherwise computed from Euclidean distance */
  distanceMeters?: number;
}

export interface RoomShape {
  id: string;
  nodeId: string;
  floor: FloorId;
  roomNumber: string;
  label: string;
  wing: string;
  x: number;
  y: number;
  w: number;
  h: number;
  category?: 'hall' | 'sports' | 'wc' | 'stairs' | 'elevator' | 'classroom' | 'atrium';
  /** Optional custom SVG path for curved DG apse rooms 300/301 */
  customPath?: string;
}

export interface CorridorShape {
  id: string;
  floor: FloorId;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  labelX?: number;
  labelY?: number;
  rotateLabel?: boolean;
}

export interface BazaarStand {
  id: string;
  name: string;
  roomNumber: string; // Matches NavNode.roomNumber or room id
  nodeId: string;
  floor: FloorId;
  category: StandCategory;
  description: string;
  organizer?: string;
  schedule?: string;
  highlight?: boolean;
  published?: boolean;
}

export interface RouteStep {
  index: number;
  fromNode: NavNode;
  toNode: NavNode;
  instruction: string;
  detail: string;
  distanceMeters: number;
  bearingDeg: number; // 0 = North, 90 = East, 180 = South, 270 = West
  turnAction: 'start' | 'straight' | 'left' | 'right' | 'uturn' | 'stairs-up' | 'stairs-down' | 'elevator-up' | 'elevator-down' | 'arrive';
  floorDelta: number; // +1 up, -1 down, 0 same floor
}

export interface RouteResult {
  nodes: NavNode[];
  steps: RouteStep[];
  totalDistanceMeters: number;
  estimatedMinutes: number;
  floorChanges: number;
  usesElevator: boolean;
}
