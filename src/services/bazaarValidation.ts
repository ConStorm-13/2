import { NODE_MAP } from '../data/buildingGraph';
import type { BazaarStand, FloorId, StandCategory } from '../types/navigation';

/**
 * Verbatim synced with firebase-blueprint.json & firestore.rules.
 * Guarantees every outgoing Firestore payload respects schema bounds and patterns.
 */
export const BLUEPRINT_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  EMAIL_PATTERN: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  STAND_ID_MAX: 64,
  STAND_NAME_MAX: 120,
  ROOM_NUMBER_MAX: 24,
  NODE_ID_MAX: 48,
  DESCRIPTION_MAX: 400,
  ORGANIZER_MAX: 80,
  SCHEDULE_MAX: 80,
  ADMIN_UID_MAX: 128,
  ADMIN_NAME_MAX: 80,
  ADMIN_EMAIL_MAX: 120,
  META_TITLE_MAX: 100,
  META_ANNOUNCEMENT_MAX: 240,
  META_HOURS_MAX: 80,
} as const;

export const BOOTSTRAPPED_ADMIN_EMAIL = 'eidconstantin12@gmail.com';

export const ALLOWED_FLOORS: readonly FloorId[] = ['EG', 'OG', 'DG'];
export const ALLOWED_CATEGORIES: readonly StandCategory[] = ['essen', 'basteln', 'buehne', 'info'];

export interface BazaarMeta {
  eventTitle: string;
  announcement: string;
  openingHours: string;
  published: boolean;
  updatedBy?: string;
}

export interface AdminAccount {
  uid: string;
  displayName: string;
  email: string;
  role: 'admin';
  addedBy: string;
}

export interface StandPayloadInput {
  id?: string;
  name: string;
  nodeId: string;
  category: StandCategory;
  description: string;
  organizer?: string;
  schedule?: string;
  highlight?: boolean;
  published?: boolean;
}

export interface SanitizedStandPayload {
  id: string;
  name: string;
  roomNumber: string;
  nodeId: string;
  floor: FloorId;
  category: StandCategory;
  description: string;
  published: boolean;
  organizer?: string;
  schedule?: string;
  highlight?: boolean;
}

export function sanitizeStandId(rawId?: string): string {
  const cleaned = (rawId ?? '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, BLUEPRINT_LIMITS.STAND_ID_MAX);
  return cleaned || `stand-${Date.now()}`;
}

export function validateAndSanitizeStand(
  input: StandPayloadInput,
): { payload?: SanitizedStandPayload; error?: string } {
  const name = input.name.trim().slice(0, BLUEPRINT_LIMITS.STAND_NAME_MAX);
  if (!name) {
    return { error: 'Bitte einen Standnamen eingeben.' };
  }

  const nodeId = input.nodeId.trim();
  if (
    !nodeId ||
    nodeId.length > BLUEPRINT_LIMITS.NODE_ID_MAX ||
    !BLUEPRINT_LIMITS.ID_PATTERN.test(nodeId)
  ) {
    return { error: 'Ungültige Raum-ID.' };
  }

  const node = NODE_MAP.get(nodeId);
  if (!node) {
    return { error: `Raum „${nodeId}“ existiert nicht im Gebäudeplan.` };
  }

  if (!ALLOWED_CATEGORIES.includes(input.category)) {
    return { error: 'Ungültige Kategorie ausgewählt.' };
  }

  const id = sanitizeStandId(input.id);
  if (!BLUEPRINT_LIMITS.ID_PATTERN.test(id) || id.length > BLUEPRINT_LIMITS.STAND_ID_MAX) {
    return { error: 'Ungültige Stand-ID.' };
  }

  const description = (
    input.description.trim() || 'Weihnachtsbasar-Stand am St.-Gotthard-Gymnasium'
  ).slice(0, BLUEPRINT_LIMITS.DESCRIPTION_MAX);

  const roomNumber = (node.roomNumber ?? node.id)
    .trim()
    .slice(0, BLUEPRINT_LIMITS.ROOM_NUMBER_MAX);

  const payload: SanitizedStandPayload = {
    id,
    name,
    roomNumber,
    nodeId: node.id,
    floor: node.floor,
    category: input.category,
    description,
    published: input.published ?? true,
  };

  const organizer = input.organizer?.trim().slice(0, BLUEPRINT_LIMITS.ORGANIZER_MAX);
  if (organizer) payload.organizer = organizer;

  const schedule = input.schedule?.trim().slice(0, BLUEPRINT_LIMITS.SCHEDULE_MAX);
  if (schedule) payload.schedule = schedule;

  if (typeof input.highlight === 'boolean') {
    payload.highlight = input.highlight;
  }

  return { payload };
}

export function validateAndSanitizeAdminInput(input: {
  uid: string;
  displayName: string;
  email: string;
}): { payload?: { uid: string; displayName: string; email: string; role: 'admin' }; error?: string } {
  const uid = input.uid.trim();
  if (
    !uid ||
    uid.length > BLUEPRINT_LIMITS.ADMIN_UID_MAX ||
    !BLUEPRINT_LIMITS.ID_PATTERN.test(uid)
  ) {
    return { error: 'Ungültige Firebase-UID (nur Buchstaben, Ziffern, _ und - erlaubt).' };
  }

  const displayName = input.displayName.trim().slice(0, BLUEPRINT_LIMITS.ADMIN_NAME_MAX);
  if (!displayName) {
    return { error: 'Bitte einen Namen für den Administrator angeben.' };
  }

  const email = input.email.trim().toLowerCase();
  if (
    email.length < 3 ||
    email.length > BLUEPRINT_LIMITS.ADMIN_EMAIL_MAX ||
    !BLUEPRINT_LIMITS.EMAIL_PATTERN.test(email)
  ) {
    return { error: 'Bitte eine gültige E-Mail-Adresse eingeben.' };
  }

  return {
    payload: {
      uid,
      displayName,
      email,
      role: 'admin',
    },
  };
}

export function validateAndSanitizeBazaarMeta(input: {
  eventTitle: string;
  announcement: string;
  openingHours: string;
  published: boolean;
}): { payload?: BazaarMeta; error?: string } {
  const eventTitle = input.eventTitle.trim().slice(0, BLUEPRINT_LIMITS.META_TITLE_MAX);
  if (!eventTitle) {
    return { error: 'Bitte einen Veranstaltungstitel angeben.' };
  }
  const announcement = input.announcement.trim().slice(0, BLUEPRINT_LIMITS.META_ANNOUNCEMENT_MAX);
  const openingHours = input.openingHours.trim().slice(0, BLUEPRINT_LIMITS.META_HOURS_MAX);

  return {
    payload: {
      eventTitle,
      announcement,
      openingHours,
      published: Boolean(input.published),
    },
  };
}

export function isBootstrappedAdminEmail(email?: string | null, emailVerified?: boolean): boolean {
  return Boolean(
    emailVerified === true &&
      email &&
      email.trim().toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase(),
  );
}

export function toBazaarStand(docData: Record<string, unknown>, fallbackId: string): BazaarStand | null {
  const id = typeof docData.id === 'string' && docData.id ? docData.id : fallbackId;
  const name = typeof docData.name === 'string' ? docData.name : '';
  const nodeId = typeof docData.nodeId === 'string' ? docData.nodeId : '';
  const node = NODE_MAP.get(nodeId);
  const category = docData.category as StandCategory;
  if (!name || !node || !ALLOWED_CATEGORIES.includes(category)) return null;

  return {
    id,
    name,
    roomNumber:
      typeof docData.roomNumber === 'string' && docData.roomNumber
        ? docData.roomNumber
        : node.roomNumber ?? node.id,
    nodeId: node.id,
    floor: node.floor,
    category,
    description:
      typeof docData.description === 'string' && docData.description
        ? docData.description
        : 'Weihnachtsbasar-Stand am St.-Gotthard-Gymnasium',
    organizer: typeof docData.organizer === 'string' ? docData.organizer : undefined,
    schedule: typeof docData.schedule === 'string' ? docData.schedule : undefined,
    highlight: typeof docData.highlight === 'boolean' ? docData.highlight : undefined,
    published: typeof docData.published === 'boolean' ? docData.published : true,
  };
}
