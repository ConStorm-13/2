import type { BazaarStand, FloorId, RoomShape } from '../types/navigation';

export type MapFilterId =
  | 'alle'
  | 'essen'
  | 'basteln'
  | 'buehne'
  | 'wc-info'
  | 'wege';

export interface MapFilterOption {
  id: MapFilterId;
  label: string;
  shortLabel: string;
}

export const MAP_FILTER_OPTIONS: MapFilterOption[] = [
  { id: 'alle', label: 'Alles zeigen', shortLabel: 'Alles' },
  { id: 'essen', label: 'Essen & Trinken', shortLabel: 'Essen' },
  { id: 'basteln', label: 'Basteln & Verkauf', shortLabel: 'Basteln' },
  { id: 'buehne', label: 'Bühne & Musik', shortLabel: 'Bühne' },
  { id: 'wc-info', label: 'WC & Info', shortLabel: 'WC & Info' },
  { id: 'wege', label: 'Aufzug & Treppen', shortLabel: 'Aufzug/Treppe' },
];

export interface ZoneBanner {
  id: string;
  floor: FloorId;
  label: string;
  x: number;
  y: number;
}

/**
 * Verständliche Bereichs-Überschriften für Besucher (Eltern & Kinder),
 * damit sie sich ohne Kenntnis der Schulflügel sofort orientieren können.
 */
export const FLOOR_ZONE_BANNERS: ZoneBanner[] = [
  // Erdgeschoss
  { id: 'z-eg-nord', floor: 'EG', label: 'NORDFLÜGEL', x: 518, y: 24 },
  { id: 'z-eg-west', floor: 'EG', label: 'WESTBAU', x: 92, y: 80 },
  { id: 'z-eg-atrium', floor: 'EG', label: 'ATRIUM & CAFÉ', x: 226, y: 174 },
  { id: 'z-eg-sport', floor: 'EG', label: 'SPORTHALLE', x: 471, y: 748 },
  { id: 'z-eg-ost', floor: 'EG', label: 'OSTFLÜGEL', x: 724, y: 304 },
  // 1. Obergeschoss
  { id: 'z-og-nord', floor: 'OG', label: 'NORDFLÜGEL (1. OG)', x: 518, y: 24 },
  { id: 'z-og-west', floor: 'OG', label: 'WESTFLÜGEL (1. OG)', x: 108, y: 40 },
  { id: 'z-og-ost', floor: 'OG', label: 'OSTFLÜGEL (1. OG)', x: 724, y: 304 },
  // Dachgeschoss
  { id: 'z-dg-main', floor: 'DG', label: 'DACHGESCHOSS (ÜBER HAUPTEINGANG)', x: 473, y: 162 },
];

const KEYWORD_SHORT_LABELS: Array<{ match: RegExp; shortLabel: string }> = [
  { match: /waffel|crepe|crêpe/i, shortLabel: 'Waffeln' },
  { match: /punsch|bratapfel|glühwein/i, shortLabel: 'Punsch' },
  { match: /lebkuchen|plätzchen|bäckerei|mandel/i, shortLabel: 'Lebkuchen' },
  { match: /kranz|kränze|floristik/i, shortLabel: 'Kränze' },
  { match: /flohmarkt|bücher|spielzeug/i, shortLabel: 'Flohmarkt' },
  { match: /tombola|\blos(?:bude|e|en)?\b/i, shortLabel: 'Tombola' },
  { match: /café|cafe|kaffee|\bkuchen|torte/i, shortLabel: 'Café' },
  { match: /bastel|stern|kerze/i, shortLabel: 'Basteln' },
  { match: /theater|märchen/i, shortLabel: 'Theater' },
  { match: /chor|bläser|bühne|konzert/i, shortLabel: 'Bühne' },
  { match: /stubenmusik|kammermusik|musik/i, shortLabel: 'Musik' },
  { match: /infopoint|erste hilfe|\binfo\b/i, shortLabel: 'Info' },
  { match: /sanitär|\bwc\b|toilette/i, shortLabel: 'WC' },
];

/**
 * Erzeugt ein kurzes, leicht lesbares Schlagwort für einen Basar-Stand auf der Karte
 * (z. B. "Belgische Waffeln & Zimtcrepes" -> "Waffeln"), damit Eltern & Kinder
 * Stände sofort erkennen ohne Raumnummern nachschlagen zu müssen.
 */
export function getFriendlyStandShortName(stand: BazaarStand): string {
  for (const rule of KEYWORD_SHORT_LABELS) {
    if (rule.match.test(stand.name)) {
      return rule.shortLabel;
    }
  }
  const firstWord = stand.name.trim().split(/[\s,&–-]+/)[0] ?? stand.name.trim();
  return firstWord.length > 10 ? `${firstWord.slice(0, 9)}…` : firstWord;
}

/**
 * Prüft, ob ein Raum auf der Karte zum gewählten Besucher-Filter passt.
 */
export function matchesMapFilter(
  room: RoomShape,
  stand: BazaarStand | undefined,
  filter: MapFilterId,
): boolean {
  if (filter === 'alle') return true;
  if (filter === 'essen') return stand?.category === 'essen';
  if (filter === 'basteln') return stand?.category === 'basteln';
  if (filter === 'buehne') return stand?.category === 'buehne';
  if (filter === 'wc-info') {
    return room.category === 'wc' || stand?.category === 'info';
  }
  if (filter === 'wege') {
    return (
      room.category === 'elevator' ||
      room.category === 'stairs' ||
      room.nodeId === 'EG-159a'
    );
  }
  return true;
}

/**
 * Gibt einen leicht verständlichen Untertitel für Räume ohne Stand zurück
 * (z. B. "Toiletten", "Barrierefreier Aufzug", "Treppe ins nächste Stockwerk").
 */
export function getFriendlyRoomSubtitle(
  room: RoomShape,
  stand?: BazaarStand,
): string {
  if (stand) return stand.name;
  if (room.nodeId === 'EG-159a') return 'Haupteingang & Treffpunkt';
  if (room.category === 'elevator') return 'Barrierefreier Aufzug (EG ↔ 1. OG)';
  if (room.category === 'stairs') return 'Treppe zum Stockwerkswechsel';
  if (room.category === 'wc') return 'Toiletten (WC)';
  if (room.category === 'sports') return 'Sporthalle';
  if (room.category === 'atrium') return 'Atrium / Innenhof';
  return `Klassenzimmer · ${room.wing}`;
}
