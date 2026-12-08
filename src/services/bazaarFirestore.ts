import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { INITIAL_STANDS } from '../data/stands';
import type { BazaarStand } from '../types/navigation';
import {
  isBootstrappedAdminEmail,
  toBazaarStand,
  validateAndSanitizeAdminInput,
  validateAndSanitizeBazaarMeta,
  validateAndSanitizeStand,
  type AdminAccount,
  type BazaarMeta,
  type StandPayloadInput,
} from './bazaarValidation';

const STANDS_COLLECTION = 'stands';
const ADMINS_COLLECTION = 'admins';
const META_COLLECTION = 'bazaarMeta';
const META_DOC_ID = 'config';

export const DEFAULT_BAZAAR_META: BazaarMeta = {
  eventTitle: 'Weihnachtsbasar am St.-Gotthard-Gymnasium',
  announcement: '',
  openingHours: '14:00 – 18:00 Uhr',
  published: false,
};

/**
 * Checks if the authenticated Google user has verified Admin permissions
 * (bootstrapped main admin email OR verified record in /admins/{uid}).
 */
export async function checkUserIsAdmin(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  if (isBootstrappedAdminEmail(user.email, user.emailVerified)) return true;

  const path = `${ADMINS_COLLECTION}/${user.uid}`;
  try {
    const snap = await getDoc(doc(db, ADMINS_COLLECTION, user.uid));
    return snap.exists() && snap.data()?.role === 'admin';
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

/**
 * Live listener for published bazaar stands (public visitor catalog).
 * Bounded by limit(100) for quota efficiency.
 */
export function subscribeStands(
  isAdmin: boolean,
  onData: (stands: BazaarStand[], hasCloudDocs: boolean) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const colRef = collection(db, STANDS_COLLECTION);
  const q = isAdmin
    ? query(colRef, limit(100))
    : query(colRef, where('published', '==', true), limit(100));

  return onSnapshot(
    q,
    (snapshot) => {
      const list: BazaarStand[] = [];
      snapshot.forEach((docSnap) => {
        const mapped = toBazaarStand(docSnap.data() as Record<string, unknown>, docSnap.id);
        if (mapped) list.push(mapped);
      });
      list.sort((a, b) => a.roomNumber.localeCompare(b.roomNumber, 'de', { numeric: true }));
      onData(list, !snapshot.empty);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, STANDS_COLLECTION);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

/**
 * Live listener for global bazaar announcement & opening hours (/bazaarMeta/config).
 */
export function subscribeBazaarMeta(
  onData: (meta: BazaarMeta | null) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = `${META_COLLECTION}/${META_DOC_ID}`;
  return onSnapshot(
    doc(db, META_COLLECTION, META_DOC_ID),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const d = snap.data();
      onData({
        eventTitle: typeof d.eventTitle === 'string' ? d.eventTitle : DEFAULT_BAZAAR_META.eventTitle,
        announcement: typeof d.announcement === 'string' ? d.announcement : '',
        openingHours: typeof d.openingHours === 'string' ? d.openingHours : '',
        published: Boolean(d.published),
        updatedBy: typeof d.updatedBy === 'string' ? d.updatedBy : undefined,
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

/**
 * Creates or updates a single stand in Firestore while preserving createdAt immutability.
 */
export async function saveStandToFirestore(
  input: StandPayloadInput,
  actorUid: string,
): Promise<{ standId?: string; error?: string }> {
  const validated = validateAndSanitizeStand(input);
  if (validated.error || !validated.payload) {
    return { error: validated.error ?? 'Ungültige Stand-Daten.' };
  }

  const p = validated.payload;
  const path = `${STANDS_COLLECTION}/${p.id}`;
  const docRef = doc(db, STANDS_COLLECTION, p.id);

  try {
    const existingSnap = await getDoc(docRef);
    if (existingSnap.exists()) {
      const updatePayload: Record<string, unknown> = {
        name: p.name,
        roomNumber: p.roomNumber,
        nodeId: p.nodeId,
        floor: p.floor,
        category: p.category,
        description: p.description,
        published: p.published,
        updatedBy: actorUid,
        updatedAt: serverTimestamp(),
        organizer: p.organizer ? p.organizer : deleteField(),
        schedule: p.schedule ? p.schedule : deleteField(),
        highlight: typeof p.highlight === 'boolean' ? p.highlight : deleteField(),
      };
      await updateDoc(docRef, updatePayload);
    } else {
      const createPayload: Record<string, unknown> = {
        id: p.id,
        name: p.name,
        roomNumber: p.roomNumber,
        nodeId: p.nodeId,
        floor: p.floor,
        category: p.category,
        description: p.description,
        published: p.published,
        updatedBy: actorUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (p.organizer) createPayload.organizer = p.organizer;
      if (p.schedule) createPayload.schedule = p.schedule;
      if (typeof p.highlight === 'boolean') createPayload.highlight = p.highlight;
      await setDoc(docRef, createPayload);
    }
    return { standId: p.id };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteStandFromFirestore(standId: string): Promise<void> {
  const path = `${STANDS_COLLECTION}/${standId}`;
  try {
    await deleteDoc(doc(db, STANDS_COLLECTION, standId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Explicit admin-triggered sync of multiple stands (e.g., JSON import or default seed).
 * Reads existing docs once to preserve createdAt immutability on existing IDs.
 */
export async function syncStandsBatchToFirestore(
  stands: BazaarStand[],
  actorUid: string,
): Promise<number> {
  const existingSnap = await getDocs(query(collection(db, STANDS_COLLECTION), limit(100)));
  const existingIds = new Set(existingSnap.docs.map((d) => d.id));

  const batch = writeBatch(db);
  let written = 0;

  for (const raw of stands.slice(0, 100)) {
    const res = validateAndSanitizeStand({
      id: raw.id,
      name: raw.name,
      nodeId: raw.nodeId,
      category: raw.category,
      description: raw.description,
      organizer: raw.organizer,
      schedule: raw.schedule,
      highlight: raw.highlight,
      published: raw.published ?? true,
    });
    if (!res.payload) continue;
    const p = res.payload;
    const ref = doc(db, STANDS_COLLECTION, p.id);

    if (existingIds.has(p.id)) {
      batch.update(ref, {
        name: p.name,
        roomNumber: p.roomNumber,
        nodeId: p.nodeId,
        floor: p.floor,
        category: p.category,
        description: p.description,
        published: p.published,
        organizer: p.organizer ? p.organizer : deleteField(),
        schedule: p.schedule ? p.schedule : deleteField(),
        highlight: typeof p.highlight === 'boolean' ? p.highlight : deleteField(),
        updatedBy: actorUid,
        updatedAt: serverTimestamp(),
      });
    } else {
      const createData: Record<string, unknown> = {
        id: p.id,
        name: p.name,
        roomNumber: p.roomNumber,
        nodeId: p.nodeId,
        floor: p.floor,
        category: p.category,
        description: p.description,
        published: p.published,
        updatedBy: actorUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (p.organizer) createData.organizer = p.organizer;
      if (p.schedule) createData.schedule = p.schedule;
      if (typeof p.highlight === 'boolean') createData.highlight = p.highlight;
      batch.set(ref, createData);
    }
    written++;
  }

  try {
    await batch.commit();
    return written;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, STANDS_COLLECTION);
  }
}

export async function seedInitialStandsToFirestore(actorUid: string): Promise<number> {
  return syncStandsBatchToFirestore(INITIAL_STANDS, actorUid);
}

/**
 * Updates global bazaar announcement banner & opening hours (/bazaarMeta/config).
 */
export async function saveBazaarMetaToFirestore(
  input: {
    eventTitle: string;
    announcement: string;
    openingHours: string;
    published: boolean;
  },
  actorUid: string,
): Promise<{ error?: string }> {
  const res = validateAndSanitizeBazaarMeta(input);
  if (res.error || !res.payload) {
    return { error: res.error ?? 'Ungültige Veranstaltungsdaten.' };
  }

  const path = `${META_COLLECTION}/${META_DOC_ID}`;
  try {
    await setDoc(doc(db, META_COLLECTION, META_DOC_ID), {
      eventTitle: res.payload.eventTitle,
      announcement: res.payload.announcement,
      openingHours: res.payload.openingHours,
      published: res.payload.published,
      updatedBy: actorUid,
      updatedAt: serverTimestamp(),
    });
    return {};
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Lists all authorized admins from /admins (Admin-only, bounded with limit(50)).
 */
export async function listAdminsFromFirestore(): Promise<AdminAccount[]> {
  try {
    const q = query(
      collection(db, ADMINS_COLLECTION),
      where('role', '==', 'admin'),
      limit(50),
    );
    const snap = await getDocs(q);
    const accounts: AdminAccount[] = [];
    snap.forEach((d) => {
      const data = d.data();
      if (typeof data.email === 'string' && typeof data.displayName === 'string') {
        accounts.push({
          uid: d.id,
          displayName: data.displayName,
          email: data.email,
          role: 'admin',
          addedBy: typeof data.addedBy === 'string' ? data.addedBy : '',
        });
      }
    });
    return accounts;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, ADMINS_COLLECTION);
  }
}

export async function addAdminToFirestore(
  input: { uid: string; displayName: string; email: string },
  actorUid: string,
): Promise<{ error?: string }> {
  const res = validateAndSanitizeAdminInput(input);
  if (res.error || !res.payload) {
    return { error: res.error ?? 'Ungültige Admin-Daten.' };
  }

  const p = res.payload;
  const path = `${ADMINS_COLLECTION}/${p.uid}`;
  try {
    await setDoc(doc(db, ADMINS_COLLECTION, p.uid), {
      uid: p.uid,
      displayName: p.displayName,
      email: p.email,
      role: 'admin',
      addedBy: actorUid,
      createdAt: serverTimestamp(),
    });
    return {};
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeAdminFromFirestore(targetUid: string): Promise<void> {
  const path = `${ADMINS_COLLECTION}/${targetUid}`;
  try {
    await deleteDoc(doc(db, ADMINS_COLLECTION, targetUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
