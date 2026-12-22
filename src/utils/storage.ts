import { RemovedPartRecord, UserAccount } from '../types';

export const STORAGE_KEYS = {
  users: 'acUsers',
  parts: 'acRemovedParts',
  session: 'acSess',
  adminPwFlag: 'acAdminPw',
  theme: 'acTheme',
  seeded: 'acSampleSeededV1',
} as const;

export const DEMO_ACCOUNTS: ReadonlyArray<{
  name: string;
  role: 'admin' | 'user';
  password: string;
}> = [
  { name: 'admin', role: 'admin', password: 'Admin#2026' },
  { name: 'user', role: 'user', password: 'User#2026' },
  { name: 'kmutnb@test', role: 'admin', password: 'kmutnb@test' },
];

const SAMPLE_RECORDS: RemovedPartRecord[] = [
  {
    id: 'p-seed-1001',
    uid: 'admin',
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
    id: 'p-seed-1002',
    uid: 'user',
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
    id: 'p-seed-1003',
    uid: 'admin',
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
    id: 'p-seed-1004',
    uid: 'user',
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

export function readStorageJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeStorageJson<T>(key: string, value: T): boolean {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    if (window.localStorage.getItem(key) === null) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function testLocalStorageWritable(): boolean {
  try {
    const key = 'acStorageProbe';
    window.localStorage.setItem(key, '1');
    const ok = window.localStorage.getItem(key) === '1';
    window.localStorage.removeItem(key);
    return ok;
  } catch {
    return false;
  }
}

export function readSessionUser(): string | null {
  try {
    return window.sessionStorage.getItem(STORAGE_KEYS.session);
  } catch {
    return null;
  }
}

export function writeSessionUser(username: string | null): void {
  try {
    if (username === null) {
      window.sessionStorage.removeItem(STORAGE_KEYS.session);
    } else {
      window.sessionStorage.setItem(STORAGE_KEYS.session, username);
    }
  } catch {
    // Ignore storage block errors
  }
}

export async function hashPassword(password: string, salt: string): Promise<string> {
  const input = `${salt}:${password}`;
  try {
    const data = new TextEncoder().encode(input);
    const buffer = await window.crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(buffer))
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join('');
  } catch {
    let hash = 5381;
    for (let i = 0; i < input.length; i += 1) {
      hash = ((hash << 5) + hash + input.charCodeAt(i)) | 0;
    }
    return `f${hash}`;
  }
}

export function createSalt(): string {
  try {
    const bytes = new Uint8Array(12);
    window.crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(36)).join('').slice(0, 16);
  } catch {
    return Math.random().toString(36).slice(2, 14);
  }
}

export function createRecordId(): string {
  return `p${Date.now()}${Math.random().toString(36).slice(2, 6)}`;
}

export async function initializeLocalAccountsAndData(): Promise<{
  users: UserAccount[];
  parts: RemovedPartRecord[];
  storageOk: boolean;
}> {
  try {
    window.navigator.storage?.persist?.();
  } catch {
    // Ignore unsupported StorageManager API
  }

  let storageOk = testLocalStorageWritable();
  const users = readStorageJson<UserAccount[]>(STORAGE_KEYS.users, []);
  let parts = readStorageJson<RemovedPartRecord[]>(STORAGE_KEYS.parts, []);

  if (users.length === 0) {
    for (const acct of DEMO_ACCOUNTS.slice(0, 2)) {
      const salt = createSalt();
      users.push({
        name: acct.name,
        role: acct.role,
        salt,
        hash: await hashPassword(acct.password, salt),
      });
    }
    if (!writeStorageJson(STORAGE_KEYS.users, users)) {
      storageOk = false;
    }
  }

  const flag = readStorageJson<string>(STORAGE_KEYS.adminPwFlag, '');
  if (flag !== 'v3') {
    const existingAdmin = users.find((u) => u.name === 'admin');
    if (flag === 'kmutnb-1') {
      const salt = createSalt();
      const hash = await hashPassword('Admin#2026', salt);
      if (existingAdmin) {
        existingAdmin.role = 'admin';
        existingAdmin.salt = salt;
        existingAdmin.hash = hash;
      } else {
        users.push({ name: 'admin', role: 'admin', salt, hash });
      }
    }
    if (!users.some((u) => u.name === 'kmutnb@test')) {
      const salt = createSalt();
      users.push({
        name: 'kmutnb@test',
        role: 'admin',
        salt,
        hash: await hashPassword('kmutnb@test', salt),
      });
    }
    if (writeStorageJson(STORAGE_KEYS.users, users)) {
      writeStorageJson(STORAGE_KEYS.adminPwFlag, 'v3');
    } else {
      storageOk = false;
    }
  }

  const alreadySeeded = readStorageJson<boolean>(STORAGE_KEYS.seeded, false);
  if (!alreadySeeded && parts.length === 0) {
    parts = [...SAMPLE_RECORDS];
    if (writeStorageJson(STORAGE_KEYS.parts, parts)) {
      writeStorageJson(STORAGE_KEYS.seeded, true);
    } else {
      storageOk = false;
    }
  }

  return { users, parts, storageOk };
}

export function triggerFileDownload(
  filename: string,
  content: string,
  mimeType: string
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
