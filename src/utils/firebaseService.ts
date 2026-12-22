import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from '../firebase';
import {
  ComponentStatus,
  RecordDraft,
  RemovedPartRecord,
  UserAccount,
  UserRole,
} from '../types';
import {
  DEMO_ACCOUNTS,
  createRecordId,
  createSalt,
  hashPassword,
} from './storage';

const PARTS_COLLECTION = 'parts';
const USERS_COLLECTION = 'appUsers';
const QUERY_LIMIT = 200;

export const FIELD_LIMITS = {
  id: 64,
  uid: 80,
  ac: 120,
  ata: 120,
  name: 160,
  pn: 100,
  sn: 100,
  remover: 120,
  lic: 60,
  wo: 80,
  reason: 1000,
  salt: 64,
  hash: 128,
} as const;

const SAMPLE_SEED_DRAFTS: RecordDraft[] = [
  {
    date: '2026-12-18',
    ac: 'HS-ABC / A320-214',
    ata: 'ATA 32-41 / LH MLG',
    name: 'Main Wheel Assembly',
    pn: '3-1531-1',
    sn: 'MW-88412',
    status: 'Unserviceable',
    remover: 'Somchai K.',
    lic: 'AMT-0482',
    wo: 'WO-2612-041',
    reason: 'Tread worn past 1.5 mm service limit during turnaround inspection.',
  },
  {
    date: '2026-12-15',
    ac: 'HS-TXP / B737-800',
    ata: 'ATA 24-21 / ENG #1',
    name: 'Integrated Drive Generator',
    pn: '739518E',
    sn: 'IDG-19204',
    status: 'Quarantine',
    remover: 'Nattapong P.',
    lic: 'AMT-0915',
    wo: 'WO-2612-029',
    reason: 'Low oil pressure caution on descent; held pending bench teardown.',
  },
  {
    date: '2026-12-10',
    ac: 'HS-KMT / A321neo',
    ata: 'ATA 34-43 / Avionics Bay',
    name: 'Weather Radar Transceiver',
    pn: '822-1710-001',
    sn: 'WRT-55320',
    status: 'Serviceable',
    remover: 'Wichai T.',
    lic: 'B2-1104',
    wo: 'WO-2612-014',
    reason: 'Removed for scheduled software mod upgrade; passed bench test.',
  },
  {
    date: '2026-12-04',
    ac: 'HS-BKK / ATR 72-600',
    ata: 'ATA 29-11 / RH Nacelle',
    name: 'DC Hydraulic Pump',
    pn: '65352002',
    sn: 'HP-40877',
    status: 'Unserviceable',
    remover: 'Pimchanok S.',
    lic: 'AMT-0728',
    wo: 'WO-2612-003',
    reason: 'Minor shaft seal seepage observed during C-check leak inspection.',
  },
];

function clip(value: string, max: number): string {
  return value.trim().slice(0, max);
}

export function toUserDocId(username: string): string {
  const normalized = username.trim().toLowerCase();
  const bytes = new TextEncoder().encode(normalized);
  let hex = '';
  for (const byte of bytes) {
    hex += byte.toString(16).padStart(2, '0');
  }
  return `u_${hex}`.slice(0, 128);
}

function mapDocToPart(docId: string, data: Record<string, unknown>): RemovedPartRecord {
  const rawStatus = String(data.status ?? 'Serviceable');
  const status: ComponentStatus =
    rawStatus === 'Unserviceable' || rawStatus === 'Quarantine'
      ? rawStatus
      : 'Serviceable';

  return {
    id: String(data.id ?? docId),
    uid: String(data.uid ?? ''),
    date: String(data.date ?? ''),
    ac: String(data.ac ?? ''),
    ata: String(data.ata ?? ''),
    name: String(data.name ?? ''),
    pn: String(data.pn ?? ''),
    sn: String(data.sn ?? ''),
    status,
    remover: String(data.remover ?? ''),
    lic: String(data.lic ?? ''),
    wo: String(data.wo ?? ''),
    reason: String(data.reason ?? ''),
  };
}

function mapDocToUser(data: Record<string, unknown>): UserAccount {
  return {
    name: String(data.name ?? ''),
    role: data.role === 'admin' ? 'admin' : 'user',
    salt: String(data.salt ?? ''),
    hash: String(data.hash ?? ''),
  };
}

export async function loadOrSeedAppUsers(): Promise<UserAccount[]> {
  try {
    const q = query(collection(db, USERS_COLLECTION), limit(100));
    const snap = await getDocs(q);

    if (!snap.empty) {
      return snap.docs
        .map((d) => mapDocToUser(d.data() as Record<string, unknown>))
        .filter((u) => u.name.length > 0)
        .sort((a, b) => a.name.localeCompare(b.name));
    }

    const seeded: UserAccount[] = [];
    const batch = writeBatch(db);
    for (const acct of DEMO_ACCOUNTS) {
      const salt = createSalt();
      const hash = await hashPassword(acct.password, salt);
      const userObj: UserAccount = {
        name: acct.name,
        role: acct.role,
        salt,
        hash,
      };
      seeded.push(userObj);
      batch.set(doc(db, USERS_COLLECTION, toUserDocId(acct.name)), {
        name: userObj.name,
        role: userObj.role,
        salt: userObj.salt,
        hash: userObj.hash,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return seeded.sort((a, b) => a.name.localeCompare(b.name));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, USERS_COLLECTION);
  }
}

export async function upsertAppUser(
  user: UserAccount,
  isExisting: boolean
): Promise<void> {
  const docId = toUserDocId(user.name);
  const docRef = doc(db, USERS_COLLECTION, docId);
  try {
    if (isExisting) {
      await updateDoc(docRef, {
        role: user.role,
        salt: clip(user.salt, FIELD_LIMITS.salt),
        hash: clip(user.hash, FIELD_LIMITS.hash),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(docRef, {
        name: clip(user.name, FIELD_LIMITS.uid),
        role: user.role,
        salt: clip(user.salt, FIELD_LIMITS.salt),
        hash: clip(user.hash, FIELD_LIMITS.hash),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(
      error,
      isExisting ? OperationType.UPDATE : OperationType.CREATE,
      `${USERS_COLLECTION}/${docId}`
    );
  }
}

export async function deleteAppUser(username: string): Promise<void> {
  const docId = toUserDocId(username);
  try {
    await deleteDoc(doc(db, USERS_COLLECTION, docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${USERS_COLLECTION}/${docId}`);
  }
}

export function subscribeParts(
  onRecords: (records: RemovedPartRecord[]) => void,
  onError: (error: unknown) => void
): () => void {
  const partsQuery = query(collection(db, PARTS_COLLECTION), limit(QUERY_LIMIT));

  return onSnapshot(
    partsQuery,
    (snapshot) => {
      const list = snapshot.docs.map((snap) =>
        mapDocToPart(snap.id, snap.data() as Record<string, unknown>)
      );
      onRecords(list);
    },
    (error) => {
      onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, PARTS_COLLECTION);
      } catch {
        // Logged as structured JSON by handleFirestoreError
      }
    }
  );
}

export async function createPartRecord(
  creatorUsername: string,
  draft: RecordDraft
): Promise<RemovedPartRecord> {
  const id = createRecordId().slice(0, FIELD_LIMITS.id);
  const payload = {
    id,
    uid: clip(creatorUsername, FIELD_LIMITS.uid),
    date: draft.date.trim(),
    ac: clip(draft.ac, FIELD_LIMITS.ac),
    ata: clip(draft.ata, FIELD_LIMITS.ata),
    name: clip(draft.name, FIELD_LIMITS.name),
    pn: clip(draft.pn, FIELD_LIMITS.pn),
    sn: clip(draft.sn, FIELD_LIMITS.sn),
    status: draft.status,
    remover: clip(draft.remover, FIELD_LIMITS.remover),
    lic: clip(draft.lic, FIELD_LIMITS.lic),
    wo: clip(draft.wo, FIELD_LIMITS.wo),
    reason: clip(draft.reason, FIELD_LIMITS.reason),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, PARTS_COLLECTION, id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${PARTS_COLLECTION}/${id}`);
  }

  return {
    id,
    uid: payload.uid,
    date: payload.date,
    ac: payload.ac,
    ata: payload.ata,
    name: payload.name,
    pn: payload.pn,
    sn: payload.sn,
    status: payload.status,
    remover: payload.remover,
    lic: payload.lic,
    wo: payload.wo,
    reason: payload.reason,
  };
}

export async function updatePartRecord(
  id: string,
  draft: RecordDraft
): Promise<void> {
  try {
    await updateDoc(doc(db, PARTS_COLLECTION, id), {
      date: draft.date.trim(),
      ac: clip(draft.ac, FIELD_LIMITS.ac),
      ata: clip(draft.ata, FIELD_LIMITS.ata),
      name: clip(draft.name, FIELD_LIMITS.name),
      pn: clip(draft.pn, FIELD_LIMITS.pn),
      sn: clip(draft.sn, FIELD_LIMITS.sn),
      status: draft.status,
      remover: clip(draft.remover, FIELD_LIMITS.remover),
      lic: clip(draft.lic, FIELD_LIMITS.lic),
      wo: clip(draft.wo, FIELD_LIMITS.wo),
      reason: clip(draft.reason, FIELD_LIMITS.reason),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${PARTS_COLLECTION}/${id}`);
  }
}

export async function deletePartRecord(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, PARTS_COLLECTION, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${PARTS_COLLECTION}/${id}`);
  }
}

export async function seedSampleParts(creatorUsername: string): Promise<number> {
  const batch = writeBatch(db);
  SAMPLE_SEED_DRAFTS.forEach((draft, idx) => {
    const id = `p-seed-${1001 + idx}`;
    batch.set(doc(db, PARTS_COLLECTION, id), {
      id,
      uid: clip(creatorUsername, FIELD_LIMITS.uid),
      ...draft,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, PARTS_COLLECTION);
  }
  return SAMPLE_SEED_DRAFTS.length;
}

export async function importBackupToFirestore(
  currentUsername: string,
  existingPartIds: Set<string>,
  existingUsers: UserAccount[],
  parts: RemovedPartRecord[],
  users: UserAccount[]
): Promise<{ addedParts: number; addedUsers: number }> {
  const validParts = parts.filter((item) => {
    if (!item || typeof item !== 'object') return false;
    const rawId = String(item.id ?? '').trim();
    if (!rawId || !/^[a-zA-Z0-9_-]{1,64}$/.test(rawId)) return false;
    if (existingPartIds.has(rawId)) return false;
    if (!item.date || !/^\d{4}-\d{2}-\d{2}$/.test(item.date.trim())) return false;
    if (!item.ac?.trim() || !item.name?.trim() || !item.pn?.trim() || !item.sn?.trim()) {
      return false;
    }
    return true;
  });

  const existingNames = new Set(existingUsers.map((u) => u.name.toLowerCase()));
  const validUsers = users.filter((u) => {
    if (!u || typeof u !== 'object') return false;
    const name = String(u.name ?? '').trim();
    if (!name || existingNames.has(name.toLowerCase())) return false;
    if (!u.salt || !u.hash) return false;
    existingNames.add(name.toLowerCase());
    return true;
  });

  let addedParts = 0;
  const CHUNK_SIZE = 400;
  for (let i = 0; i < validParts.length; i += CHUNK_SIZE) {
    const slice = validParts.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);
    for (const item of slice) {
      const id = String(item.id).trim().slice(0, FIELD_LIMITS.id);
      const status: ComponentStatus =
        item.status === 'Unserviceable' || item.status === 'Quarantine'
          ? item.status
          : 'Serviceable';
      batch.set(doc(db, PARTS_COLLECTION, id), {
        id,
        uid: clip(item.uid || currentUsername, FIELD_LIMITS.uid),
        date: item.date.trim(),
        ac: clip(item.ac, FIELD_LIMITS.ac),
        ata: clip(item.ata ?? '', FIELD_LIMITS.ata),
        name: clip(item.name, FIELD_LIMITS.name),
        pn: clip(item.pn, FIELD_LIMITS.pn),
        sn: clip(item.sn, FIELD_LIMITS.sn),
        status,
        remover: clip(item.remover ?? '', FIELD_LIMITS.remover),
        lic: clip(item.lic ?? '', FIELD_LIMITS.lic),
        wo: clip(item.wo ?? '', FIELD_LIMITS.wo),
        reason: clip(item.reason ?? '', FIELD_LIMITS.reason),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      existingPartIds.add(id);
      addedParts += 1;
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, PARTS_COLLECTION);
    }
  }

  let addedUsers = 0;
  if (validUsers.length > 0) {
    const batch = writeBatch(db);
    for (const u of validUsers) {
      const role: UserRole = u.role === 'admin' ? 'admin' : 'user';
      batch.set(doc(db, USERS_COLLECTION, toUserDocId(u.name)), {
        name: clip(u.name, FIELD_LIMITS.uid),
        role,
        salt: clip(u.salt, FIELD_LIMITS.salt),
        hash: clip(u.hash, FIELD_LIMITS.hash),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      addedUsers += 1;
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, USERS_COLLECTION);
    }
  }

  return { addedParts, addedUsers };
}
