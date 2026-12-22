import { FormEvent } from 'react';
import {
  COMPONENT_STATUSES,
  ComponentStatus,
  RecordDraft,
} from '../types';

interface RecordFormProps {
  draft: RecordDraft;
  isEditing: boolean;
  feedback: { text: string; tone: 'ok' | 'error' } | null;
  onChange: (next: RecordDraft) => void;
  onSave: () => void;
  onClear: () => void;
  onCancelEdit?: () => void;
}

export function RecordForm({
  draft,
  isEditing,
  feedback,
  onChange,
  onSave,
  onClear,
  onCancelEdit,
}: RecordFormProps) {
  function updateField<K extends keyof RecordDraft>(key: K, value: RecordDraft[K]) {
    onChange({ ...draft, [key]: value });
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSave();
  }

  return (
    <section
      aria-labelledby="record-form-title"
      className="card-surface rounded-[14px] p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
        <h2
          id="record-form-title"
          className="text-[17px] font-bold text-[var(--text)]"
        >
          {isEditing ? 'Edit record' : 'Add new record'}
        </h2>
        <span className="text-[13px] text-[var(--text-muted)]">
          * required
        </span>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-7" noValidate>
        <section aria-labelledby="sec-aircraft">
          <h3
            id="sec-aircraft"
            className="text-[12px] font-semibold tracking-[0.02em] text-[var(--accent)] border-b border-[var(--border)] pb-1.5 mb-4"
          >
            Aircraft
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-4">
            <div>
              <label
                htmlFor="rec-date"
                className="block text-[12px] font-semibold text-[var(--text-muted)] mb-1.5"
              >
                Removal Date *
              </label>
              <input
                id="rec-date"
                type="date"
                value={draft.date}
                onChange={(e) => updateField('date', e.target.value)}
                className="field-control font-mono-data"
              />
            </div>

            <div>
              <label
                htmlFor="rec-ac"
                className="block text-[12px] font-semibold text-[var(--text-muted)] mb-1.5"
              >
                Aircraft Reg. / Type *
              </label>
              <input
                id="rec-ac"
                type="text"
                placeholder="HS-ABC / A320-214"
                value={draft.ac}
                onChange={(e) => updateField('ac', e.target.value)}
                className="field-control"
              />
            </div>

            <div>
              <label
                htmlFor="rec-ata"
                className="block text-[12px] font-semibold text-[var(--text-muted)] mb-1.5"
              >
                Position (ATA / Station)
              </label>
              <input
                id="rec-ata"
                type="text"
                placeholder="ATA 32-41 / LH MLG"
                value={draft.ata}
                onChange={(e) => updateField('ata', e.target.value)}
                className="field-control"
              />
            </div>
          </div>
        </section>

        <section aria-labelledby="sec-component">
          <h3
            id="sec-component"
            className="text-[12px] font-semibold tracking-[0.02em] text-[var(--accent)] border-b border-[var(--border)] pb-1.5 mb-4"
          >
            Component
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-4 gap-y-4">
            <div>
              <label
                htmlFor="rec-name"
                className="block text-[12px] font-semibold text-[var(--text-muted)] mb-1.5"
              >
                Part Name *
              </label>
              <input
                id="rec-name"
                type="text"
                placeholder="Main Wheel Assembly"
                value={draft.name}
                onChange={(e) => updateField('name', e.target.value)}
                className="field-control"
              />
            </div>

            <div>
              <label
                htmlFor="rec-pn"
                className="block text-[12px] font-semibold text-[var(--text-muted)] mb-1.5"
              >
                Part Number (P/N) *
              </label>
              <input
                id="rec-pn"
                type="text"
                placeholder="3-1531-1"
                value={draft.pn}
                onChange={(e) => updateField('pn', e.target.value)}
                className="field-control font-mono-data"
              />
            </div>

            <div>
              <label
                htmlFor="rec-sn"
                className="block text-[12px] font-semibold text-[var(--text-muted)] mb-1.5"
              >
                Serial Number (S/N) *
              </label>
              <input
                id="rec-sn"
                type="text"
                placeholder="MW-88412"
                value={draft.sn}
                onChange={(e) => updateField('sn', e.target.value)}
                className="field-control font-mono-data"
              />
            </div>

            <div>
              <label
                htmlFor="rec-status"
                className="block text-[12px] font-semibold text-[var(--text-muted)] mb-1.5"
              >
                Status After Removal *
              </label>
              <select
                id="rec-status"
                value={draft.status}
                onChange={(e) =>
                  updateField('status', e.target.value as ComponentStatus)
                }
                className="field-control"
              >
                {COMPONENT_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        <section aria-labelledby="sec-personnel">
          <h3
            id="sec-personnel"
            className="text-[12px] font-semibold tracking-[0.02em] text-[var(--accent)] border-b border-[var(--border)] pb-1.5 mb-4"
          >
            Personnel &amp; references
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-4">
            <div>
              <label
                htmlFor="rec-remover"
                className="block text-[12px] font-semibold text-[var(--text-muted)] mb-1.5"
              >
                Removed By
              </label>
              <input
                id="rec-remover"
                type="text"
                placeholder="Technician name"
                value={draft.remover}
                onChange={(e) => updateField('remover', e.target.value)}
                className="field-control"
              />
            </div>

            <div>
              <label
                htmlFor="rec-lic"
                className="block text-[12px] font-semibold text-[var(--text-muted)] mb-1.5"
              >
                Licence No.
              </label>
              <input
                id="rec-lic"
                type="text"
                placeholder="AMT-0482"
                value={draft.lic}
                onChange={(e) => updateField('lic', e.target.value)}
                className="field-control font-mono-data"
              />
            </div>

            <div>
              <label
                htmlFor="rec-wo"
                className="block text-[12px] font-semibold text-[var(--text-muted)] mb-1.5"
              >
                Tag / Work Order (WO)
              </label>
              <input
                id="rec-wo"
                type="text"
                placeholder="WO-2612-041"
                value={draft.wo}
                onChange={(e) => updateField('wo', e.target.value)}
                className="field-control font-mono-data"
              />
            </div>
          </div>
        </section>

        <section aria-labelledby="sec-remark">
          <h3
            id="sec-remark"
            className="text-[12px] font-semibold tracking-[0.02em] text-[var(--accent)] border-b border-[var(--border)] pb-1.5 mb-4"
          >
            Remark
          </h3>
          <div>
            <label htmlFor="rec-reason" className="sr-only">
              Remark
            </label>
            <textarea
              id="rec-reason"
              rows={3}
              placeholder="Notes about the removal"
              value={draft.reason}
              onChange={(e) => updateField('reason', e.target.value)}
              className="field-control resize-y"
            />
          </div>
        </section>

        <div className="pt-1 flex flex-wrap items-center gap-2.5">
          <button
            type="submit"
            className="btn-primary px-6 py-2.5 rounded-[9px] text-[14px] font-semibold min-w-[128px] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isEditing ? 'Save changes' : 'Save'}
          </button>
          <button
            type="button"
            onClick={onClear}
            className="btn-surface px-4 py-2.5 rounded-[9px] text-[14px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            Clear form
          </button>
          {isEditing && onCancelEdit && (
            <button
              type="button"
              onClick={onCancelEdit}
              className="btn-surface px-4 py-2.5 rounded-[9px] text-[14px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              Cancel
            </button>
          )}
          {feedback && (
            <span
              role={feedback.tone === 'ok' ? 'status' : 'alert'}
              className={`ml-1 text-[13px] font-medium ${
                feedback.tone === 'ok'
                  ? 'text-[var(--ok-text)]'
                  : 'text-[var(--bad-text)]'
              }`}
            >
              {feedback.text}
            </span>
          )}
        </div>
      </form>
    </section>
  );
}
