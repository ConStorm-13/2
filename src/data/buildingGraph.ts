import type {
  CorridorShape,
  FloorId,
  NavEdge,
  NavNode,
  RoomShape,
} from '../types/navigation';

/**
 * Digitalisierter Gebäudegraph des Hauptgebäudes am
 * St.-Gotthard-Gymnasium Niederalteich — maßstabsgetreu nach den
 * Original-CAD-Grundrissen (APL156 Erdgeschoss, APL157 Obergeschoss &
 * 180°-ausgerichtetes Dachgeschoss).
 *
 * Koordinatensystem (einheitlicher Maßstab über alle Stockwerke):
 * - Breite: 0..800 Einheiten (West = -X, Ost = +X)
 * - Höhe:   0..800 Einheiten (Nord = -Y, Süd = +Y)
 * - Maßstab: 1 Einheit ≈ 0.14 Meter
 */
export const MAP_WIDTH = 800;
export const MAP_HEIGHT = 800;
export const METERS_PER_UNIT = 0.14;

export const FLOOR_META: Record<
  FloorId,
  { id: FloorId; shortName: string; fullName: string; levelIndex: number }
> = {
  EG: { id: 'EG', shortName: 'EG', fullName: 'Erdgeschoss', levelIndex: 0 },
  OG: { id: 'OG', shortName: '1. OG', fullName: 'Obergeschoss', levelIndex: 1 },
  DG: { id: 'DG', shortName: 'DG', fullName: 'Dachgeschoss', levelIndex: 2 },
};

// ============================================================================
// 1. FLURE & GÄNGE (exakt nach APL156 / APL157 / DG ausgerichtet)
// ============================================================================
export const CORRIDOR_SHAPES: CorridorShape[] = [
  // -------------------- EG (APL156) --------------------
  // Nordflügel-Flur 158a (zwischen 123/124 und 122/121/119)
  { id: 'c-eg-158a', floor: 'EG', label: 'Flur 158a', x: 504, y: 70, w: 28, h: 150, rotateLabel: true },
  // Vertikaler Westflur (östlich von 182/181, direkt unter OG Flur 258e)
  { id: 'c-eg-west-flur', floor: 'EG', label: '', x: 136, y: 168, w: 18, h: 112 },
  // Horizontaler West-Verbindungsgang (südlich 137, nördlich 101/102 direkt in Halle 159a)
  { id: 'c-eg-west-link', floor: 'EG', label: 'Westgang', x: 136, y: 260, w: 214, h: 20 },
  // Passage 104 zwischen Raum 101 und Raum 102 (Zugang Westgang <-> Atrium 183)
  { id: 'c-eg-104', floor: 'EG', label: '104', x: 230, y: 280, w: 18, h: 64, rotateLabel: true },
  // Zentrale Halle 159a (offener Bereich um Kern 157a–d, direkt unter 136/135 & 124)
  { id: 'c-eg-159a', floor: 'EG', label: '', x: 350, y: 186, w: 182, h: 126 },
  // Mitteltrakt-Flur 158b (zwischen 106–107a und 116/112 bis Durchgang Aufzug / 158c)
  { id: 'c-eg-158b', floor: 'EG', label: 'Flur 158b', x: 414, y: 312, w: 24, h: 152, rotateLabel: true },
  // Westlicher Atrium-Flur 174 (südlich Atrium 183, nördlich 177/176/175)
  { id: 'c-eg-174', floor: 'EG', label: 'Flur 174', x: 156, y: 422, w: 148, h: 20, labelX: 198 },
  // Oberer Verbindungsflur 158c (südlich Lichthof 181 & 107/107a, verbindet 174 direkt mit 158b; exakt unter OG 258c)
  { id: 'c-eg-158c-upper', floor: 'EG', label: '158c', x: 304, y: 422, w: 110, h: 20 },
  // Unterer Verbindungsflur 158c (direkt vor Sporthalle 129, südlich Treppe 173 & Aufzug)
  { id: 'c-eg-158c', floor: 'EG', label: 'Flur 158c', x: 350, y: 464, w: 154, h: 20, labelX: 388 },
  // Verbindungsflur 158d (nördlich Turnhalle 128)
  { id: 'c-eg-158d', floor: 'EG', label: '158d', x: 504, y: 464, w: 86, h: 20 },
  // Verbindungsflur 158e (zwischen WC-Vorraum und Treppe 160b zum Ostflügel)
  { id: 'c-eg-158e', floor: 'EG', label: '158e', x: 590, y: 464, w: 78, h: 20, labelX: 646 },
  // WC-Vorraum zwischen 185/184 und 187/188 (Zugang von Flur 158e zu 184–188)
  { id: 'c-eg-wc-gang', floor: 'EG', label: '', x: 614, y: 416, w: 14, h: 48 },
  // Ostflügel-Hauptflur 158f (von 198 bis 160a / Vorraum 193a; endet vor Saal 193)
  { id: 'c-eg-158f', floor: 'EG', label: 'Flur 158f', x: 668, y: 316, w: 22, h: 368, rotateLabel: true },

  // -------------------- OG (APL157 — exakt über EG ausgerichtet) --------------------
  // Nordflügel-Flur 258a
  { id: 'c-og-258a', floor: 'OG', label: 'Flur 258a', x: 504, y: 36, w: 28, h: 184, rotateLabel: true },
  // Zentrale Galerie 259 (direkt über Halle 159a, östlich von 202/203)
  { id: 'c-og-259', floor: 'OG', label: 'Galerie 259', x: 414, y: 186, w: 118, h: 126 },
  // Mitteltrakt-Flur 258b (zwischen 204/206 und 208/207)
  { id: 'c-og-258b', floor: 'OG', label: 'Flur 258b', x: 414, y: 312, w: 24, h: 152, rotateLabel: true },
  // Westflügel-Flure 258e (Nord), 258d (Süd) und 258c (über EG Flur 174 + oberem 158c)
  { id: 'c-og-258e', floor: 'OG', label: 'Flur 258e', x: 134, y: 52, w: 22, h: 200, rotateLabel: true },
  { id: 'c-og-258d', floor: 'OG', label: 'Flur 258d', x: 134, y: 252, w: 22, h: 190, rotateLabel: true },
  { id: 'c-og-258c', floor: 'OG', label: 'Flur 258c', x: 156, y: 422, w: 258, h: 20 },
  // Verbindungsflur 258f (zwischen Mitte/Aufzug/215a–c und Ostflügel)
  { id: 'c-og-258f', floor: 'OG', label: 'Flur 258f', x: 414, y: 464, w: 254, h: 20 },
  // Ostflügel-Flure 258h (Nord), 258i (Mitte), 258j (Süd — durchgehend bis 235)
  { id: 'c-og-258h', floor: 'OG', label: '258h', x: 668, y: 316, w: 22, h: 148, rotateLabel: true },
  { id: 'c-og-258i', floor: 'OG', label: 'Flur 258i', x: 668, y: 464, w: 22, h: 220, rotateLabel: true },
  { id: 'c-og-258j', floor: 'OG', label: '258j', x: 668, y: 684, w: 22, h: 92, rotateLabel: true },

  // -------------------- DG (180° gedreht direkt über Halle 159a / Galerie 259) --------------------
  { id: 'c-dg-vorraum', floor: 'DG', label: 'Vorraum', x: 444, y: 200, w: 64, h: 24 },
];

// ============================================================================
// 2. RÄUME (vereinfachte, maßstabsgetreue Polygone für EG, OG, DG)
// ============================================================================
export const ROOM_SHAPES: RoomShape[] = [
  // -------------------- EG: NORDFLÜGEL (Flur 158a, APL156) --------------------
  { id: 'r-eg-123', nodeId: 'EG-123', floor: 'EG', roomNumber: '123', label: 'Raum 123', wing: 'Nordflügel', x: 440, y: 36, w: 62, h: 42 },
  { id: 'r-eg-123a', nodeId: 'EG-123a', floor: 'EG', roomNumber: '123a', label: 'Raum 123a', wing: 'Nordflügel', x: 504, y: 36, w: 28, h: 32 },
  { id: 'r-eg-124', nodeId: 'EG-124', floor: 'EG', roomNumber: '124', label: 'Raum 124', wing: 'Nordflügel', x: 440, y: 80, w: 62, h: 104 },
  { id: 'r-eg-122', nodeId: 'EG-122', floor: 'EG', roomNumber: '122', label: 'Raum 122', wing: 'Nordflügel', x: 534, y: 36, w: 62, h: 72 },
  { id: 'r-eg-121', nodeId: 'EG-121', floor: 'EG', roomNumber: '121', label: 'Raum 121', wing: 'Nordflügel', x: 534, y: 110, w: 62, h: 72 },
  { id: 'r-eg-119', nodeId: 'EG-119', floor: 'EG', roomNumber: '119', label: 'Raum 119', wing: 'Nordflügel', x: 534, y: 184, w: 62, h: 32 },
  { id: 'r-eg-117', nodeId: 'EG-117', floor: 'EG', roomNumber: '117', label: 'Raum 117', wing: 'Nordflügel', x: 534, y: 218, w: 62, h: 58 },
  { id: 'r-eg-118', nodeId: 'EG-118', floor: 'EG', roomNumber: '118', label: 'Raum 118', wing: 'Nordflügel', x: 534, y: 278, w: 62, h: 34 },

  // -------------------- EG: ZENTRALE HALLE 159a & TREPPENKERN 157a–d --------------------
  { id: 'r-eg-136', nodeId: 'EG-136', floor: 'EG', roomNumber: '136', label: 'Raum 136', wing: 'Zentrale Halle', x: 350, y: 186, w: 30, h: 32 },
  { id: 'r-eg-135', nodeId: 'EG-135', floor: 'EG', roomNumber: '135', label: 'Raum 135', wing: 'Zentrale Halle', x: 382, y: 186, w: 30, h: 32 },
  // Offene Zentralhalle 159a (gerendert VOR Treppenkern 157a–d, damit beide anklickbar bleiben)
  {
    id: 'r-eg-159a',
    nodeId: 'EG-159a',
    floor: 'EG',
    roomNumber: '159a',
    label: 'Halle 159a',
    wing: 'Zentrale Halle',
    x: 350,
    y: 220,
    w: 182,
    h: 90,
    category: 'hall',
    customPath: 'M 350 220 L 532 220 L 532 310 L 414 310 L 414 284 L 350 284 Z',
  },
  // Zentraler Treppenkern 157a–d / 159b mitten in Halle 159a
  {
    id: 'r-eg-157a',
    nodeId: 'EG-157',
    floor: 'EG',
    roomNumber: '157a–d',
    label: 'Treppe 157',
    wing: 'Treppenkern',
    x: 444,
    y: 238,
    w: 64,
    h: 40,
    category: 'stairs',
  },

  // -------------------- EG: MITTELTRAKT (Flur 158b, APL156) --------------------
  { id: 'r-eg-106', nodeId: 'EG-106', floor: 'EG', roomNumber: '106', label: 'Raum 106', wing: 'Mitteltrakt', x: 350, y: 286, w: 62, h: 30 },
  { id: 'r-eg-108', nodeId: 'EG-108', floor: 'EG', roomNumber: '108', label: 'Raum 108', wing: 'Mitteltrakt', x: 350, y: 318, w: 62, h: 32 },
  { id: 'r-eg-105', nodeId: 'EG-105', floor: 'EG', roomNumber: '105', label: 'Raum 105', wing: 'Mitteltrakt', x: 350, y: 352, w: 62, h: 32 },
  { id: 'r-eg-107', nodeId: 'EG-107', floor: 'EG', roomNumber: '107', label: 'Raum 107', wing: 'Mitteltrakt', x: 350, y: 386, w: 30, h: 34 },
  { id: 'r-eg-107a', nodeId: 'EG-107a', floor: 'EG', roomNumber: '107a', label: '107a', wing: 'Mitteltrakt', x: 382, y: 386, w: 30, h: 34 },
  { id: 'r-eg-116', nodeId: 'EG-116', floor: 'EG', roomNumber: '116', label: 'Raum 116', wing: 'Mitteltrakt', x: 440, y: 314, w: 62, h: 42 },
  { id: 'r-eg-112', nodeId: 'EG-112', floor: 'EG', roomNumber: '112', label: 'Raum 112', wing: 'Mitteltrakt', x: 440, y: 358, w: 62, h: 82 },
  // Aufzug EG exakt am Südende von Flur 158b / Nordseite Flur 158c (direkt unter 112 laut APL156)
  { id: 'r-eg-aufzug', nodeId: 'EG-AUFZUG', floor: 'EG', roomNumber: 'Aufzug', label: 'Aufzug', wing: 'Mitteltrakt', x: 440, y: 444, w: 26, h: 18, category: 'elevator' },

  // -------------------- EG: WESTBEREICH & ATRIUM (Flur 174, APL156) --------------------
  // Exakt nach APL156: 179/180 links hoch, 178 oben-rechts, 182 (Vorraum/Foyer) unter 178, 181 unter 182; Westtreppe östlich 178
  { id: 'r-eg-179', nodeId: 'EG-179', floor: 'EG', roomNumber: '179', label: 'Raum 179', wing: 'Westbereich', x: 34, y: 92, w: 42, h: 92 },
  { id: 'r-eg-178', nodeId: 'EG-178', floor: 'EG', roomNumber: '178', label: 'Raum 178', wing: 'Westbereich', x: 78, y: 104, w: 56, h: 62 },
  { id: 'r-eg-west-stairs', nodeId: 'EG-WEST-STAIRS', floor: 'EG', roomNumber: 'Treppe', label: 'Westtreppe (EG)', wing: 'Westbereich', x: 136, y: 104, w: 18, h: 62, category: 'stairs' },
  { id: 'r-eg-182', nodeId: 'EG-182', floor: 'EG', roomNumber: '182', label: 'Westfoyer 182', wing: 'Westbereich', x: 78, y: 168, w: 56, h: 46 },
  { id: 'r-eg-180', nodeId: 'EG-180', floor: 'EG', roomNumber: '180', label: 'Raum 180', wing: 'Westbereich', x: 34, y: 186, w: 42, h: 92 },
  { id: 'r-eg-181', nodeId: 'EG-181', floor: 'EG', roomNumber: '181', label: 'Raum 181', wing: 'Westbereich', x: 78, y: 216, w: 56, h: 62 },
  // Innenhof / Halle 137 nördlich des Westgangs über 101/102
  { id: 'r-eg-137', nodeId: 'EG-137', floor: 'EG', roomNumber: '137', label: 'Innenhof / Halle 137', wing: 'Atrium', x: 198, y: 186, w: 116, h: 72, category: 'atrium' },
  // 101 & 102 nördlich Atrium 183 mit Passage 104 dazwischen (exakt nach APL156)
  { id: 'r-eg-101', nodeId: 'EG-101', floor: 'EG', roomNumber: '101', label: 'Raum 101', wing: 'Atrium', x: 156, y: 282, w: 72, h: 60 },
  { id: 'r-eg-102', nodeId: 'EG-102', floor: 'EG', roomNumber: '102', label: 'Raum 102', wing: 'Atrium', x: 250, y: 282, w: 48, h: 60 },
  // Großes Atrium 183 direkt unterhalb 101/104/102, nördlich Flur 174
  { id: 'r-eg-183', nodeId: 'EG-183', floor: 'EG', roomNumber: '183', label: 'Atrium 183', wing: 'Atrium', x: 156, y: 344, w: 116, h: 76, category: 'atrium' },
  // Offene Atrium-Freitreppe am Ostrand von Atrium 183 (führt direkt ins 1. OG Flur 258c)
  { id: 'r-eg-183-stairs', nodeId: 'EG-183-STAIRS', floor: 'EG', roomNumber: 'Treppe', label: 'Atrium-Treppe', wing: 'Atrium', x: 274, y: 344, w: 24, h: 76, category: 'stairs' },
  // Südtrakt unterhalb Flur 174: 177, 176, 175
  { id: 'r-eg-177', nodeId: 'EG-177', floor: 'EG', roomNumber: '177', label: 'Raum 177', wing: 'Atrium', x: 156, y: 444, w: 64, h: 60 },
  { id: 'r-eg-176', nodeId: 'EG-176', floor: 'EG', roomNumber: '176', label: 'Raum 176', wing: 'Atrium', x: 222, y: 444, w: 44, h: 60 },
  { id: 'r-eg-175', nodeId: 'EG-175', floor: 'EG', roomNumber: '175', label: 'Raum 175', wing: 'Atrium', x: 268, y: 444, w: 56, h: 60 },

  // -------------------- EG: SPORTHALLE & VERBINDUNG (APL156) --------------------
  { id: 'r-eg-173a', nodeId: 'EG-173a', floor: 'EG', roomNumber: '173a', label: 'Raum 173a', wing: 'Sporthalle', x: 326, y: 444, w: 22, h: 60 },
  // Treppenhaus 173 / 130b exakt zwischen oberem 158c und unterem 158c (direkt unter OG 215a–c)
  { id: 'r-eg-173', nodeId: 'EG-173', floor: 'EG', roomNumber: '173', label: 'Treppe 173', wing: 'Sporthalle', x: 350, y: 444, w: 62, h: 18, category: 'stairs' },
  { id: 'r-eg-134', nodeId: 'EG-134', floor: 'EG', roomNumber: '134', label: 'Raum 134', wing: 'Sporthalle', x: 304, y: 510, w: 44, h: 56 },
  { id: 'r-eg-133', nodeId: 'EG-133', floor: 'EG', roomNumber: '133', label: 'Raum 133', wing: 'Sporthalle', x: 304, y: 568, w: 44, h: 84 },
  { id: 'r-eg-129', nodeId: 'EG-129', floor: 'EG', roomNumber: '129', label: 'Turnhalle 129', wing: 'Sporthalle', x: 350, y: 486, w: 120, h: 198, category: 'sports' },
  { id: 'r-eg-128', nodeId: 'EG-128', floor: 'EG', roomNumber: '128', label: 'Turnhalle 128', wing: 'Sporthalle', x: 472, y: 486, w: 120, h: 198, category: 'sports' },
  { id: 'r-eg-132', nodeId: 'EG-132', floor: 'EG', roomNumber: '132', label: 'Geräte 132', wing: 'Sporthalle', x: 398, y: 686, w: 52, h: 46 },
  { id: 'r-eg-131', nodeId: 'EG-131', floor: 'EG', roomNumber: '131', label: 'Geräte 131', wing: 'Sporthalle', x: 452, y: 686, w: 82, h: 46 },

  // -------------------- EG: OSTFLÜGEL (Flur 158f, Treppen 160b Nord / 160a Süd, APL156) --------------------
  // WC- & Nebenraumblock nördlich von Flur 158e mit zentralem WC-Vorraum
  { id: 'r-eg-186', nodeId: 'EG-186', floor: 'EG', roomNumber: '186', label: 'WC / Raum 186', wing: 'Ostflügel', x: 576, y: 374, w: 90, h: 40, category: 'wc' },
  { id: 'r-eg-185', nodeId: 'EG-185', floor: 'EG', roomNumber: '185', label: 'WC / Raum 185', wing: 'Ostflügel', x: 576, y: 416, w: 36, h: 22, category: 'wc' },
  { id: 'r-eg-184', nodeId: 'EG-184', floor: 'EG', roomNumber: '184', label: 'WC / Raum 184', wing: 'Ostflügel', x: 576, y: 440, w: 36, h: 22, category: 'wc' },
  { id: 'r-eg-187', nodeId: 'EG-187', floor: 'EG', roomNumber: '187', label: 'WC / Raum 187', wing: 'Ostflügel', x: 630, y: 416, w: 36, h: 22, category: 'wc' },
  { id: 'r-eg-188', nodeId: 'EG-188', floor: 'EG', roomNumber: '188', label: 'WC / Raum 188', wing: 'Ostflügel', x: 630, y: 440, w: 36, h: 22, category: 'wc' },
  // Westseite Flur 158f (Süd): 160b (Nord) -> 189 -> 189a -> 190 -> 191 -> 192a -> 192 -> 160a (Süd)
  { id: 'r-eg-160b', nodeId: 'EG-160b', floor: 'EG', roomNumber: '160b', label: 'Treppe 160b', wing: 'Ostflügel', x: 614, y: 486, w: 52, h: 26, category: 'stairs' },
  { id: 'r-eg-189', nodeId: 'EG-189', floor: 'EG', roomNumber: '189', label: 'Raum 189', wing: 'Ostflügel', x: 614, y: 514, w: 52, h: 32 },
  { id: 'r-eg-189a', nodeId: 'EG-189a', floor: 'EG', roomNumber: '189a', label: 'WC 189a', wing: 'Ostflügel', x: 614, y: 548, w: 52, h: 20, category: 'wc' },
  { id: 'r-eg-190', nodeId: 'EG-190', floor: 'EG', roomNumber: '190', label: 'Raum 190', wing: 'Ostflügel', x: 614, y: 570, w: 52, h: 18 },
  { id: 'r-eg-191', nodeId: 'EG-191', floor: 'EG', roomNumber: '191', label: 'Raum 191', wing: 'Ostflügel', x: 614, y: 590, w: 52, h: 18 },
  { id: 'r-eg-192a', nodeId: 'EG-192a', floor: 'EG', roomNumber: '192a', label: 'WC 192a', wing: 'Ostflügel', x: 614, y: 610, w: 52, h: 20, category: 'wc' },
  { id: 'r-eg-192', nodeId: 'EG-192', floor: 'EG', roomNumber: '192', label: 'Raum 192', wing: 'Ostflügel', x: 614, y: 632, w: 52, h: 24 },
  { id: 'r-eg-160a', nodeId: 'EG-160a', floor: 'EG', roomNumber: '160a', label: 'Treppe 160a', wing: 'Ostflügel', x: 614, y: 658, w: 52, h: 26, category: 'stairs' },
  // Ostseite Flur 158f (Nord nach Süd)
  { id: 'r-eg-198', nodeId: 'EG-198', floor: 'EG', roomNumber: '198', label: 'Raum 198', wing: 'Ostflügel', x: 692, y: 316, w: 64, h: 48 },
  { id: 'r-eg-197a', nodeId: 'EG-197a', floor: 'EG', roomNumber: '197a', label: '197a', wing: 'Ostflügel', x: 692, y: 366, w: 64, h: 24 },
  { id: 'r-eg-197', nodeId: 'EG-197', floor: 'EG', roomNumber: '197', label: 'Raum 197', wing: 'Ostflügel', x: 692, y: 392, w: 64, h: 50 },
  { id: 'r-eg-196a', nodeId: 'EG-196a', floor: 'EG', roomNumber: '196a', label: '196a', wing: 'Ostflügel', x: 692, y: 444, w: 64, h: 40 },
  { id: 'r-eg-196', nodeId: 'EG-196', floor: 'EG', roomNumber: '196', label: 'Raum 196', wing: 'Ostflügel', x: 692, y: 486, w: 64, h: 44 },
  { id: 'r-eg-195', nodeId: 'EG-195', floor: 'EG', roomNumber: '195', label: 'Raum 195', wing: 'Ostflügel', x: 692, y: 532, w: 64, h: 46 },
  { id: 'r-eg-194a', nodeId: 'EG-194a', floor: 'EG', roomNumber: '194a', label: '194a', wing: 'Ostflügel', x: 692, y: 580, w: 64, h: 26 },
  { id: 'r-eg-194', nodeId: 'EG-194', floor: 'EG', roomNumber: '194', label: 'Raum 194', wing: 'Ostflügel', x: 692, y: 608, w: 64, h: 50 },
  { id: 'r-eg-193a', nodeId: 'EG-193a', floor: 'EG', roomNumber: '193a', label: 'Vorraum 193a', wing: 'Ostflügel', x: 692, y: 660, w: 64, h: 24 },
  // Großer voller Saal 193 am Südende des Ostflügels (spannt über Breite von Flur 158f + 194)
  { id: 'r-eg-193', nodeId: 'EG-193', floor: 'EG', roomNumber: '193', label: 'Saal 193', wing: 'Ostflügel', x: 668, y: 686, w: 88, h: 90, category: 'hall' },

  // -------------------- OG: NORDFLÜGEL (Flur 258a, APL157) --------------------
  { id: 'r-og-213', nodeId: 'OG-213', floor: 'OG', roomNumber: '213', label: 'Raum 213', wing: 'Nordflügel', x: 440, y: 36, w: 62, h: 72 },
  { id: 'r-og-214', nodeId: 'OG-214', floor: 'OG', roomNumber: '214', label: 'Raum 214', wing: 'Nordflügel', x: 440, y: 110, w: 62, h: 74 },
  { id: 'r-og-212', nodeId: 'OG-212', floor: 'OG', roomNumber: '212', label: 'Raum 212', wing: 'Nordflügel', x: 534, y: 36, w: 62, h: 72 },
  { id: 'r-og-211', nodeId: 'OG-211', floor: 'OG', roomNumber: '211', label: 'Raum 211', wing: 'Nordflügel', x: 534, y: 110, w: 62, h: 72 },
  { id: 'r-og-210a', nodeId: 'OG-210a', floor: 'OG', roomNumber: '210a', label: '210a', wing: 'Nordflügel', x: 534, y: 184, w: 62, h: 32 },
  { id: 'r-og-209', nodeId: 'OG-209', floor: 'OG', roomNumber: '209', label: 'Raum 209', wing: 'Nordflügel', x: 534, y: 218, w: 62, h: 58 },
  { id: 'r-og-210b', nodeId: 'OG-210b', floor: 'OG', roomNumber: '210b', label: '210b', wing: 'Nordflügel', x: 534, y: 278, w: 62, h: 34 },

  // -------------------- OG: ZENTRALE GALERIE & MITTELTRAKT (APL157) --------------------
  { id: 'r-og-202', nodeId: 'OG-202', floor: 'OG', roomNumber: '202', label: 'Raum 202', wing: 'Mitteltrakt', x: 350, y: 186, w: 62, h: 64 },
  { id: 'r-og-203', nodeId: 'OG-203', floor: 'OG', roomNumber: '203', label: 'Raum 203', wing: 'Mitteltrakt', x: 350, y: 252, w: 62, h: 60 },
  { id: 'r-og-204', nodeId: 'OG-204', floor: 'OG', roomNumber: '204', label: 'Raum 204', wing: 'Mitteltrakt', x: 350, y: 314, w: 62, h: 42 },
  { id: 'r-og-206', nodeId: 'OG-206', floor: 'OG', roomNumber: '206', label: 'Raum 206', wing: 'Mitteltrakt', x: 350, y: 358, w: 62, h: 62 },
  { id: 'r-og-259', nodeId: 'OG-259', floor: 'OG', roomNumber: '259', label: 'Galerie 259', wing: 'Zentrale Galerie', x: 414, y: 186, w: 94, h: 46, category: 'hall' },
  { id: 'r-og-257', nodeId: 'OG-257', floor: 'OG', roomNumber: '257a–d', label: 'Treppe 257', wing: 'Treppenkern', x: 444, y: 238, w: 64, h: 40, category: 'stairs' },
  { id: 'r-og-208', nodeId: 'OG-208', floor: 'OG', roomNumber: '208', label: 'Raum 208', wing: 'Mitteltrakt', x: 440, y: 314, w: 62, h: 62 },
  { id: 'r-og-207', nodeId: 'OG-207', floor: 'OG', roomNumber: '207', label: 'Raum 207', wing: 'Mitteltrakt', x: 440, y: 378, w: 62, h: 62 },
  // Aufzug 1. OG exakt über EG-Aufzug (neben Treppe 215a–c / Flur 258f)
  { id: 'r-og-aufzug', nodeId: 'OG-AUFZUG', floor: 'OG', roomNumber: 'Aufzug', label: 'Aufzug', wing: 'Verbindungsflur', x: 440, y: 444, w: 26, h: 18, category: 'elevator' },
  // Treppe 215a–c exakt über EG-Treppe 173 / 130b
  { id: 'r-og-215a', nodeId: 'OG-215a', floor: 'OG', roomNumber: '215a–c', label: 'Treppe 215', wing: 'Verbindungsflur', x: 350, y: 444, w: 62, h: 18, category: 'stairs' },

  // -------------------- OG: WESTFLÜGEL (Flure 258e, 258d, 258c, APL157) --------------------
  { id: 'r-og-225', nodeId: 'OG-225', floor: 'OG', roomNumber: '225', label: 'Raum 225', wing: 'Westflügel', x: 78, y: 52, w: 54, h: 46 },
  { id: 'r-og-224', nodeId: 'OG-224', floor: 'OG', roomNumber: '224', label: 'Raum 224', wing: 'Westflügel', x: 78, y: 100, w: 54, h: 36 },
  { id: 'r-og-223', nodeId: 'OG-223', floor: 'OG', roomNumber: '223', label: '223', wing: 'Westflügel', x: 78, y: 138, w: 54, h: 24 },
  { id: 'r-og-222', nodeId: 'OG-222', floor: 'OG', roomNumber: '222', label: '222', wing: 'Westflügel', x: 78, y: 164, w: 54, h: 28 },
  { id: 'r-og-221', nodeId: 'OG-221', floor: 'OG', roomNumber: '221', label: 'Raum 221', wing: 'Westflügel', x: 78, y: 194, w: 54, h: 46 },
  { id: 'r-og-220', nodeId: 'OG-220', floor: 'OG', roomNumber: '220', label: 'Raum 220', wing: 'Westflügel', x: 78, y: 242, w: 54, h: 40 },
  { id: 'r-og-219', nodeId: 'OG-219', floor: 'OG', roomNumber: '219', label: '219', wing: 'Westflügel', x: 78, y: 284, w: 54, h: 30 },
  { id: 'r-og-218', nodeId: 'OG-218', floor: 'OG', roomNumber: '218', label: '218', wing: 'Westflügel', x: 78, y: 316, w: 54, h: 30 },
  { id: 'r-og-217', nodeId: 'OG-217', floor: 'OG', roomNumber: '217', label: '217', wing: 'Westflügel', x: 78, y: 348, w: 54, h: 30 },
  { id: 'r-og-216', nodeId: 'OG-216', floor: 'OG', roomNumber: '216', label: '216', wing: 'Westflügel', x: 78, y: 380, w: 54, h: 30 },
  { id: 'r-og-215', nodeId: 'OG-215', floor: 'OG', roomNumber: '215', label: '215', wing: 'Westflügel', x: 78, y: 412, w: 54, h: 30 },

  // -------------------- OG: OSTFLÜGEL (Flure 258h, 258i, 258j, APL157) --------------------
  { id: 'r-og-227', nodeId: 'OG-227', floor: 'OG', roomNumber: '227', label: 'Raum 227', wing: 'Ostflügel', x: 576, y: 374, w: 46, h: 88 },
  { id: 'r-og-230', nodeId: 'OG-230', floor: 'OG', roomNumber: '230', label: 'Raum 230', wing: 'Ostflügel', x: 624, y: 374, w: 42, h: 42 },
  { id: 'r-og-231', nodeId: 'OG-231', floor: 'OG', roomNumber: '231', label: 'WC 231', wing: 'Ostflügel', x: 624, y: 418, w: 42, h: 44, category: 'wc' },
  { id: 'r-og-260b', nodeId: 'OG-260b', floor: 'OG', roomNumber: '260b', label: 'Treppe 260b (Nord)', wing: 'Ostflügel', x: 614, y: 486, w: 52, h: 26, category: 'stairs' },
  { id: 'r-og-232', nodeId: 'OG-232', floor: 'OG', roomNumber: '232', label: 'Raum 232', wing: 'Ostflügel', x: 614, y: 514, w: 52, h: 46 },
  { id: 'r-og-233', nodeId: 'OG-233', floor: 'OG', roomNumber: '233', label: 'Raum 233', wing: 'Ostflügel', x: 614, y: 562, w: 52, h: 48 },
  { id: 'r-og-234', nodeId: 'OG-234', floor: 'OG', roomNumber: '234', label: 'Raum 234', wing: 'Ostflügel', x: 614, y: 612, w: 52, h: 44 },
  { id: 'r-og-260a', nodeId: 'OG-260a', floor: 'OG', roomNumber: '260a', label: 'Treppe 260a (Süd)', wing: 'Ostflügel', x: 614, y: 658, w: 52, h: 26, category: 'stairs' },
  { id: 'r-og-243', nodeId: 'OG-243', floor: 'OG', roomNumber: '243', label: 'Raum 243', wing: 'Ostflügel', x: 692, y: 316, w: 64, h: 48 },
  { id: 'r-og-242', nodeId: 'OG-242', floor: 'OG', roomNumber: '242', label: 'Raum 242', wing: 'Ostflügel', x: 692, y: 366, w: 64, h: 36 },
  { id: 'r-og-241', nodeId: 'OG-241', floor: 'OG', roomNumber: '241', label: 'Raum 241', wing: 'Ostflügel', x: 692, y: 404, w: 64, h: 40 },
  { id: 'r-og-240', nodeId: 'OG-240', floor: 'OG', roomNumber: '240', label: '240', wing: 'Ostflügel', x: 692, y: 446, w: 64, h: 38 },
  { id: 'r-og-239', nodeId: 'OG-239', floor: 'OG', roomNumber: '239', label: 'Raum 239', wing: 'Ostflügel', x: 692, y: 486, w: 64, h: 46 },
  { id: 'r-og-238', nodeId: 'OG-238', floor: 'OG', roomNumber: '238', label: 'Raum 238', wing: 'Ostflügel', x: 692, y: 534, w: 64, h: 48 },
  { id: 'r-og-237a', nodeId: 'OG-237a', floor: 'OG', roomNumber: '237a', label: '237a', wing: 'Ostflügel', x: 692, y: 584, w: 64, h: 24 },
  { id: 'r-og-237', nodeId: 'OG-237', floor: 'OG', roomNumber: '237', label: 'Raum 237', wing: 'Ostflügel', x: 692, y: 610, w: 64, h: 48 },
  { id: 'r-og-236', nodeId: 'OG-236', floor: 'OG', roomNumber: '236', label: 'Raum 236', wing: 'Ostflügel', x: 692, y: 660, w: 64, h: 42 },
  { id: 'r-og-235a', nodeId: 'OG-235a', floor: 'OG', roomNumber: '235a', label: '235a', wing: 'Ostflügel', x: 692, y: 704, w: 64, h: 24 },
  { id: 'r-og-235', nodeId: 'OG-235', floor: 'OG', roomNumber: '235', label: 'Raum 235', wing: 'Ostflügel', x: 692, y: 730, w: 64, h: 46 },

  // -------------------- DG: DACHGESCHOSS (180° gedreht direkt über Halle 159a / 259) --------------------
  {
    id: 'r-dg-357',
    nodeId: 'DG-357',
    floor: 'DG',
    roomNumber: '357',
    label: 'Treppe DG',
    wing: 'Dachgeschoss',
    x: 444,
    y: 200,
    w: 64,
    h: 24,
    category: 'stairs',
  },
  {
    id: 'r-dg-301',
    nodeId: 'DG-301',
    floor: 'DG',
    roomNumber: '301',
    label: 'Raum 301',
    wing: 'Dachgeschoss',
    x: 414,
    y: 226,
    w: 58,
    h: 78,
    customPath: 'M 472 226 L 430 226 Q 414 226 414 246 L 414 284 Q 414 304 434 304 L 472 304 Z',
  },
  {
    id: 'r-dg-300',
    nodeId: 'DG-300',
    floor: 'DG',
    roomNumber: '300',
    label: 'Raum 300',
    wing: 'Dachgeschoss',
    x: 474,
    y: 226,
    w: 58,
    h: 78,
    customPath: 'M 474 226 L 516 226 Q 532 226 532 246 L 532 284 Q 532 304 512 304 L 474 304 Z',
  },
];

// ============================================================================
// 3. NAVIGATIONS-KNOTEN (Flure, Kreuzungen, Checkpoints, Treppen, Aufzug, Räume)
// ============================================================================
export const NAV_NODES: NavNode[] = [
  // -------------------- EG: CHECKPOINTS & FLURKNOTEN --------------------
  {
    id: 'EG-159a',
    floor: 'EG',
    x: 426,
    y: 256,
    label: 'Zentrale Halle / Haupteingang (159a)',
    roomNumber: '159a',
    wing: 'Zentrale Halle',
    kind: 'entrance',
    qrCode: 'SGG-EG-159A',
    qrOrientationHint: 'Säule am Haupteingang (Blick Richtung Süden in Flur 158b)',
    defaultFacingDeg: 180,
  },
  { id: 'EG-C-159A-E', floor: 'EG', x: 518, y: 260, label: 'Zentrale Halle 159a (Ostseite)', wing: 'Zentrale Halle', kind: 'corridor' },
  {
    id: 'EG-J-158A-S',
    floor: 'EG',
    x: 518,
    y: 218,
    label: 'Abzweig Nordflügel (Flur 158a)',
    wing: 'Nordflügel',
    kind: 'junction',
    qrCode: 'SGG-EG-158A',
    qrOrientationHint: 'Eingang Nordflügel 158a (Blick Richtung Norden)',
    defaultFacingDeg: 0,
  },
  { id: 'EG-C-158A-M', floor: 'EG', x: 518, y: 142, label: 'Flur 158a Mitte', wing: 'Nordflügel', kind: 'corridor' },
  { id: 'EG-C-158A-N', floor: 'EG', x: 518, y: 74, label: 'Flur 158a Nord', wing: 'Nordflügel', kind: 'corridor' },

  { id: 'EG-157', floor: 'EG', x: 476, y: 258, label: 'Zentraltreppe 157a–d (EG)', roomNumber: '157a–d', wing: 'Treppenkern', kind: 'stairs', defaultFacingDeg: 180 },

  // Mitteltrakt-Flur 158b (Nord -> Mitte -> Süd-Kreuzung mit oberem 158c -> Aufzug / unteres 158c)
  { id: 'EG-C-158B-N', floor: 'EG', x: 426, y: 334, label: 'Flur 158b Nord', wing: 'Mitteltrakt', kind: 'corridor' },
  { id: 'EG-C-158B-M', floor: 'EG', x: 426, y: 386, label: 'Flur 158b Mitte', wing: 'Mitteltrakt', kind: 'corridor' },
  { id: 'EG-C-158B-S', floor: 'EG', x: 426, y: 432, label: 'Flur 158b Süd (Abzweig Atrium & Aufzug)', wing: 'Mitteltrakt', kind: 'junction' },
  { id: 'EG-AUFZUG', floor: 'EG', x: 453, y: 453, label: 'Aufzug EG (Flur 158b / 158c)', roomNumber: 'Aufzug', wing: 'Mitteltrakt', kind: 'elevator', defaultFacingDeg: 180 },

  {
    id: 'EG-J-158C',
    floor: 'EG',
    x: 426,
    y: 474,
    label: 'Kreuzung Sporthalle (Flur 158c)',
    wing: 'Sporthalle',
    kind: 'junction',
    qrCode: 'SGG-EG-158C',
    qrOrientationHint: 'Wand gegenüber Turnhallen-Eingang (Blick nach Osten zu 158d)',
    defaultFacingDeg: 90,
  },
  { id: 'EG-C-158C-W', floor: 'EG', x: 337, y: 432, label: 'Flur 158c West (Atrium-Verbindung)', wing: 'Sporthalle', kind: 'corridor' },
  { id: 'EG-173', floor: 'EG', x: 381, y: 453, label: 'West-Mitte Treppe 173 (EG)', roomNumber: '173', wing: 'Sporthalle', kind: 'stairs', defaultFacingDeg: 90 },
  { id: 'EG-C-158D', floor: 'EG', x: 532, y: 474, label: 'Verbindungsflur 158d (Turnhalle 128)', wing: 'Verbindungsflur', kind: 'corridor' },
  {
    id: 'EG-J-158E',
    floor: 'EG',
    x: 621,
    y: 474,
    label: 'Übergang Ostflügel & WC (Flur 158e)',
    wing: 'Ostflügel',
    kind: 'junction',
    qrCode: 'SGG-EG-158E',
    qrOrientationHint: 'Kreuzung vor dem Ostflügel / WC-Bereich (Blick nach Osten)',
    defaultFacingDeg: 90,
  },
  { id: 'EG-C-WC-GANG', floor: 'EG', x: 621, y: 438, label: 'WC-Vorraum (184–188)', wing: 'Ostflügel', kind: 'corridor' },
  {
    id: 'EG-J-158F-M',
    floor: 'EG',
    x: 679,
    y: 474,
    label: 'Kreuzung Ostflügel (Flur 158f Mitte)',
    wing: 'Ostflügel',
    kind: 'junction',
    qrCode: 'SGG-EG-158F',
    qrOrientationHint: 'Ostflügel-Hauptflur 158f (Blick nach Süden Richtung 195)',
    defaultFacingDeg: 180,
  },
  { id: 'EG-C-158F-N1', floor: 'EG', x: 679, y: 412, label: 'Flur 158f Nord', wing: 'Ostflügel', kind: 'corridor' },
  { id: 'EG-C-158F-N2', floor: 'EG', x: 679, y: 348, label: 'Flur 158f Nordende', wing: 'Ostflügel', kind: 'corridor' },
  { id: 'EG-C-158F-S1', floor: 'EG', x: 679, y: 542, label: 'Flur 158f Süd (bei 195)', wing: 'Ostflügel', kind: 'corridor' },
  { id: 'EG-C-158F-S1B', floor: 'EG', x: 679, y: 600, label: 'Flur 158f Süd (bei 191 / 194a)', wing: 'Ostflügel', kind: 'corridor' },
  { id: 'EG-C-158F-S2', floor: 'EG', x: 679, y: 666, label: 'Flur 158f Südende (bei 160a / 193)', wing: 'Ostflügel', kind: 'corridor' },
  { id: 'EG-160b', floor: 'EG', x: 640, y: 499, label: 'Osttreppe Nord 160b (EG)', roomNumber: '160b', wing: 'Ostflügel', kind: 'stairs', defaultFacingDeg: 90 },
  { id: 'EG-160a', floor: 'EG', x: 640, y: 671, label: 'Osttreppe Süd 160a (EG)', roomNumber: '160a', wing: 'Ostflügel', kind: 'stairs', defaultFacingDeg: 90 },

  // Atrium & Westbereich EG (Westgang, Passage 104, Atrium-Treppe, Flur 174, Westtreppe)
  {
    id: 'EG-J-174',
    floor: 'EG',
    x: 239,
    y: 432,
    label: 'Atrium-Flur 174',
    wing: 'Atrium',
    kind: 'junction',
    qrCode: 'SGG-EG-174',
    qrOrientationHint: 'Südwand Atrium 183 / Flur 174 (Blick Richtung Osten)',
    defaultFacingDeg: 90,
  },
  { id: 'EG-C-WEST-E', floor: 'EG', x: 336, y: 270, label: 'Durchgang Halle 159a – Westgang', wing: 'Atrium', kind: 'corridor' },
  { id: 'EG-C-WEST-M', floor: 'EG', x: 239, y: 270, label: 'Westgang / Abzweig Passage 104', wing: 'Atrium', kind: 'junction' },
  { id: 'EG-C-104', floor: 'EG', x: 239, y: 312, label: 'Passage 104 (zwischen 101 & 102)', wing: 'Atrium', kind: 'corridor' },
  { id: 'EG-C-WEST-W', floor: 'EG', x: 145, y: 270, label: 'Westgang / Abzweig Westbereich', wing: 'Westbereich', kind: 'corridor' },
  { id: 'EG-C-WEST-FLUR', floor: 'EG', x: 145, y: 191, label: 'Westflur (bei 182 & Westtreppe)', wing: 'Westbereich', kind: 'corridor' },
  { id: 'EG-WEST-STAIRS', floor: 'EG', x: 145, y: 135, label: 'Westtreppe EG (zu 1. OG Westflügel)', roomNumber: 'Westtreppe', wing: 'Westbereich', kind: 'stairs', defaultFacingDeg: 180 },
  { id: 'EG-183-STAIRS', floor: 'EG', x: 286, y: 382, label: 'Atrium-Treppe EG (zu 1. OG Flur 258c)', roomNumber: 'Atrium-Treppe', wing: 'Atrium', kind: 'stairs', defaultFacingDeg: 180 },
  { id: 'EG-182', floor: 'EG', x: 106, y: 191, label: 'Westfoyer 182', roomNumber: '182', wing: 'Westbereich', kind: 'room' },

  // -------------------- EG: RÄUME --------------------
  { id: 'EG-123', floor: 'EG', x: 471, y: 57, label: 'Raum 123', roomNumber: '123', wing: 'Nordflügel', kind: 'room' },
  { id: 'EG-123a', floor: 'EG', x: 518, y: 52, label: 'Raum 123a', roomNumber: '123a', wing: 'Nordflügel', kind: 'room' },
  { id: 'EG-124', floor: 'EG', x: 471, y: 132, label: 'Raum 124', roomNumber: '124', wing: 'Nordflügel', kind: 'room' },
  { id: 'EG-122', floor: 'EG', x: 565, y: 72, label: 'Raum 122', roomNumber: '122', wing: 'Nordflügel', kind: 'room' },
  { id: 'EG-121', floor: 'EG', x: 565, y: 146, label: 'Raum 121', roomNumber: '121', wing: 'Nordflügel', kind: 'room' },
  { id: 'EG-119', floor: 'EG', x: 565, y: 200, label: 'Raum 119', roomNumber: '119', wing: 'Nordflügel', kind: 'room' },
  { id: 'EG-117', floor: 'EG', x: 565, y: 247, label: 'Raum 117', roomNumber: '117', wing: 'Nordflügel', kind: 'room' },
  { id: 'EG-118', floor: 'EG', x: 565, y: 295, label: 'Raum 118', roomNumber: '118', wing: 'Nordflügel', kind: 'room' },

  { id: 'EG-136', floor: 'EG', x: 365, y: 202, label: 'Raum 136', roomNumber: '136', wing: 'Zentrale Halle', kind: 'room' },
  { id: 'EG-135', floor: 'EG', x: 397, y: 202, label: 'Raum 135 (Infopoint)', roomNumber: '135', wing: 'Zentrale Halle', kind: 'room' },

  { id: 'EG-106', floor: 'EG', x: 381, y: 301, label: 'Raum 106', roomNumber: '106', wing: 'Mitteltrakt', kind: 'room' },
  { id: 'EG-108', floor: 'EG', x: 381, y: 334, label: 'Raum 108', roomNumber: '108', wing: 'Mitteltrakt', kind: 'room' },
  { id: 'EG-105', floor: 'EG', x: 381, y: 368, label: 'Raum 105', roomNumber: '105', wing: 'Mitteltrakt', kind: 'room' },
  { id: 'EG-107', floor: 'EG', x: 365, y: 403, label: 'Raum 107', roomNumber: '107', wing: 'Mitteltrakt', kind: 'room' },
  { id: 'EG-107a', floor: 'EG', x: 397, y: 403, label: 'Raum 107a', roomNumber: '107a', wing: 'Mitteltrakt', kind: 'room' },
  { id: 'EG-116', floor: 'EG', x: 471, y: 335, label: 'Raum 116', roomNumber: '116', wing: 'Mitteltrakt', kind: 'room' },
  { id: 'EG-112', floor: 'EG', x: 471, y: 399, label: 'Raum 112', roomNumber: '112', wing: 'Mitteltrakt', kind: 'room' },

  { id: 'EG-179', floor: 'EG', x: 55, y: 138, label: 'Raum 179', roomNumber: '179', wing: 'Westbereich', kind: 'room' },
  { id: 'EG-178', floor: 'EG', x: 106, y: 135, label: 'Raum 178', roomNumber: '178', wing: 'Westbereich', kind: 'room' },
  { id: 'EG-180', floor: 'EG', x: 55, y: 232, label: 'Raum 180', roomNumber: '180', wing: 'Westbereich', kind: 'room' },
  { id: 'EG-181', floor: 'EG', x: 106, y: 247, label: 'Raum 181', roomNumber: '181', wing: 'Westbereich', kind: 'room' },
  { id: 'EG-137', floor: 'EG', x: 256, y: 222, label: 'Innenhof / Halle 137', roomNumber: '137', wing: 'Atrium', kind: 'room' },
  { id: 'EG-101', floor: 'EG', x: 192, y: 312, label: 'Raum 101', roomNumber: '101', wing: 'Atrium', kind: 'room' },
  { id: 'EG-102', floor: 'EG', x: 274, y: 312, label: 'Raum 102', roomNumber: '102', wing: 'Atrium', kind: 'room' },
  { id: 'EG-183', floor: 'EG', x: 214, y: 382, label: 'Atrium 183', roomNumber: '183', wing: 'Atrium', kind: 'room' },
  { id: 'EG-177', floor: 'EG', x: 188, y: 474, label: 'Raum 177', roomNumber: '177', wing: 'Atrium', kind: 'room' },
  { id: 'EG-176', floor: 'EG', x: 244, y: 474, label: 'Raum 176', roomNumber: '176', wing: 'Atrium', kind: 'room' },
  { id: 'EG-175', floor: 'EG', x: 296, y: 474, label: 'Raum 175', roomNumber: '175', wing: 'Atrium', kind: 'room' },

  { id: 'EG-173a', floor: 'EG', x: 337, y: 474, label: 'Raum 173a', roomNumber: '173a', wing: 'Sporthalle', kind: 'room' },
  { id: 'EG-134', floor: 'EG', x: 326, y: 538, label: 'Raum 134', roomNumber: '134', wing: 'Sporthalle', kind: 'room' },
  { id: 'EG-133', floor: 'EG', x: 326, y: 610, label: 'Raum 133', roomNumber: '133', wing: 'Sporthalle', kind: 'room' },
  { id: 'EG-129', floor: 'EG', x: 410, y: 585, label: 'Turnhalle West (129)', roomNumber: '129', wing: 'Sporthalle', kind: 'room' },
  { id: 'EG-128', floor: 'EG', x: 532, y: 585, label: 'Turnhalle Ost (128)', roomNumber: '128', wing: 'Sporthalle', kind: 'room' },
  { id: 'EG-132', floor: 'EG', x: 424, y: 709, label: 'Geräteraum 132', roomNumber: '132', wing: 'Sporthalle', kind: 'room' },
  { id: 'EG-131', floor: 'EG', x: 493, y: 709, label: 'Geräteraum 131', roomNumber: '131', wing: 'Sporthalle', kind: 'room' },

  { id: 'EG-186', floor: 'EG', x: 621, y: 394, label: 'WC / Raum 186', roomNumber: '186', wing: 'Ostflügel', kind: 'room' },
  { id: 'EG-185', floor: 'EG', x: 594, y: 427, label: 'WC / Raum 185', roomNumber: '185', wing: 'Ostflügel', kind: 'room' },
  { id: 'EG-184', floor: 'EG', x: 594, y: 451, label: 'WC / Raum 184', roomNumber: '184', wing: 'Ostflügel', kind: 'room' },
  { id: 'EG-187', floor: 'EG', x: 648, y: 427, label: 'WC / Raum 187', roomNumber: '187', wing: 'Ostflügel', kind: 'room' },
  { id: 'EG-188', floor: 'EG', x: 648, y: 451, label: 'WC / Raum 188', roomNumber: '188', wing: 'Ostflügel', kind: 'room' },
  { id: 'EG-189', floor: 'EG', x: 640, y: 530, label: 'Raum 189', roomNumber: '189', wing: 'Ostflügel', kind: 'room' },
  { id: 'EG-189a', floor: 'EG', x: 640, y: 558, label: 'WC / Raum 189a', roomNumber: '189a', wing: 'Ostflügel', kind: 'room' },
  { id: 'EG-190', floor: 'EG', x: 640, y: 579, label: 'Raum 190', roomNumber: '190', wing: 'Ostflügel', kind: 'room' },
  { id: 'EG-191', floor: 'EG', x: 640, y: 599, label: 'Raum 191', roomNumber: '191', wing: 'Ostflügel', kind: 'room' },
  { id: 'EG-192a', floor: 'EG', x: 640, y: 620, label: 'WC / Raum 192a', roomNumber: '192a', wing: 'Ostflügel', kind: 'room' },
  { id: 'EG-192', floor: 'EG', x: 640, y: 644, label: 'Raum 192', roomNumber: '192', wing: 'Ostflügel', kind: 'room' },
  { id: 'EG-198', floor: 'EG', x: 724, y: 340, label: 'Raum 198', roomNumber: '198', wing: 'Ostflügel', kind: 'room' },
  { id: 'EG-197a', floor: 'EG', x: 724, y: 378, label: 'Raum 197a', roomNumber: '197a', wing: 'Ostflügel', kind: 'room' },
  { id: 'EG-197', floor: 'EG', x: 724, y: 417, label: 'Raum 197', roomNumber: '197', wing: 'Ostflügel', kind: 'room' },
  { id: 'EG-196a', floor: 'EG', x: 724, y: 464, label: 'Raum 196a', roomNumber: '196a', wing: 'Ostflügel', kind: 'room' },
  { id: 'EG-196', floor: 'EG', x: 724, y: 508, label: 'Raum 196', roomNumber: '196', wing: 'Ostflügel', kind: 'room' },
  { id: 'EG-195', floor: 'EG', x: 724, y: 555, label: 'Raum 195', roomNumber: '195', wing: 'Ostflügel', kind: 'room' },
  { id: 'EG-194a', floor: 'EG', x: 724, y: 593, label: 'Raum 194a', roomNumber: '194a', wing: 'Ostflügel', kind: 'room' },
  { id: 'EG-194', floor: 'EG', x: 724, y: 633, label: 'Raum 194', roomNumber: '194', wing: 'Ostflügel', kind: 'room' },
  { id: 'EG-193a', floor: 'EG', x: 724, y: 672, label: 'Vorraum 193a', roomNumber: '193a', wing: 'Ostflügel', kind: 'room' },
  { id: 'EG-193', floor: 'EG', x: 712, y: 731, label: 'Saal 193', roomNumber: '193', wing: 'Ostflügel', kind: 'room' },

  // -------------------- OG: CHECKPOINTS & FLURKNOTEN --------------------
  {
    id: 'OG-259',
    floor: 'OG',
    x: 426,
    y: 214,
    label: 'Zentrale Galerie (259)',
    roomNumber: '259',
    wing: 'Zentrale Galerie',
    kind: 'junction',
    qrCode: 'SGG-OG-259',
    qrOrientationHint: 'Galerie-Geländer am Treppenkern 257 (Blick nach Süden in Flur 258b)',
    defaultFacingDeg: 180,
  },
  { id: 'OG-C-259-E', floor: 'OG', x: 518, y: 260, label: 'Galerie 259 (Ostseite)', wing: 'Zentrale Galerie', kind: 'corridor' },
  {
    id: 'OG-J-258A-S',
    floor: 'OG',
    x: 518,
    y: 218,
    label: 'Abzweig Nordflügel OG (Flur 258a)',
    wing: 'Nordflügel',
    kind: 'junction',
    qrCode: 'SGG-OG-258A',
    qrOrientationHint: 'Zugang Nordflügel 1. OG (Blick nach Norden)',
    defaultFacingDeg: 0,
  },
  { id: 'OG-C-258A-M', floor: 'OG', x: 518, y: 142, label: 'Flur 258a Mitte', wing: 'Nordflügel', kind: 'corridor' },
  { id: 'OG-C-258A-N', floor: 'OG', x: 518, y: 74, label: 'Flur 258a Nord', wing: 'Nordflügel', kind: 'corridor' },

  { id: 'OG-257', floor: 'OG', x: 476, y: 258, label: 'Zentraltreppe 257a–d (OG)', roomNumber: '257a–d', wing: 'Treppenkern', kind: 'stairs', defaultFacingDeg: 180 },

  { id: 'OG-C-258B-N', floor: 'OG', x: 426, y: 338, label: 'Flur 258b Nord', wing: 'Mitteltrakt', kind: 'corridor' },
  { id: 'OG-C-258B-S', floor: 'OG', x: 426, y: 432, label: 'Flur 258b Süd (Abzweig 258c & Aufzug)', wing: 'Mitteltrakt', kind: 'junction' },
  { id: 'OG-AUFZUG', floor: 'OG', x: 453, y: 453, label: 'Aufzug 1. OG (Flur 258b / 258f)', roomNumber: 'Aufzug', wing: 'Verbindungsflur', kind: 'elevator', defaultFacingDeg: 180 },

  {
    id: 'OG-J-258F',
    floor: 'OG',
    x: 426,
    y: 474,
    label: 'Verbindungsflur 258f (Mitte)',
    wing: 'Verbindungsflur',
    kind: 'junction',
    qrCode: 'SGG-OG-258F',
    qrOrientationHint: 'Kreuzung 258b/258f (Blick nach Osten Richtung Ostflügel)',
    defaultFacingDeg: 90,
  },
  { id: 'OG-215a', floor: 'OG', x: 381, y: 453, label: 'West-Mitte Treppe 215a–c (OG)', roomNumber: '215a–c', wing: 'Verbindungsflur', kind: 'stairs', defaultFacingDeg: 90 },
  {
    id: 'OG-J-258C',
    floor: 'OG',
    x: 286,
    y: 432,
    label: 'Übergang Westflügel / Atrium-Treppe (Flur 258c)',
    wing: 'Westflügel',
    kind: 'junction',
    qrCode: 'SGG-OG-258C',
    qrOrientationHint: 'Flur 258c Richtung Westflügel (Blick nach Westen)',
    defaultFacingDeg: 270,
  },
  { id: 'OG-C-258D-S', floor: 'OG', x: 145, y: 432, label: 'Flur 258d Süd', wing: 'Westflügel', kind: 'corridor' },
  { id: 'OG-C-258D-M', floor: 'OG', x: 145, y: 332, label: 'Flur 258d Mitte', wing: 'Westflügel', kind: 'corridor' },
  { id: 'OG-C-258E-S', floor: 'OG', x: 145, y: 214, label: 'Flur 258e Süd', wing: 'Westflügel', kind: 'corridor' },
  { id: 'OG-C-258E-N', floor: 'OG', x: 145, y: 135, label: 'Flur 258e Nord (Westtreppe)', wing: 'Westflügel', kind: 'corridor' },

  { id: 'OG-C-258F-E', floor: 'OG', x: 628, y: 474, label: 'Flur 258f Ost / WC-Abzweig', wing: 'Ostflügel', kind: 'corridor' },
  {
    id: 'OG-J-258I',
    floor: 'OG',
    x: 679,
    y: 474,
    label: 'Kreuzung Ostflügel OG (Flur 258h / 258i)',
    wing: 'Ostflügel',
    kind: 'junction',
    qrCode: 'SGG-OG-258I',
    qrOrientationHint: 'Hauptflur 258i im Ostflügel 1. OG (Blick nach Süden zu Raum 238)',
    defaultFacingDeg: 180,
  },
  { id: 'OG-C-258H-M', floor: 'OG', x: 679, y: 416, label: 'Flur 258h Mitte', wing: 'Ostflügel', kind: 'corridor' },
  { id: 'OG-C-258H-N', floor: 'OG', x: 679, y: 350, label: 'Flur 258h Nord', wing: 'Ostflügel', kind: 'corridor' },
  { id: 'OG-C-258I-M', floor: 'OG', x: 679, y: 556, label: 'Flur 258i Mitte (bei 238)', wing: 'Ostflügel', kind: 'corridor' },
  { id: 'OG-C-258J', floor: 'OG', x: 679, y: 690, label: 'Flur 258j Süd', wing: 'Ostflügel', kind: 'corridor' },
  { id: 'OG-260b', floor: 'OG', x: 640, y: 499, label: 'Osttreppe Nord 260b (OG)', roomNumber: '260b', wing: 'Ostflügel', kind: 'stairs', defaultFacingDeg: 90 },
  { id: 'OG-260a', floor: 'OG', x: 640, y: 671, label: 'Osttreppe Süd 260a (OG)', roomNumber: '260a', wing: 'Ostflügel', kind: 'stairs', defaultFacingDeg: 90 },

  // -------------------- OG: RÄUME --------------------
  { id: 'OG-213', floor: 'OG', x: 471, y: 72, label: 'Raum 213', roomNumber: '213', wing: 'Nordflügel', kind: 'room' },
  { id: 'OG-214', floor: 'OG', x: 471, y: 147, label: 'Raum 214', roomNumber: '214', wing: 'Nordflügel', kind: 'room' },
  { id: 'OG-212', floor: 'OG', x: 565, y: 72, label: 'Raum 212', roomNumber: '212', wing: 'Nordflügel', kind: 'room' },
  { id: 'OG-211', floor: 'OG', x: 565, y: 146, label: 'Raum 211', roomNumber: '211', wing: 'Nordflügel', kind: 'room' },
  { id: 'OG-210a', floor: 'OG', x: 565, y: 200, label: 'Raum 210a', roomNumber: '210a', wing: 'Nordflügel', kind: 'room' },
  { id: 'OG-209', floor: 'OG', x: 565, y: 247, label: 'Raum 209', roomNumber: '209', wing: 'Nordflügel', kind: 'room' },
  { id: 'OG-210b', floor: 'OG', x: 565, y: 295, label: 'Raum 210b', roomNumber: '210b', wing: 'Nordflügel', kind: 'room' },

  { id: 'OG-202', floor: 'OG', x: 381, y: 218, label: 'Raum 202', roomNumber: '202', wing: 'Mitteltrakt', kind: 'room' },
  { id: 'OG-203', floor: 'OG', x: 381, y: 282, label: 'Raum 203', roomNumber: '203', wing: 'Mitteltrakt', kind: 'room' },
  { id: 'OG-204', floor: 'OG', x: 381, y: 335, label: 'Raum 204', roomNumber: '204', wing: 'Mitteltrakt', kind: 'room' },
  { id: 'OG-206', floor: 'OG', x: 381, y: 389, label: 'Raum 206', roomNumber: '206', wing: 'Mitteltrakt', kind: 'room' },
  { id: 'OG-208', floor: 'OG', x: 471, y: 345, label: 'Raum 208', roomNumber: '208', wing: 'Mitteltrakt', kind: 'room' },
  { id: 'OG-207', floor: 'OG', x: 471, y: 409, label: 'Raum 207', roomNumber: '207', wing: 'Mitteltrakt', kind: 'room' },

  { id: 'OG-225', floor: 'OG', x: 105, y: 75, label: 'Raum 225', roomNumber: '225', wing: 'Westflügel', kind: 'room' },
  { id: 'OG-224', floor: 'OG', x: 105, y: 118, label: 'Raum 224', roomNumber: '224', wing: 'Westflügel', kind: 'room' },
  { id: 'OG-223', floor: 'OG', x: 105, y: 150, label: 'Raum 223', roomNumber: '223', wing: 'Westflügel', kind: 'room' },
  { id: 'OG-222', floor: 'OG', x: 105, y: 178, label: 'Raum 222', roomNumber: '222', wing: 'Westflügel', kind: 'room' },
  { id: 'OG-221', floor: 'OG', x: 105, y: 217, label: 'Raum 221', roomNumber: '221', wing: 'Westflügel', kind: 'room' },
  { id: 'OG-220', floor: 'OG', x: 105, y: 262, label: 'Raum 220', roomNumber: '220', wing: 'Westflügel', kind: 'room' },
  { id: 'OG-219', floor: 'OG', x: 105, y: 299, label: 'Raum 219', roomNumber: '219', wing: 'Westflügel', kind: 'room' },
  { id: 'OG-218', floor: 'OG', x: 105, y: 331, label: 'Raum 218', roomNumber: '218', wing: 'Westflügel', kind: 'room' },
  { id: 'OG-217', floor: 'OG', x: 105, y: 363, label: 'Raum 217', roomNumber: '217', wing: 'Westflügel', kind: 'room' },
  { id: 'OG-216', floor: 'OG', x: 105, y: 395, label: 'Raum 216', roomNumber: '216', wing: 'Westflügel', kind: 'room' },
  { id: 'OG-215', floor: 'OG', x: 105, y: 427, label: 'Raum 215', roomNumber: '215', wing: 'Westflügel', kind: 'room' },

  { id: 'OG-227', floor: 'OG', x: 599, y: 418, label: 'Raum 227', roomNumber: '227', wing: 'Ostflügel', kind: 'room' },
  { id: 'OG-230', floor: 'OG', x: 645, y: 395, label: 'Raum 230', roomNumber: '230', wing: 'Ostflügel', kind: 'room' },
  { id: 'OG-231', floor: 'OG', x: 645, y: 440, label: 'WC-Bereich 231', roomNumber: '231', wing: 'Ostflügel', kind: 'room' },
  { id: 'OG-232', floor: 'OG', x: 640, y: 537, label: 'Raum 232', roomNumber: '232', wing: 'Ostflügel', kind: 'room' },
  { id: 'OG-233', floor: 'OG', x: 640, y: 586, label: 'Raum 233', roomNumber: '233', wing: 'Ostflügel', kind: 'room' },
  { id: 'OG-234', floor: 'OG', x: 640, y: 634, label: 'Raum 234', roomNumber: '234', wing: 'Ostflügel', kind: 'room' },
  { id: 'OG-243', floor: 'OG', x: 724, y: 340, label: 'Raum 243', roomNumber: '243', wing: 'Ostflügel', kind: 'room' },
  { id: 'OG-242', floor: 'OG', x: 724, y: 384, label: 'Raum 242', roomNumber: '242', wing: 'Ostflügel', kind: 'room' },
  { id: 'OG-241', floor: 'OG', x: 724, y: 424, label: 'Raum 241', roomNumber: '241', wing: 'Ostflügel', kind: 'room' },
  { id: 'OG-240', floor: 'OG', x: 724, y: 465, label: 'Raum 240', roomNumber: '240', wing: 'Ostflügel', kind: 'room' },
  { id: 'OG-239', floor: 'OG', x: 724, y: 509, label: 'Raum 239', roomNumber: '239', wing: 'Ostflügel', kind: 'room' },
  { id: 'OG-238', floor: 'OG', x: 724, y: 558, label: 'Raum 238', roomNumber: '238', wing: 'Ostflügel', kind: 'room' },
  { id: 'OG-237a', floor: 'OG', x: 724, y: 596, label: 'Raum 237a', roomNumber: '237a', wing: 'Ostflügel', kind: 'room' },
  { id: 'OG-237', floor: 'OG', x: 724, y: 634, label: 'Raum 237', roomNumber: '237', wing: 'Ostflügel', kind: 'room' },
  { id: 'OG-236', floor: 'OG', x: 724, y: 681, label: 'Raum 236', roomNumber: '236', wing: 'Ostflügel', kind: 'room' },
  { id: 'OG-235a', floor: 'OG', x: 724, y: 716, label: 'Raum 235a', roomNumber: '235a', wing: 'Ostflügel', kind: 'room' },
  { id: 'OG-235', floor: 'OG', x: 724, y: 753, label: 'Raum 235', roomNumber: '235', wing: 'Ostflügel', kind: 'room' },

  // -------------------- DG: DACHGESCHOSS (180°-korrigiert über 159a / 259) --------------------
  {
    id: 'DG-357',
    floor: 'DG',
    x: 476,
    y: 212,
    label: 'Treppenhaus Dachgeschoss (357)',
    roomNumber: '357',
    wing: 'Dachgeschoss',
    kind: 'stairs',
    qrCode: 'SGG-DG-357',
    qrOrientationHint: 'Treppenabsatz Dachgeschoss (Blick nach Süden zu Raum 300/301)',
    defaultFacingDeg: 180,
  },
  { id: 'DG-301', floor: 'DG', x: 443, y: 265, label: 'Raum 301 (Dachgeschoss West)', roomNumber: '301', wing: 'Dachgeschoss', kind: 'room' },
  { id: 'DG-300', floor: 'DG', x: 503, y: 265, label: 'Raum 300 (Dachgeschoss Ost)', roomNumber: '300', wing: 'Dachgeschoss', kind: 'room' },
];

// ============================================================================
// 4. KANTEN (Flurverbindungen, Raumzugänge & vertikale Übergänge)
// ============================================================================
export const NAV_EDGES: NavEdge[] = [
  // -------------------- EG FLUR-NETZWERK (keine Treppe als Zwangs-Durchgang!) --------------------
  // Zentrale Halle 159a -> Nordflügel 158a (umgeht Treppenkern 157 sauber durch offene Halle)
  { from: 'EG-159a', to: 'EG-C-159A-E', kind: 'walk' },
  { from: 'EG-159a', to: 'EG-157', kind: 'walk' },
  { from: 'EG-C-159A-E', to: 'EG-J-158A-S', kind: 'walk' },
  { from: 'EG-J-158A-S', to: 'EG-C-158A-M', kind: 'walk' },
  { from: 'EG-C-158A-M', to: 'EG-C-158A-N', kind: 'walk' },

  // Zentrale Halle 159a -> Mitteltrakt 158b -> oberes 158c / Aufzug / unteres 158c
  { from: 'EG-159a', to: 'EG-C-158B-N', kind: 'walk' },
  { from: 'EG-C-158B-N', to: 'EG-C-158B-M', kind: 'walk' },
  { from: 'EG-C-158B-M', to: 'EG-C-158B-S', kind: 'walk' },
  { from: 'EG-C-158B-S', to: 'EG-J-158C', kind: 'walk' },
  { from: 'EG-C-158B-S', to: 'EG-AUFZUG', kind: 'walk' },
  { from: 'EG-AUFZUG', to: 'EG-J-158C', kind: 'walk' },

  // Oberer Flur 158c <-> Flur 174 (direkte horizontale Verbindung ohne Umweg durch Treppe 173!)
  { from: 'EG-C-158B-S', to: 'EG-C-158C-W', kind: 'walk' },
  { from: 'EG-C-158C-W', to: 'EG-J-174', kind: 'walk' },
  // Treppenhaus 173 als sauberer Abzweig zwischen oberem und unterem 158c
  { from: 'EG-C-158C-W', to: 'EG-173', kind: 'walk' },
  { from: 'EG-J-158C', to: 'EG-173', kind: 'walk' },

  // Westgang (südlich 137) -> Passage 104 -> Atrium 183 & Westflur -> 182 / Westtreppe
  { from: 'EG-159a', to: 'EG-C-WEST-E', kind: 'walk' },
  { from: 'EG-C-WEST-E', to: 'EG-C-WEST-M', kind: 'walk' },
  { from: 'EG-C-WEST-M', to: 'EG-C-104', kind: 'walk' },
  { from: 'EG-C-104', to: 'EG-183', kind: 'walk' },
  { from: 'EG-183', to: 'EG-J-174', kind: 'walk' },
  { from: 'EG-183', to: 'EG-183-STAIRS', kind: 'walk' },
  { from: 'EG-C-WEST-M', to: 'EG-C-WEST-W', kind: 'walk' },
  { from: 'EG-C-WEST-W', to: 'EG-C-WEST-FLUR', kind: 'walk' },
  { from: 'EG-C-WEST-FLUR', to: 'EG-WEST-STAIRS', kind: 'walk' },
  { from: 'EG-C-WEST-FLUR', to: 'EG-182', kind: 'walk' },

  // Verbindungsflur Sporthalle (158c -> 158d -> 158e) & Ostflügel (158f)
  { from: 'EG-J-158C', to: 'EG-C-158D', kind: 'walk' },
  { from: 'EG-C-158D', to: 'EG-J-158E', kind: 'walk' },
  { from: 'EG-J-158E', to: 'EG-C-WC-GANG', kind: 'walk' },
  { from: 'EG-J-158E', to: 'EG-J-158F-M', kind: 'walk' },
  { from: 'EG-J-158F-M', to: 'EG-C-158F-N1', kind: 'walk' },
  { from: 'EG-C-158F-N1', to: 'EG-C-158F-N2', kind: 'walk' },
  { from: 'EG-J-158F-M', to: 'EG-C-158F-S1', kind: 'walk' },
  { from: 'EG-C-158F-S1', to: 'EG-C-158F-S1B', kind: 'walk' },
  { from: 'EG-C-158F-S1B', to: 'EG-C-158F-S2', kind: 'walk' },
  // Nord-Osttreppe 160b am Übergang 158f Mitte; Süd-Osttreppe 160a bei 158f Süd
  { from: 'EG-J-158F-M', to: 'EG-160b', kind: 'walk' },
  { from: 'EG-C-158F-S2', to: 'EG-160a', kind: 'walk' },

  // -------------------- EG RAUM-VERBINDUNGEN (nach echten Türöffnungen in APL156) --------------------
  { from: 'EG-C-158A-N', to: 'EG-123', kind: 'walk' },
  { from: 'EG-C-158A-N', to: 'EG-123a', kind: 'walk' },
  { from: 'EG-C-158A-N', to: 'EG-122', kind: 'walk' },
  { from: 'EG-C-158A-M', to: 'EG-124', kind: 'walk' },
  { from: 'EG-C-158A-M', to: 'EG-121', kind: 'walk' },
  { from: 'EG-J-158A-S', to: 'EG-119', kind: 'walk' },
  { from: 'EG-C-159A-E', to: 'EG-117', kind: 'walk' },
  { from: 'EG-C-159A-E', to: 'EG-118', kind: 'walk' },

  { from: 'EG-159a', to: 'EG-136', kind: 'walk' },
  { from: 'EG-159a', to: 'EG-135', kind: 'walk' },

  { from: 'EG-C-158B-N', to: 'EG-106', kind: 'walk' },
  { from: 'EG-C-158B-N', to: 'EG-108', kind: 'walk' },
  { from: 'EG-C-158B-N', to: 'EG-116', kind: 'walk' },
  { from: 'EG-C-158B-M', to: 'EG-105', kind: 'walk' },
  { from: 'EG-C-158B-M', to: 'EG-107a', kind: 'walk' },
  { from: 'EG-C-158B-M', to: 'EG-112', kind: 'walk' },
  { from: 'EG-C-158B-S', to: 'EG-107', kind: 'walk' },
  { from: 'EG-C-158B-S', to: 'EG-107a', kind: 'walk' },

  { from: 'EG-182', to: 'EG-179', kind: 'walk' },
  { from: 'EG-182', to: 'EG-178', kind: 'walk' },
  { from: 'EG-182', to: 'EG-180', kind: 'walk' },
  { from: 'EG-182', to: 'EG-181', kind: 'walk' },
  { from: 'EG-C-WEST-M', to: 'EG-137', kind: 'walk' },
  { from: 'EG-C-104', to: 'EG-101', kind: 'walk' },
  { from: 'EG-C-104', to: 'EG-102', kind: 'walk' },
  { from: 'EG-J-174', to: 'EG-177', kind: 'walk' },
  { from: 'EG-J-174', to: 'EG-176', kind: 'walk' },
  { from: 'EG-J-174', to: 'EG-175', kind: 'walk' },

  { from: 'EG-C-158C-W', to: 'EG-173a', kind: 'walk' },
  { from: 'EG-J-158C', to: 'EG-129', kind: 'walk' },
  { from: 'EG-C-158D', to: 'EG-128', kind: 'walk' },
  { from: 'EG-129', to: 'EG-128', kind: 'walk' },
  { from: 'EG-129', to: 'EG-134', kind: 'walk' },
  { from: 'EG-129', to: 'EG-133', kind: 'walk' },
  { from: 'EG-129', to: 'EG-132', kind: 'walk' },
  { from: 'EG-128', to: 'EG-131', kind: 'walk' },

  // WC-Block über zentralen WC-Vorraum (und 186 zusätzlich über 158f)
  { from: 'EG-C-WC-GANG', to: 'EG-184', kind: 'walk' },
  { from: 'EG-C-WC-GANG', to: 'EG-185', kind: 'walk' },
  { from: 'EG-C-WC-GANG', to: 'EG-187', kind: 'walk' },
  { from: 'EG-C-WC-GANG', to: 'EG-188', kind: 'walk' },
  { from: 'EG-C-WC-GANG', to: 'EG-186', kind: 'walk' },
  { from: 'EG-C-158F-N1', to: 'EG-186', kind: 'walk' },

  // Ostflügel-Räume entlang Flur 158f
  { from: 'EG-C-158F-N2', to: 'EG-198', kind: 'walk' },
  { from: 'EG-C-158F-N2', to: 'EG-197a', kind: 'walk' },
  { from: 'EG-C-158F-N1', to: 'EG-197', kind: 'walk' },
  { from: 'EG-J-158F-M', to: 'EG-196a', kind: 'walk' },
  { from: 'EG-J-158F-M', to: 'EG-196', kind: 'walk' },
  { from: 'EG-C-158F-S1', to: 'EG-189', kind: 'walk' },
  { from: 'EG-C-158F-S1', to: 'EG-189a', kind: 'walk' },
  { from: 'EG-C-158F-S1', to: 'EG-195', kind: 'walk' },
  { from: 'EG-C-158F-S1B', to: 'EG-190', kind: 'walk' },
  { from: 'EG-C-158F-S1B', to: 'EG-191', kind: 'walk' },
  { from: 'EG-C-158F-S1B', to: 'EG-192a', kind: 'walk' },
  { from: 'EG-C-158F-S1B', to: 'EG-194a', kind: 'walk' },
  { from: 'EG-C-158F-S2', to: 'EG-192', kind: 'walk' },
  { from: 'EG-C-158F-S2', to: 'EG-194', kind: 'walk' },
  { from: 'EG-C-158F-S2', to: 'EG-193a', kind: 'walk' },
  { from: 'EG-193a', to: 'EG-193', kind: 'walk' },
  { from: 'EG-C-158F-S2', to: 'EG-193', kind: 'walk' },

  // -------------------- OG FLUR-NETZWERK --------------------
  { from: 'OG-259', to: 'OG-C-259-E', kind: 'walk' },
  { from: 'OG-259', to: 'OG-257', kind: 'walk' },
  { from: 'OG-C-259-E', to: 'OG-J-258A-S', kind: 'walk' },
  { from: 'OG-J-258A-S', to: 'OG-C-258A-M', kind: 'walk' },
  { from: 'OG-C-258A-M', to: 'OG-C-258A-N', kind: 'walk' },

  { from: 'OG-259', to: 'OG-C-258B-N', kind: 'walk' },
  { from: 'OG-C-258B-N', to: 'OG-C-258B-S', kind: 'walk' },
  { from: 'OG-C-258B-S', to: 'OG-AUFZUG', kind: 'walk' },
  { from: 'OG-C-258B-S', to: 'OG-J-258F', kind: 'walk' },
  { from: 'OG-AUFZUG', to: 'OG-J-258F', kind: 'walk' },

  { from: 'OG-J-258F', to: 'OG-215a', kind: 'walk' },
  { from: 'OG-C-258B-S', to: 'OG-215a', kind: 'walk' },
  { from: 'OG-C-258B-S', to: 'OG-J-258C', kind: 'walk' },
  { from: 'OG-J-258C', to: 'OG-C-258D-S', kind: 'walk' },
  { from: 'OG-C-258D-S', to: 'OG-C-258D-M', kind: 'walk' },
  { from: 'OG-C-258D-M', to: 'OG-C-258E-S', kind: 'walk' },
  { from: 'OG-C-258E-S', to: 'OG-C-258E-N', kind: 'walk' },

  { from: 'OG-J-258F', to: 'OG-C-258F-E', kind: 'walk' },
  { from: 'OG-C-258F-E', to: 'OG-J-258I', kind: 'walk' },
  { from: 'OG-J-258I', to: 'OG-C-258H-M', kind: 'walk' },
  { from: 'OG-C-258H-M', to: 'OG-C-258H-N', kind: 'walk' },
  { from: 'OG-J-258I', to: 'OG-C-258I-M', kind: 'walk' },
  { from: 'OG-C-258I-M', to: 'OG-C-258J', kind: 'walk' },
  { from: 'OG-J-258I', to: 'OG-260b', kind: 'walk' },
  { from: 'OG-C-258J', to: 'OG-260a', kind: 'walk' },

  // -------------------- OG RAUM-VERBINDUNGEN --------------------
  { from: 'OG-C-258A-N', to: 'OG-213', kind: 'walk' },
  { from: 'OG-C-258A-N', to: 'OG-212', kind: 'walk' },
  { from: 'OG-C-258A-M', to: 'OG-214', kind: 'walk' },
  { from: 'OG-C-258A-M', to: 'OG-211', kind: 'walk' },
  { from: 'OG-J-258A-S', to: 'OG-210a', kind: 'walk' },
  { from: 'OG-C-259-E', to: 'OG-209', kind: 'walk' },
  { from: 'OG-C-259-E', to: 'OG-210b', kind: 'walk' },

  { from: 'OG-259', to: 'OG-202', kind: 'walk' },
  { from: 'OG-259', to: 'OG-203', kind: 'walk' },
  { from: 'OG-C-258B-N', to: 'OG-204', kind: 'walk' },
  { from: 'OG-C-258B-N', to: 'OG-208', kind: 'walk' },
  { from: 'OG-C-258B-S', to: 'OG-206', kind: 'walk' },
  { from: 'OG-C-258B-S', to: 'OG-207', kind: 'walk' },

  { from: 'OG-C-258E-N', to: 'OG-225', kind: 'walk' },
  { from: 'OG-C-258E-N', to: 'OG-224', kind: 'walk' },
  { from: 'OG-C-258E-N', to: 'OG-223', kind: 'walk' },
  { from: 'OG-C-258E-S', to: 'OG-222', kind: 'walk' },
  { from: 'OG-C-258E-S', to: 'OG-221', kind: 'walk' },
  { from: 'OG-C-258E-S', to: 'OG-220', kind: 'walk' },
  { from: 'OG-C-258D-M', to: 'OG-219', kind: 'walk' },
  { from: 'OG-C-258D-M', to: 'OG-218', kind: 'walk' },
  { from: 'OG-C-258D-M', to: 'OG-217', kind: 'walk' },
  { from: 'OG-C-258D-S', to: 'OG-216', kind: 'walk' },
  { from: 'OG-C-258D-S', to: 'OG-215', kind: 'walk' },

  { from: 'OG-C-258F-E', to: 'OG-227', kind: 'walk' },
  { from: 'OG-C-258F-E', to: 'OG-231', kind: 'walk' },
  { from: 'OG-C-258H-M', to: 'OG-230', kind: 'walk' },
  { from: 'OG-C-258H-M', to: 'OG-231', kind: 'walk' },
  { from: 'OG-C-258H-N', to: 'OG-243', kind: 'walk' },
  { from: 'OG-C-258H-N', to: 'OG-242', kind: 'walk' },
  { from: 'OG-C-258H-M', to: 'OG-241', kind: 'walk' },
  { from: 'OG-J-258I', to: 'OG-240', kind: 'walk' },
  { from: 'OG-J-258I', to: 'OG-239', kind: 'walk' },
  { from: 'OG-C-258I-M', to: 'OG-232', kind: 'walk' },
  { from: 'OG-C-258I-M', to: 'OG-233', kind: 'walk' },
  { from: 'OG-C-258I-M', to: 'OG-238', kind: 'walk' },
  { from: 'OG-C-258I-M', to: 'OG-237a', kind: 'walk' },
  { from: 'OG-C-258J', to: 'OG-234', kind: 'walk' },
  { from: 'OG-C-258J', to: 'OG-237', kind: 'walk' },
  { from: 'OG-C-258J', to: 'OG-236', kind: 'walk' },
  { from: 'OG-C-258J', to: 'OG-235a', kind: 'walk' },
  { from: 'OG-C-258J', to: 'OG-235', kind: 'walk' },

  // -------------------- DG FLUR- & RAUMVERBINDUNGEN --------------------
  { from: 'DG-357', to: 'DG-301', kind: 'walk' },
  { from: 'DG-357', to: 'DG-300', kind: 'walk' },

  // -------------------- VERTIKALE ÜBERGÄNGE (TREPPEN & AUFZUG) --------------------
  // Zentrale Treppe 157 <-> 257 <-> 357
  { from: 'EG-157', to: 'OG-257', kind: 'stairs', distanceMeters: 10 },
  { from: 'OG-257', to: 'DG-357', kind: 'stairs', distanceMeters: 10 },

  // Aufzug am Mitteltrakt-Übergang (EG 158b/158c <-> 1. OG 258b/258f)
  { from: 'EG-AUFZUG', to: 'OG-AUFZUG', kind: 'elevator', distanceMeters: 12 },

  // Osttreppen: 160b <-> 260b (Nord) & 160a <-> 260a (Süd)
  { from: 'EG-160b', to: 'OG-260b', kind: 'stairs', distanceMeters: 10 },
  { from: 'EG-160a', to: 'OG-260a', kind: 'stairs', distanceMeters: 10 },

  // West-Mitte Treppe 173 <-> 215a–c
  { from: 'EG-173', to: 'OG-215a', kind: 'stairs', distanceMeters: 10 },

  // Offene Atrium-Freitreppe (EG Atrium 183 <-> 1. OG Flur 258c)
  { from: 'EG-183-STAIRS', to: 'OG-J-258C', kind: 'stairs', distanceMeters: 10 },

  // Westtreppe (EG Westflur neben 178 <-> 1. OG Flur 258e Nord)
  { from: 'EG-WEST-STAIRS', to: 'OG-C-258E-N', kind: 'stairs', distanceMeters: 11 },
];

export const NODE_MAP: ReadonlyMap<string, NavNode> = new Map(
  NAV_NODES.map((n) => [n.id, n]),
);

export const QR_CHECKPOINTS: NavNode[] = NAV_NODES.filter((n) => Boolean(n.qrCode));

export const ROOM_NODES: NavNode[] = NAV_NODES.filter(
  (n) => n.kind === 'room' || n.kind === 'entrance' || Boolean(n.roomNumber),
);

export function findNodeByQrCode(rawCode: string): NavNode | undefined {
  const normalized = rawCode.trim().toUpperCase();
  return NAV_NODES.find(
    (n) =>
      n.qrCode?.toUpperCase() === normalized ||
      n.id.toUpperCase() === normalized,
  );
}

export function findNodeByRoomNumber(roomNumber: string): NavNode | undefined {
  const q = roomNumber.trim().toLowerCase();
  return NAV_NODES.find(
    (n) => n.roomNumber && n.roomNumber.toLowerCase() === q,
  );
}
