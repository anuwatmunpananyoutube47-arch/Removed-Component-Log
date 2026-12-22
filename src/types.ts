export type ComponentStatus = 'Serviceable' | 'Unserviceable' | 'Quarantine';

export type UserRole = 'admin' | 'user';

export interface AppUser {
  uid: string;
  name: string;
  role: UserRole;
  email?: string;
}

export interface UserAccount {
  name: string;
  role: UserRole;
  salt: string;
  hash: string;
}

export interface RemovedPartRecord {
  id: string;
  ownerUid?: string;
  uid: string;
  date: string;
  ac: string;
  ata: string;
  name: string;
  pn: string;
  sn: string;
  reason: string;
  status: ComponentStatus;
  remover: string;
  lic: string;
  wo: string;
}

export type RecordDraft = Omit<RemovedPartRecord, 'id' | 'uid' | 'ownerUid'>;

export type ColumnKey =
  | 'date'
  | 'ac'
  | 'ata'
  | 'name'
  | 'pn'
  | 'sn'
  | 'reason'
  | 'status'
  | 'rem'
  | 'wo'
  | 'by';

export type ColumnFilterState = Partial<Record<ColumnKey, string>>;

export interface DateRangeFilter {
  from: string;
  to: string;
}

export interface BackupPayload {
  users?: UserAccount[];
  parts?: RemovedPartRecord[];
}

export interface TableColumnDef {
  key: ColumnKey;
  label: string;
  isMono?: boolean;
  minWidth?: string;
  getValue: (record: RemovedPartRecord) => string;
}

export const COMPONENT_STATUSES: ComponentStatus[] = [
  'Serviceable',
  'Unserviceable',
  'Quarantine',
];

export const TABLE_COLUMNS: TableColumnDef[] = [
  { key: 'date', label: 'Removal Date', isMono: true, minWidth: '112px', getValue: (r) => r.date },
  { key: 'ac', label: 'Aircraft Reg. / Type', minWidth: '142px', getValue: (r) => r.ac },
  { key: 'ata', label: 'Position (ATA / Station)', minWidth: '144px', getValue: (r) => r.ata },
  { key: 'name', label: 'Part Name', minWidth: '150px', getValue: (r) => r.name },
  { key: 'pn', label: 'P/N', isMono: true, minWidth: '114px', getValue: (r) => r.pn },
  { key: 'sn', label: 'S/N', isMono: true, minWidth: '104px', getValue: (r) => r.sn },
  { key: 'reason', label: 'Remark', minWidth: '180px', getValue: (r) => r.reason },
  { key: 'status', label: 'Status After Removal', minWidth: '126px', getValue: (r) => r.status },
  {
    key: 'rem',
    label: 'Removed By / Licence',
    minWidth: '148px',
    getValue: (r) => [r.remover, r.lic].filter(Boolean).join(' / '),
  },
  { key: 'wo', label: 'Tag / WO', isMono: true, minWidth: '116px', getValue: (r) => r.wo },
  { key: 'by', label: 'Created By', minWidth: '92px', getValue: (r) => r.uid || '' },
];
