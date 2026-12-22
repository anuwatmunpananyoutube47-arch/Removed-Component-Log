import { useEffect, useMemo, useState } from 'react';
import { formatFirestoreUserMessage } from './firebase';
import {
  RecordDraft,
  RemovedPartRecord,
  UserAccount,
  UserRole,
} from './types';
import {
  buildCsvContent,
  canManageRecord,
  canUpdateUserRole,
  createEmptyDraft,
  isAdmin,
  trimDraft,
  validateCredentials,
  validateRecordDraft,
} from './utils/records';
import {
  STORAGE_KEYS,
  createSalt,
  hashPassword,
  readSessionUser,
  readStorageJson,
  triggerFileDownload,
  writeSessionUser,
  writeStorageJson,
} from './utils/storage';
import {
  createPartRecord,
  deleteAppUser,
  deletePartRecord,
  importBackupToFirestore,
  loadOrSeedAppUsers,
  seedSampleParts,
  subscribeParts,
  updatePartRecord,
  upsertAppUser,
} from './utils/firebaseService';
import { AuthView } from './components/AuthView';
import { TopHeader } from './components/TopHeader';
import { UserManagementPanel } from './components/UserManagementPanel';
import { RecordForm } from './components/RecordForm';
import { RecordsTable } from './components/RecordsTable';

type ActiveTab = 'form' | 'records';

export default function App() {
  const [ready, setReady] = useState(false);
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [records, setRecords] = useState<RemovedPartRecord[]>([]);
  const [recordsLoading, setRecordsLoading] = useState(false);
  const [sessionName, setSessionName] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<ActiveTab>('records');
  const [showUsersPanel, setShowUsersPanel] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<RecordDraft>(() => createEmptyDraft());
  const [formFeedback, setFormFeedback] = useState<{
    text: string;
    tone: 'ok' | 'error';
  } | null>(null);
  const [bannerMessage, setBannerMessage] = useState<{
    text: string;
    tone: 'ok' | 'error';
  } | null>(null);
  const [bootError, setBootError] = useState<string | null>(null);

  const [isDark, setIsDark] = useState<boolean>(() => {
    const saved = readStorageJson<'light' | 'dark' | null>(STORAGE_KEYS.theme, null);
    if (saved === 'dark') return true;
    if (saved === 'light') return false;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    writeStorageJson(STORAGE_KEYS.theme, isDark ? 'dark' : 'light');
  }, [isDark]);

  // Load or seed default accounts from Firebase Firestore
  useEffect(() => {
    let active = true;
    loadOrSeedAppUsers()
      .then((loadedUsers) => {
        if (!active) return;
        setUsers(loadedUsers);
        setSessionName(readSessionUser());
        setBootError(null);
      })
      .catch((error) => {
        if (!active) return;
        setBootError(formatFirestoreUserMessage(error));
      })
      .finally(() => {
        if (active) setReady(true);
      });

    return () => {
      active = false;
    };
  }, []);

  const currentUser = useMemo(
    () => users.find((u) => u.name === sessionName) ?? null,
    [users, sessionName]
  );

  // Live Firestore parts subscription while signed in
  const currentUserName = currentUser?.name ?? null;
  useEffect(() => {
    if (!currentUserName) {
      setRecords([]);
      setRecordsLoading(false);
      return;
    }

    setRecordsLoading(true);
    const unsubscribe = subscribeParts(
      (nextRecords) => {
        setRecords(nextRecords);
        setRecordsLoading(false);
      },
      (error) => {
        setRecordsLoading(false);
        setBannerMessage({
          text: formatFirestoreUserMessage(error),
          tone: 'error',
        });
      }
    );

    return unsubscribe;
  }, [currentUserName]);

  function resetForm() {
    setDraft(createEmptyDraft());
    setEditingId(null);
    setFormFeedback(null);
  }

  async function handleAuthSubmit(
    rawUsername: string,
    password: string
  ): Promise<string | null> {
    const err = validateCredentials(rawUsername, password);
    if (err) return err;

    const name = rawUsername.trim();
    if (users.length === 0) {
      const salt = createSalt();
      const created: UserAccount = {
        name,
        role: 'admin',
        salt,
        hash: await hashPassword(password, salt),
      };
      try {
        await upsertAppUser(created, false);
        setUsers([created]);
        writeSessionUser(created.name);
        setSessionName(created.name);
        resetForm();
        setActiveTab('records');
        setShowUsersPanel(false);
        setBannerMessage(null);
        return null;
      } catch (saveError) {
        return formatFirestoreUserMessage(saveError);
      }
    }

    const found = users.find((u) => u.name.toLowerCase() === name.toLowerCase());
    if (!found) {
      return 'Wrong username or password';
    }
    const candidateHash = await hashPassword(password, found.salt);
    if (candidateHash !== found.hash) {
      return 'Wrong username or password';
    }

    writeSessionUser(found.name);
    setSessionName(found.name);
    resetForm();
    setActiveTab('records');
    setShowUsersPanel(false);
    setBannerMessage(null);
    return null;
  }

  function handleSignOut() {
    writeSessionUser(null);
    setSessionName(null);
    setShowUsersPanel(false);
    setBannerMessage(null);
    resetForm();
  }

  async function handleSaveRecord() {
    if (!currentUser) return;
    const error = validateRecordDraft(draft);
    if (error) {
      setFormFeedback({ text: error, tone: 'error' });
      return;
    }

    const cleaned = trimDraft(draft);
    const wasEditing = editingId !== null;

    try {
      if (editingId !== null) {
        const existing = records.find((r) => r.id === editingId);
        if (!existing || !canManageRecord(currentUser, existing)) return;
        await updatePartRecord(editingId, cleaned);
      } else {
        await createPartRecord(currentUser.name, cleaned);
      }

      setDraft(createEmptyDraft());
      setEditingId(null);

      if (wasEditing) {
        setFormFeedback(null);
        setActiveTab('records');
        setBannerMessage({ text: 'Record updated in Firebase.', tone: 'ok' });
      } else {
        setFormFeedback({ text: 'Saved to Firebase ✓', tone: 'ok' });
      }
    } catch (saveError) {
      setFormFeedback({
        text: formatFirestoreUserMessage(saveError),
        tone: 'error',
      });
    }
  }

  function handleStartEdit(record: RemovedPartRecord) {
    if (!canManageRecord(currentUser, record)) return;
    setDraft({
      date: record.date,
      ac: record.ac,
      ata: record.ata,
      name: record.name,
      pn: record.pn,
      sn: record.sn,
      status: record.status,
      remover: record.remover,
      lic: record.lic,
      wo: record.wo,
      reason: record.reason,
    });
    setEditingId(record.id);
    setFormFeedback(null);
    setBannerMessage(null);
    setActiveTab('form');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleDeleteRecord(id: string) {
    if (!currentUser) return;
    const target = records.find((r) => String(r.id) === id);
    if (!target || !canManageRecord(currentUser, target)) return;

    try {
      await deletePartRecord(id);
      if (editingId === id) {
        resetForm();
      }
      setBannerMessage({ text: 'Record deleted.', tone: 'ok' });
    } catch (deleteError) {
      setBannerMessage({
        text: formatFirestoreUserMessage(deleteError),
        tone: 'error',
      });
    }
  }

  async function handleLoadSamples() {
    if (!currentUser) return;
    try {
      const count = await seedSampleParts(currentUser.name);
      setBannerMessage({
        text: `Added ${count} sample records to Firebase.`,
        tone: 'ok',
      });
    } catch (seedError) {
      setBannerMessage({
        text: formatFirestoreUserMessage(seedError),
        tone: 'error',
      });
    }
  }

  function handleExportCsv(filteredRecords: RemovedPartRecord[]) {
    const csv = buildCsvContent(filteredRecords);
    triggerFileDownload('removed-parts.csv', csv, 'text/csv;charset=utf-8');
  }

  async function handleSaveUser(
    rawUsername: string,
    password: string,
    role: UserRole
  ): Promise<{ ok: boolean; message: string }> {
    if (!currentUser || !isAdmin(currentUser)) {
      return { ok: false, message: 'Admin permission required' };
    }
    const err = validateCredentials(rawUsername, password);
    if (err) {
      return { ok: false, message: err };
    }

    const name = rawUsername.trim();
    const existingIndex = users.findIndex(
      (u) => u.name.toLowerCase() === name.toLowerCase()
    );
    const existing = existingIndex > -1 ? users[existingIndex] : undefined;
    const roleErr = canUpdateUserRole(currentUser, existing, role);
    if (roleErr) {
      return { ok: false, message: roleErr };
    }

    const salt = createSalt();
    const nextUser: UserAccount = {
      name: existing ? existing.name : name,
      role,
      salt,
      hash: await hashPassword(password, salt),
    };

    try {
      await upsertAppUser(nextUser, existingIndex > -1);
      setUsers((prev) =>
        existingIndex > -1
          ? prev.map((u, idx) => (idx === existingIndex ? nextUser : u))
          : [...prev, nextUser].sort((a, b) => a.name.localeCompare(b.name))
      );
      return { ok: true, message: `Saved: ${nextUser.name}` };
    } catch (saveError) {
      return { ok: false, message: formatFirestoreUserMessage(saveError) };
    }
  }

  async function handleDeleteUser(
    username: string
  ): Promise<{ ok: boolean; message: string }> {
    if (!currentUser || !isAdmin(currentUser) || username === currentUser.name) {
      return { ok: false, message: 'Admin permission required' };
    }
    try {
      await deleteAppUser(username);
      setUsers((prev) => prev.filter((u) => u.name !== username));
      return { ok: true, message: `Deleted: ${username}` };
    } catch (deleteError) {
      return { ok: false, message: formatFirestoreUserMessage(deleteError) };
    }
  }

  function handleBackupJson() {
    if (!currentUser) return;
    const payload = JSON.stringify(
      {
        users: isAdmin(currentUser) ? users : [],
        parts: records,
      },
      null,
      2
    );
    triggerFileDownload(
      'removed-parts-backup.json',
      payload,
      'application/json'
    );
    setBannerMessage({ text: 'Backup downloaded.', tone: 'ok' });
  }

  function handleRestoreFile(file: File) {
    if (!currentUser || !isAdmin(currentUser)) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as {
          parts?: RemovedPartRecord[];
          users?: UserAccount[];
        };
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          setBannerMessage({ text: 'Invalid backup file', tone: 'error' });
          return;
        }
        const existingIds = new Set(records.map((r) => String(r.id)));
        const { addedParts, addedUsers } = await importBackupToFirestore(
          currentUser.name,
          existingIds,
          users,
          Array.isArray(parsed.parts) ? parsed.parts : [],
          Array.isArray(parsed.users) ? parsed.users : []
        );
        if (addedUsers > 0) {
          const refreshedUsers = await loadOrSeedAppUsers();
          setUsers(refreshedUsers);
        }
        setBannerMessage({
          text: `Restored: ${addedParts} new records${
            addedUsers ? `, ${addedUsers} new users` : ''
          }`,
          tone: 'ok',
        });
      } catch (restoreError) {
        setBannerMessage({
          text: formatFirestoreUserMessage(restoreError),
          tone: 'error',
        });
      }
    };
    reader.readAsText(file);
  }

  if (!ready) {
    return (
      <div className="min-h-screen grid place-items-center text-[var(--text-muted)] text-[14px]">
        Loading...
      </div>
    );
  }

  if (!currentUser) {
    return (
      <>
        {bootError && (
          <div className="max-w-[1400px] mx-auto px-4 pt-4">
            <div
              role="alert"
              className="card-surface rounded-[12px] px-4 py-3 text-[13px] font-medium text-[var(--bad-text)]"
            >
              {bootError}
            </div>
          </div>
        )}
        <AuthView
          hasUsers={users.length > 0}
          isDark={isDark}
          onToggleTheme={() => setIsDark((prev) => !prev)}
          onSubmit={handleAuthSubmit}
        />
      </>
    );
  }

  return (
    <div className="min-h-screen">
      <div className="w-full max-w-[1400px] mx-auto px-4 sm:px-6 pt-5 pb-12">
        <TopHeader
          currentUser={currentUser}
          isDark={isDark}
          onToggleTheme={() => setIsDark((prev) => !prev)}
          onToggleUsersPanel={() => setShowUsersPanel((prev) => !prev)}
          onBackupJson={handleBackupJson}
          onRestoreFile={handleRestoreFile}
          onSignOut={handleSignOut}
          bannerMessage={bannerMessage}
        />

        {showUsersPanel && isAdmin(currentUser) && (
          <UserManagementPanel
            users={users}
            currentUser={currentUser}
            onSaveUser={handleSaveUser}
            onDeleteUser={handleDeleteUser}
            onClose={() => setShowUsersPanel(false)}
          />
        )}

        <nav
          role="tablist"
          aria-label="Workspace sections"
          className="flex items-center gap-1 border-b border-[var(--border)] mb-5"
        >
          <button
            type="button"
            role="tab"
            id="tab-form"
            aria-selected={activeTab === 'form'}
            aria-controls="panel-form"
            onClick={() => {
              setBannerMessage(null);
              setActiveTab('form');
            }}
            className={`px-4 py-2.5 text-[14px] font-semibold border-b-[3px] -mb-px whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              activeTab === 'form'
                ? 'border-[var(--accent)] text-[var(--accent)]'
                : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-hover)] rounded-t-[8px]'
            }`}
          >
            {editingId !== null ? 'Edit record' : 'Add record'}
          </button>

          <button
            type="button"
            role="tab"
            id="tab-records"
            aria-selected={activeTab === 'records'}
            aria-controls="panel-records"
            onClick={() => setActiveTab('records')}
            className={`px-4 py-2.5 text-[14px] font-semibold border-b-[3px] -mb-px whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              activeTab === 'records'
                ? 'border-[var(--accent)] text-[var(--accent)]'
                : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-hover)] rounded-t-[8px]'
            }`}
          >
            Records (<span className="font-mono-data">{records.length}</span>)
          </button>
        </nav>

        <main>
          {activeTab === 'form' ? (
            <div role="tabpanel" id="panel-form" aria-labelledby="tab-form">
              <RecordForm
                draft={draft}
                isEditing={editingId !== null}
                feedback={formFeedback}
                onChange={setDraft}
                onSave={handleSaveRecord}
                onClear={resetForm}
                onCancelEdit={() => {
                  resetForm();
                  setActiveTab('records');
                }}
              />
            </div>
          ) : (
            <div role="tabpanel" id="panel-records" aria-labelledby="tab-records">
              <RecordsTable
                records={records}
                loading={recordsLoading}
                currentUser={currentUser}
                onEdit={handleStartEdit}
                onDelete={handleDeleteRecord}
                onExportCsv={handleExportCsv}
                onAddNew={() => {
                  resetForm();
                  setActiveTab('form');
                }}
                onLoadSamples={handleLoadSamples}
              />
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
