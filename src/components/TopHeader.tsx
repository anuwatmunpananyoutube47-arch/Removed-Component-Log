import { ChangeEvent, useEffect, useRef, useState } from 'react';
import {
  Download,
  LogOut,
  Menu,
  Moon,
  Plane,
  Sun,
  Upload,
  Users,
} from 'lucide-react';
import { UserAccount } from '../types';

interface TopHeaderProps {
  currentUser: UserAccount;
  isDark: boolean;
  onToggleTheme: () => void;
  onToggleUsersPanel: () => void;
  onBackupJson: () => void;
  onRestoreFile: (file: File) => void;
  onSignOut: () => void;
  bannerMessage: { text: string; tone: 'ok' | 'error' } | null;
}

export function TopHeader({
  currentUser,
  isDark,
  onToggleTheme,
  onToggleUsersPanel,
  onBackupJson,
  onRestoreFile,
  onSignOut,
  bannerMessage,
}: TopHeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuContainerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const admin = currentUser.role === 'admin';

  useEffect(() => {
    if (!menuOpen) return;

    function handleClickOutside(event: MouseEvent) {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(event.target as Node)
      ) {
        setMenuOpen(false);
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [menuOpen]);

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) {
      onRestoreFile(file);
    }
    event.target.value = '';
  }

  return (
    <header className="mb-5">
      <div className="flex items-center justify-between gap-3 sm:gap-4">
        <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
          <div
            className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl grid place-items-center shrink-0"
            style={{
              background: 'linear-gradient(135deg, var(--accent), var(--accent-hover))',
              color: 'var(--accent-contrast)',
              boxShadow: 'var(--shadow-card)',
            }}
          >
            <Plane className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h1 className="text-[16px] sm:text-[21px] font-bold leading-tight tracking-[-0.015em] text-[var(--text)] truncate">
              Removed Component Log
            </h1>
            <p className="text-[12px] sm:text-[13px] text-[var(--text-muted)] leading-snug truncate">
              Aircraft component life record
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden sm:flex items-center gap-2 text-[13px] text-[var(--text-muted)] mr-1 whitespace-nowrap">
            <span className="font-semibold text-[var(--text)]">
              {currentUser.name}
            </span>
            <span aria-hidden="true">·</span>
            <span>{admin ? 'Admin' : 'User'}</span>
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

          <div className="relative" ref={menuContainerRef}>
            <button
              type="button"
              aria-label="Menu"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((prev) => !prev)}
              className="btn-surface h-10 px-2.5 sm:px-3.5 rounded-[9px] flex items-center gap-1.5 sm:gap-2 text-[13px] sm:text-[14px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Menu className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">Menu</span>
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="absolute right-0 top-full mt-1.5 z-30 min-w-[216px] rounded-[12px] p-1.5 border border-[var(--border)] bg-[var(--surface)] flex flex-col gap-0.5"
                style={{ boxShadow: 'var(--shadow-menu)' }}
              >
                <div className="sm:hidden px-3 py-2 text-[12px] text-[var(--text-muted)] border-b border-[var(--border)] mb-1">
                  <span className="font-semibold text-[var(--text)]">
                    {currentUser.name}
                  </span>{' '}
                  · {admin ? 'Admin' : 'User'}
                </div>

                {admin && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onToggleUsersPanel();
                    }}
                    className="w-full px-3 py-2.5 rounded-[8px] flex items-center gap-2.5 text-left text-[14px] font-medium text-[var(--text)] hover:bg-[var(--surface-hover)] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Users className="w-4 h-4 text-[var(--text-muted)]" aria-hidden="true" />
                    <span>Manage users</span>
                  </button>
                )}

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onBackupJson();
                  }}
                  className="w-full px-3 py-2.5 rounded-[8px] flex items-center gap-2.5 text-left text-[14px] font-medium text-[var(--text)] hover:bg-[var(--surface-hover)] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Download className="w-4 h-4 text-[var(--text-muted)]" aria-hidden="true" />
                  <span>Backup (JSON)</span>
                </button>

                {admin && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      fileInputRef.current?.click();
                    }}
                    className="w-full px-3 py-2.5 rounded-[8px] flex items-center gap-2.5 text-left text-[14px] font-medium text-[var(--text)] hover:bg-[var(--surface-hover)] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Upload className="w-4 h-4 text-[var(--text-muted)]" aria-hidden="true" />
                    <span>Restore backup</span>
                  </button>
                )}

                <div className="my-1 border-t border-[var(--border)]" />

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onSignOut();
                  }}
                  className="w-full px-3 py-2.5 rounded-[8px] flex items-center gap-2.5 text-left text-[14px] font-medium text-[var(--bad-text)] hover:bg-[var(--surface-hover)] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <LogOut className="w-4 h-4" aria-hidden="true" />
                  <span>Sign out</span>
                </button>
              </div>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileChange}
            className="hidden"
            aria-label="Upload backup JSON file"
          />
        </div>
      </div>

      {bannerMessage && (
        <div
          role={bannerMessage.tone === 'error' ? 'alert' : 'status'}
          className={`mt-3 text-[13px] font-medium ${
            bannerMessage.tone === 'ok'
              ? 'text-[var(--ok-text)]'
              : 'text-[var(--bad-text)]'
          }`}
        >
          {bannerMessage.text}
        </div>
      )}
    </header>
  );
}
