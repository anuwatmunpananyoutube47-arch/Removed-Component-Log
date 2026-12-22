import { FormEvent, useState } from 'react';
import { ChevronDown, ChevronUp, Moon, Plane, Sun } from 'lucide-react';
import { DEMO_ACCOUNTS } from '../utils/storage';

interface AuthViewProps {
  hasUsers: boolean;
  isDark: boolean;
  onToggleTheme: () => void;
  onSubmit: (username: string, password: string) => Promise<string | null>;
}

export function AuthView({
  hasUsers,
  isDark,
  onToggleTheme,
  onSubmit,
}: AuthViewProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showDemo, setShowDemo] = useState(false);

  async function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const message = await onSubmit(username, password);
      if (message) {
        setError(message);
      } else {
        setPassword('');
      }
    } finally {
      setSubmitting(false);
    }
  }

  function applyDemoAccount(name: string, demoPassword: string) {
    setUsername(name);
    setPassword(demoPassword);
    setError('');
  }

  return (
    <div className="min-h-screen flex flex-col">
      <div className="w-full max-w-[1400px] mx-auto px-4 sm:px-6 pt-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div
            className="w-11 h-11 rounded-xl grid place-items-center shrink-0"
            style={{
              background: 'linear-gradient(135deg, var(--accent), var(--accent-hover))',
              color: 'var(--accent-contrast)',
              boxShadow: 'var(--shadow-card)',
            }}
          >
            <Plane className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h1 className="text-[20px] sm:text-[21px] font-bold leading-tight tracking-[-0.015em] text-[var(--text)] truncate">
              Removed Component Log
            </h1>
            <p className="text-[13px] text-[var(--text-muted)] leading-snug truncate">
              Aircraft component life record
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          className="btn-surface h-10 w-10 rounded-[9px] grid place-items-center shrink-0 cursor-pointer"
        >
          {isDark ? (
            <Sun className="w-4 h-4" aria-hidden="true" />
          ) : (
            <Moon className="w-4 h-4" aria-hidden="true" />
          )}
        </button>
      </div>

      <main className="flex-1 flex items-center justify-center px-4 pb-16 pt-8">
        <section
          aria-labelledby="auth-heading"
          className="card-surface w-full max-w-[420px] rounded-[14px] p-6 sm:p-7"
        >
          <h2
            id="auth-heading"
            className="text-[17px] font-bold text-[var(--text)] tracking-[-0.01em]"
          >
            {hasUsers ? 'Sign in' : 'First use: create the admin account'}
          </h2>
          <p className="mt-1 text-[13px] text-[var(--text-muted)]">
            {hasUsers
              ? 'Enter your account credentials to access the component log.'
              : 'Set up the initial administrator username and password.'}
          </p>

          <form onSubmit={handleFormSubmit} className="mt-5 space-y-4" noValidate>
            <div>
              <label
                htmlFor="auth-username"
                className="block text-[12px] font-semibold text-[var(--text-muted)] mb-1.5"
              >
                Username
              </label>
              <input
                id="auth-username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="admin"
                className="field-control"
              />
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="block text-[12px] font-semibold text-[var(--text-muted)] mb-1.5"
              >
                Password (min. 6 characters)
              </label>
              <input
                id="auth-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="field-control"
              />
            </div>

            <div className="pt-1 flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={submitting}
                className="btn-primary px-5 py-2.5 rounded-[9px] text-[14px] font-semibold min-w-[136px] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
              >
                {submitting
                  ? 'Checking...'
                  : hasUsers
                    ? 'Sign in'
                    : 'Create admin'}
              </button>
              {error && (
                <p role="alert" className="text-[13px] font-medium text-[var(--bad-text)]">
                  {error}
                </p>
              )}
            </div>
          </form>

          {hasUsers && (
            <div className="mt-6 pt-4 border-t border-[var(--border)]">
              <button
                type="button"
                aria-expanded={showDemo}
                onClick={() => setShowDemo((prev) => !prev)}
                className="w-full flex items-center justify-between text-[13px] font-medium text-[var(--text-muted)] hover:text-[var(--text)] transition-colors cursor-pointer"
              >
                <span>Default demo accounts</span>
                {showDemo ? (
                  <ChevronUp className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <ChevronDown className="w-4 h-4" aria-hidden="true" />
                )}
              </button>

              {showDemo && (
                <div className="mt-3 divide-y divide-[var(--border)]">
                  {DEMO_ACCOUNTS.map((acct) => (
                    <div
                      key={acct.name}
                      className="py-2 flex items-center justify-between gap-2 text-[13px]"
                    >
                      <div className="min-w-0">
                        <span className="font-mono-data font-medium text-[var(--text)]">
                          {acct.name}
                        </span>
                        <span className="mx-1.5 text-[var(--text-muted)]" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-[var(--text-muted)] capitalize">
                          {acct.role}
                        </span>
                        <div className="font-mono-data text-[12px] text-[var(--text-muted)]">
                          {acct.password}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => applyDemoAccount(acct.name, acct.password)}
                        className="btn-surface px-3 py-1 rounded-[7px] text-[12px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Use
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
