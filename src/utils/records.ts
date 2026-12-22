import {
  BackupPayload,
  ColumnFilterState,
  ComponentStatus,
  DateRangeFilter,
  RecordDraft,
  RemovedPartRecord,
  TABLE_COLUMNS,
  UserAccount,
  UserRole,
} from '../types';

export function isAdmin(user: UserAccount | null): boolean {
  return Boolean(user && user.role === 'admin');
}

export function canManageRecord(
  user: UserAccount | null,
  record: RemovedPartRecord
): boolean {
  if (!user) return false;
  return user.role === 'admin' || record.uid === user.name;
}

export function canManageRecordByUid(
  user: { uid: string; role: UserRole } | null,
  record: RemovedPartRecord
): boolean {
  if (!user) return false;
  if (user.role === 'admin') return true;
  if (record.ownerUid) return record.ownerUid === user.uid;
  return false;
}

export function createEmptyDraft(defaultDate?: string): RecordDraft {
  return {
    date: defaultDate ?? new Date().toISOString().slice(0, 10),
    ac: '',
    ata: '',
    name: '',
    pn: '',
    sn: '',
    status: 'Serviceable',
    remover: '',
    lic: '',
    wo: '',
    reason: '',
  };
}

export function trimDraft(draft: RecordDraft): RecordDraft {
  return {
    date: draft.date.trim(),
    ac: draft.ac.trim(),
    ata: draft.ata.trim(),
    name: draft.name.trim(),
    pn: draft.pn.trim(),
    sn: draft.sn.trim(),
    status: draft.status,
    remover: draft.remover.trim(),
    lic: draft.lic.trim(),
    wo: draft.wo.trim(),
    reason: draft.reason.trim(),
  };
}

export function validateRecordDraft(draft: RecordDraft): string | null {
  const cleaned = trimDraft(draft);
  if (!cleaned.date || !cleaned.ac || !cleaned.name || !cleaned.pn || !cleaned.sn) {
    return 'Please fill in all fields marked *';
  }
  if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(cleaned.date)) {
    return 'Removal Date must use YYYY-MM-DD format';
  }
  if (cleaned.ac.length > 120) return 'Aircraft Reg. / Type must be 120 characters or fewer';
  if (cleaned.ata.length > 120) return 'Position (ATA / Station) must be 120 characters or fewer';
  if (cleaned.name.length > 160) return 'Part Name must be 160 characters or fewer';
  if (cleaned.pn.length > 100) return 'Part Number (P/N) must be 100 characters or fewer';
  if (cleaned.sn.length > 100) return 'Serial Number (S/N) must be 100 characters or fewer';
  if (cleaned.remover.length > 120) return 'Removed By must be 120 characters or fewer';
  if (cleaned.lic.length > 60) return 'Licence No. must be 60 characters or fewer';
  if (cleaned.wo.length > 80) return 'Tag / Work Order must be 80 characters or fewer';
  if (cleaned.reason.length > 1000) return 'Remark must be 1,000 characters or fewer';
  return null;
}

export function validateCredentials(
  username: string,
  password: string
): string | null {
  if (!username.trim() || password.length < 6) {
    return 'Enter a username and a password of at least 6 characters';
  }
  return null;
}

export function canUpdateUserRole(
  currentUser: UserAccount,
  existingUser: UserAccount | undefined,
  nextRole: UserRole
): string | null {
  if (existingUser && existingUser.name === currentUser.name && nextRole !== 'admin') {
    return 'You cannot remove your own admin role';
  }
  return null;
}

export function filterAndSortRecords(
  records: RemovedPartRecord[],
  dateRange: DateRangeFilter,
  filters: ColumnFilterState
): RemovedPartRecord[] {
  return records
    .filter((record) => {
      if (dateRange.from && record.date < dateRange.from) return false;
      if (dateRange.to && record.date > dateRange.to) return false;

      return TABLE_COLUMNS.every((col) => {
        const rawFilter = filters[col.key];
        if (!rawFilter) return true;
        const needle = rawFilter.toLowerCase();
        if (col.key === 'status') {
          return record.status.toLowerCase() === needle;
        }
        return col.getValue(record).toLowerCase().includes(needle);
      });
    })
    .sort((a, b) => {
      if (a.date < b.date) return 1;
      if (a.date > b.date) return -1;
      return a.id.localeCompare(b.id);
    });
}

export function countByStatus(
  records: RemovedPartRecord[]
): Record<ComponentStatus, number> {
  const counts: Record<ComponentStatus, number> = {
    Serviceable: 0,
    Unserviceable: 0,
    Quarantine: 0,
  };
  for (const record of records) {
    if (record.status in counts) {
      counts[record.status] += 1;
    }
  }
  return counts;
}

export function escapeCsvCell(value: string | number): string {
  return `"${String(value).replace(/"/g, '""')}"`;
}

export function buildCsvContent(records: RemovedPartRecord[]): string {
  const header = ['No.', ...TABLE_COLUMNS.map((c) => c.label)]
    .map(escapeCsvCell)
    .join(',');

  const rows = records.map((record, index) =>
    [index + 1, ...TABLE_COLUMNS.map((c) => c.getValue(record))]
      .map(escapeCsvCell)
      .join(',')
  );

  return `\ufeff${[header, ...rows].join('\n')}`;
}

export function mergeBackupData(
  existingParts: RemovedPartRecord[],
  existingUsers: UserAccount[],
  payload: unknown
): {
  parts: RemovedPartRecord[];
  users: UserAccount[];
  addedParts: number;
  addedUsers: number;
} {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new Error('Invalid backup file');
  }

  const parsed = payload as BackupPayload;
  if (
    (parsed.parts !== undefined && !Array.isArray(parsed.parts)) ||
    (parsed.users !== undefined && !Array.isArray(parsed.users))
  ) {
    throw new Error('Invalid backup file');
  }

  const nextParts = [...existingParts];
  const seenPartIds = new Set(existingParts.map((p) => String(p.id)));
  let addedParts = 0;

  for (const item of parsed.parts ?? []) {
    if (!item || typeof item !== 'object') continue;
    const candidate = item as RemovedPartRecord;
    const id = candidate.id ? String(candidate.id) : '';
    if (!id || seenPartIds.has(id)) continue;
    seenPartIds.add(id);
    nextParts.push(candidate);
    addedParts += 1;
  }

  const nextUsers = [...existingUsers];
  const seenUserNames = new Set(existingUsers.map((u) => u.name));
  let addedUsers = 0;

  for (const item of parsed.users ?? []) {
    if (!item || typeof item !== 'object') continue;
    const candidate = item as UserAccount;
    if (!candidate.name || seenUserNames.has(candidate.name)) continue;
    seenUserNames.add(candidate.name);
    nextUsers.push(candidate);
    addedUsers += 1;
  }

  return {
    parts: nextParts,
    users: nextUsers,
    addedParts,
    addedUsers,
  };
}

export function hasActiveFilters(
  dateRange: DateRangeFilter,
  filters: ColumnFilterState
): boolean {
  if (dateRange.from || dateRange.to) return true;
  return Object.values(filters).some((value) => Boolean(value && value.trim()));
}
