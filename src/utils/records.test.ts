import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCsvContent,
  canManageRecord,
  canUpdateUserRole,
  countByStatus,
  filterAndSortRecords,
  hasActiveFilters,
  mergeBackupData,
  validateCredentials,
  validateRecordDraft,
} from './records';
import { RemovedPartRecord, UserAccount } from '../types';

const adminUser: UserAccount = { name: 'admin', role: 'admin', salt: 's1', hash: 'h1' };
const regularUser: UserAccount = { name: 'alice', role: 'user', salt: 's2', hash: 'h2' };

const sampleRecords: RemovedPartRecord[] = [
  {
    id: 'r1',
    uid: 'alice',
    date: '2026-12-01',
    ac: 'HS-ABC / A320-214',
    ata: 'ATA 32-41 / LH MLG',
    name: 'Main Wheel Assembly',
    pn: '3-1531-1',
    sn: 'MW-100',
    status: 'Serviceable',
    remover: 'Somchai K.',
    lic: 'AMT-101',
    wo: 'WO-001',
    reason: 'Routine rotation',
  },
  {
    id: 'r2',
    uid: 'bob',
    date: '2026-12-15',
    ac: 'HS-XYZ / B737-800',
    ata: 'ATA 24-21 / ENG #1',
    name: 'Generator, "IDG"',
    pn: '739518E',
    sn: 'IDG-200',
    status: 'Unserviceable',
    remover: 'Wichai T.',
    lic: 'B2-202',
    wo: 'WO-002',
    reason: 'Oil leak, needs overhaul',
  },
  {
    id: 'r3',
    uid: 'alice',
    date: '2026-12-10',
    ac: 'HS-ABC / A320-214',
    ata: 'ATA 29-11 / Green Sys',
    name: 'Hydraulic Pump',
    pn: '65352002',
    sn: 'HP-300',
    status: 'Quarantine',
    remover: '',
    lic: '',
    wo: 'WO-003',
    reason: 'Pending inspection',
  },
];

test('validateRecordDraft enforces all required fields', () => {
  assert.equal(
    validateRecordDraft({
      date: '2026-12-10',
      ac: 'HS-ABC',
      ata: '',
      name: 'Pump',
      pn: '123',
      sn: '456',
      status: 'Serviceable',
      remover: '',
      lic: '',
      wo: '',
      reason: '',
    }),
    null
  );
  assert.ok(
    validateRecordDraft({
      date: '2026-12-10',
      ac: '   ',
      ata: '',
      name: 'Pump',
      pn: '123',
      sn: '456',
      status: 'Serviceable',
      remover: '',
      lic: '',
      wo: '',
      reason: '',
    })
  );
});

test('validateCredentials checks username presence and min 6-char password', () => {
  assert.equal(validateCredentials('admin', 'Admin#2026'), null);
  assert.ok(validateCredentials('', 'Admin#2026'));
  assert.ok(validateCredentials('admin', '12345'));
});

test('canManageRecord respects admin vs owner permissions', () => {
  assert.equal(canManageRecord(adminUser, sampleRecords[1]), true);
  assert.equal(canManageRecord(regularUser, sampleRecords[0]), true);
  assert.equal(canManageRecord(regularUser, sampleRecords[1]), false);
  assert.equal(canManageRecord(null, sampleRecords[0]), false);
});

test('canUpdateUserRole prevents self-demotion from admin', () => {
  assert.ok(canUpdateUserRole(adminUser, adminUser, 'user'));
  assert.equal(canUpdateUserRole(adminUser, adminUser, 'admin'), null);
  assert.equal(canUpdateUserRole(adminUser, regularUser, 'user'), null);
});

test('filterAndSortRecords filters by date range, text column, exact status, and sorts descending', () => {
  const allSorted = filterAndSortRecords(sampleRecords, { from: '', to: '' }, {});
  assert.deepEqual(
    allSorted.map((r) => r.id),
    ['r2', 'r3', 'r1']
  );

  const byDate = filterAndSortRecords(
    sampleRecords,
    { from: '2026-12-05', to: '2026-12-12' },
    {}
  );
  assert.deepEqual(
    byDate.map((r) => r.id),
    ['r3']
  );

  // "Serviceable" must not accidentally match "Unserviceable"
  const byExactStatus = filterAndSortRecords(
    sampleRecords,
    { from: '', to: '' },
    { status: 'Serviceable' }
  );
  assert.deepEqual(
    byExactStatus.map((r) => r.id),
    ['r1']
  );

  const byRemover = filterAndSortRecords(
    sampleRecords,
    { from: '', to: '' },
    { rem: 'b2-202' }
  );
  assert.deepEqual(
    byRemover.map((r) => r.id),
    ['r2']
  );
});

test('countByStatus tallies each status accurately', () => {
  assert.deepEqual(countByStatus(sampleRecords), {
    Serviceable: 1,
    Unserviceable: 1,
    Quarantine: 1,
  });
});

test('buildCsvContent emits UTF-8 BOM and properly escapes commas and quotes', () => {
  const csv = buildCsvContent([sampleRecords[1]]);
  assert.ok(csv.startsWith('\ufeff'));
  assert.ok(csv.includes('"Generator, ""IDG"""'));
  assert.ok(csv.includes('"Oil leak, needs overhaul"'));
  assert.ok(csv.includes('"Wichai T. / B2-202"'));
});

test('mergeBackupData deduplicates parts and users and rejects invalid shapes', () => {
  const merged = mergeBackupData(sampleRecords, [adminUser], {
    parts: [
      sampleRecords[0],
      { ...sampleRecords[0], id: 'r4', name: 'Sensor Unit' },
    ],
    users: [adminUser, regularUser],
  });
  assert.equal(merged.addedParts, 1);
  assert.equal(merged.addedUsers, 1);
  assert.equal(merged.parts.length, 4);
  assert.equal(merged.users.length, 2);

  assert.throws(() => mergeBackupData([], [], 'bad'));
  assert.throws(() => mergeBackupData([], [], { parts: 'not-array' }));
});

test('hasActiveFilters detects date and column filters', () => {
  assert.equal(hasActiveFilters({ from: '', to: '' }, {}), false);
  assert.equal(hasActiveFilters({ from: '2026-12-01', to: '' }, {}), true);
  assert.equal(hasActiveFilters({ from: '', to: '' }, { pn: '3-15' }), true);
});

test('validateRecordDraft enforces blueprint date pattern and max length limits', async () => {
  const { canManageRecordByUid } = await import('./records');

  assert.ok(
    validateRecordDraft({
      date: '12/10/2026',
      ac: 'HS-ABC',
      ata: '',
      name: 'Pump',
      pn: '123',
      sn: '456',
      status: 'Serviceable',
      remover: '',
      lic: '',
      wo: '',
      reason: '',
    })
  );

  assert.ok(
    validateRecordDraft({
      date: '2026-12-10',
      ac: 'HS-ABC',
      ata: '',
      name: 'Pump',
      pn: '123',
      sn: '456',
      status: 'Serviceable',
      remover: '',
      lic: '',
      wo: '',
      reason: 'x'.repeat(1001),
    })
  );

  const ownedRecord: RemovedPartRecord = {
    ...sampleRecords[0],
    ownerUid: 'uid-alice',
  };
  assert.equal(canManageRecordByUid({ uid: 'uid-alice', role: 'user' }, ownedRecord), true);
  assert.equal(canManageRecordByUid({ uid: 'uid-bob', role: 'user' }, ownedRecord), false);
  assert.equal(canManageRecordByUid({ uid: 'uid-admin', role: 'admin' }, ownedRecord), true);
  assert.equal(canManageRecordByUid(null, ownedRecord), false);
});
