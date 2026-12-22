import { FormEvent, useState } from 'react';
import { X } from 'lucide-react';
import { UserAccount, UserRole } from '../types';

interface UserManagementPanelProps {
  users: UserAccount[];
  currentUser: UserAccount;
  onSaveUser: (
    username: string,
    password: string,
    role: UserRole
  ) => Promise<{ ok: boolean; message: string }>;
  onDeleteUser: (username: string) => Promise<{ ok: boolean; message: string }>;
  onClose: () => void;
}

export function UserManagementPanel({
  users,
  currentUser,
  onSaveUser,
  onDeleteUser,
  onClose,
}: UserManagementPanelProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('user');
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(
    null
  );
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const result = await onSaveUser(username, password, role);
      setFeedback(result);
      if (result.ok) {
        setUsername('');
        setPassword('');
        setRole('user');
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(name: string) {
    setFeedback(null);
    const result = await onDeleteUser(name);
    setFeedback(result);
  }

  return (
    <section
      aria-labelledby="users-panel-title"
      className="card-surface rounded-[14px] p-5 mb-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <h2
            id="users-panel-title"
            className="text-[16px] font-bold text-[var(--text)]"
          >
            Users
          </h2>
          <p className="text-[13px] text-[var(--text-muted)]">
            Adding an existing username resets its password and role.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close users panel"
          className="btn-surface h-9 w-9 rounded-[8px] grid place-items-center shrink-0 cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <form onSubmit={handleSubmit} noValidate>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div>
            <label
              htmlFor="new-user-name"
              className="block text-[12px] font-semibold text-[var(--text-muted)] mb-1"
            >
              Username
            </label>
            <input
              id="new-user-name"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="technician"
              className="field-control"
            />
          </div>

          <div>
            <label
              htmlFor="new-user-password"
              className="block text-[12px] font-semibold text-[var(--text-muted)] mb-1"
            >
              Password (min. 6 characters)
            </label>
            <input
              id="new-user-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="field-control"
            />
          </div>

          <div>
            <label
              htmlFor="new-user-role"
              className="block text-[12px] font-semibold text-[var(--text-muted)] mb-1"
            >
              Role
            </label>
            <select
              id="new-user-role"
              value={role}
              onChange={(e) => setRole(e.target.value as UserRole)}
              className="field-control"
            >
              <option value="user">User</option>
              <option value="admin">Admin</option>
            </select>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={saving}
            className="btn-primary px-4 py-2 rounded-[9px] text-[14px] font-semibold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
          >
            Add / update user
          </button>
          {feedback && (
            <span
              role={feedback.ok ? 'status' : 'alert'}
              className={`text-[13px] font-medium ${
                feedback.ok ? 'text-[var(--ok-text)]' : 'text-[var(--bad-text)]'
              }`}
            >
              {feedback.message}
            </span>
          )}
        </div>
      </form>

      <div className="mt-5 border-t border-[var(--border)] divide-y divide-[var(--border)]">
        {users.map((user) => (
          <div
            key={user.name}
            className="py-2.5 flex items-center justify-between gap-3 text-[14px]"
          >
            <div className="min-w-0 truncate">
              <span className="font-semibold text-[var(--text)]">{user.name}</span>
              <span className="mx-2 text-[var(--text-muted)]" aria-hidden="true">
                ·
              </span>
              <span className="text-[13px] text-[var(--text-muted)] capitalize">
                {user.role}
              </span>
              {user.name === currentUser.name && (
                <>
                  <span className="mx-2 text-[var(--text-muted)]" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-[12px] text-[var(--accent)] font-medium">
                    Current
                  </span>
                </>
              )}
            </div>

            {user.name !== currentUser.name && (
              <button
                type="button"
                aria-label={`Delete user ${user.name}`}
                onClick={() => handleDelete(user.name)}
                className="btn-surface px-3 py-1.5 rounded-[7px] text-[12px] font-semibold text-[var(--bad-text)] whitespace-nowrap shrink-0 cursor-pointer"
              >
                Delete
              </button>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
