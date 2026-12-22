import { useMemo, useState } from 'react';
import { Download, RotateCcw } from 'lucide-react';
import {
  COMPONENT_STATUSES,
  ColumnFilterState,
  ColumnKey,
  ComponentStatus,
  DateRangeFilter,
  RemovedPartRecord,
  TABLE_COLUMNS,
  UserAccount,
} from '../types';
import {
  canManageRecord,
  countByStatus,
  filterAndSortRecords,
  hasActiveFilters,
} from '../utils/records';

interface RecordsTableProps {
  records: RemovedPartRecord[];
  loading: boolean;
  currentUser: UserAccount;
  onEdit: (record: RemovedPartRecord) => void;
  onDelete: (id: string) => void;
  onExportCsv: (filteredRecords: RemovedPartRecord[]) => void;
  onAddNew: () => void;
  onLoadSamples: () => void;
}

const STATUS_CLASS: Record<ComponentStatus, string> = {
  Serviceable: 'status-serviceable',
  Unserviceable: 'status-unserviceable',
  Quarantine: 'status-quarantine',
};

export function RecordsTable({
  records,
  loading,
  currentUser,
  onEdit,
  onDelete,
  onExportCsv,
  onAddNew,
  onLoadSamples,
}: RecordsTableProps) {
  const [dateRange, setDateRange] = useState<DateRangeFilter>({ from: '', to: '' });
  const [filters, setFilters] = useState<ColumnFilterState>({});
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  const visibleRecords = useMemo(
    () => filterAndSortRecords(records, dateRange, filters),
    [records, dateRange, filters]
  );

  const statusCounts = useMemo(
    () => countByStatus(visibleRecords),
    [visibleRecords]
  );

  const filtering = hasActiveFilters(dateRange, filters);

  function setColumnFilter(key: ColumnKey, value: string) {
    setFilters((prev) => ({ ...prev, [key]: value }));
  }

  function handleResetFilters() {
    setDateRange({ from: '', to: '' });
    setFilters({});
    setPendingDeleteId(null);
  }

  function handleDeleteClick(id: string) {
    if (pendingDeleteId === id) {
      onDelete(id);
      setPendingDeleteId(null);
    } else {
      setPendingDeleteId(id);
    }
  }

  return (
    <section
      aria-labelledby="records-heading"
      className="card-surface rounded-[14px] p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-end justify-between gap-4 mb-4">
        <div>
          <h2
            id="records-heading"
            className="text-[17px] font-bold text-[var(--text)]"
          >
            Records
          </h2>
          <p className="mt-0.5 text-[13px] text-[var(--text-muted)] font-mono-data">
            Showing {visibleRecords.length} of {records.length} records
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 w-full sm:w-auto sm:min-w-[340px]">
          <div>
            <label
              htmlFor="filter-date-from"
              className="block text-[12px] font-semibold text-[var(--text-muted)] mb-1"
            >
              Removal date from
            </label>
            <input
              id="filter-date-from"
              type="date"
              value={dateRange.from}
              onChange={(e) =>
                setDateRange((prev) => ({ ...prev, from: e.target.value }))
              }
              className="field-control font-mono-data py-2"
            />
          </div>
          <div>
            <label
              htmlFor="filter-date-to"
              className="block text-[12px] font-semibold text-[var(--text-muted)] mb-1"
            >
              to
            </label>
            <input
              id="filter-date-to"
              type="date"
              value={dateRange.to}
              onChange={(e) =>
                setDateRange((prev) => ({ ...prev, to: e.target.value }))
              }
              className="field-control font-mono-data py-2"
            />
          </div>
        </div>
      </div>

      {/* Interactive quick status filter strip */}
      <div
        className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 pb-4 mb-3 border-b border-[var(--border)]"
        role="group"
        aria-label="Filter by status after removal"
      >
        <button
          type="button"
          onClick={() => setColumnFilter('status', '')}
          className={`px-3 py-1.5 rounded-[8px] text-[13px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors border text-center ${
            !filters.status
              ? 'bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent)]'
              : 'bg-[var(--surface-subtle)] border-transparent text-[var(--text-muted)] hover:text-[var(--text)]'
          }`}
        >
          All: <span className="font-mono-data">{visibleRecords.length}</span>
        </button>

        {COMPONENT_STATUSES.map((status) => {
          const active = filters.status === status;
          return (
            <button
              key={status}
              type="button"
              onClick={() =>
                setColumnFilter('status', active ? '' : status)
              }
              aria-pressed={active}
              className={`px-3 py-1.5 rounded-[8px] text-[13px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors border text-center ${STATUS_CLASS[status]} ${
                active ? 'border-current' : 'border-transparent'
              }`}
            >
              {status}: <span className="font-mono-data">{statusCounts[status]}</span>
            </button>
          );
        })}
      </div>

      {/* Horizontally scrollable sticky-header data table */}
      <div className="overflow-auto max-h-[66vh] border border-[var(--border)] rounded-[12px]">
        <table className="w-full min-w-[1380px] border-separate border-spacing-0 text-[13px]">
          <thead>
            <tr>
              <th
                scope="col"
                className="sticky top-0 z-20 h-[40px] px-2.5 py-2 text-left text-[11px] font-semibold tracking-[0.03em] text-[var(--text-muted)] bg-[var(--surface-subtle)] border-b border-[var(--border)] whitespace-nowrap w-[44px]"
              >
                No.
              </th>
              {TABLE_COLUMNS.map((col) => (
                <th
                  key={col.key}
                  scope="col"
                  style={{ minWidth: col.minWidth }}
                  className="sticky top-0 z-20 h-[40px] px-2.5 py-2 text-left text-[11px] font-semibold tracking-[0.03em] text-[var(--text-muted)] bg-[var(--surface-subtle)] border-b border-[var(--border)] whitespace-nowrap"
                >
                  {col.label}
                </th>
              ))}
              <th
                scope="col"
                className="sticky top-0 md:right-0 z-20 md:z-30 h-[40px] px-2.5 py-2 text-left text-[11px] font-semibold tracking-[0.03em] text-[var(--text-muted)] bg-[var(--surface-subtle)] border-b md:border-l border-[var(--border)] whitespace-nowrap w-[132px]"
              >
                Actions
              </th>
            </tr>

            <tr>
              <th className="sticky top-[40px] z-10 px-2 py-1.5 bg-[var(--surface)] border-b border-[var(--border)]" />
              {TABLE_COLUMNS.map((col) => (
                <th
                  key={`filter-${col.key}`}
                  className="sticky top-[40px] z-10 px-1.5 py-1.5 bg-[var(--surface)] border-b border-[var(--border)] font-normal"
                >
                  {col.key === 'status' ? (
                    <select
                      aria-label="Filter by Status After Removal"
                      value={filters.status ?? ''}
                      onChange={(e) => setColumnFilter('status', e.target.value)}
                      className="w-full px-2 py-1 text-[12px] rounded-[6px] border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] focus:outline-none focus:border-[var(--accent)]"
                    >
                      <option value="">All</option>
                      {COMPONENT_STATUSES.map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      aria-label={`Filter by ${col.label}`}
                      placeholder="Filter"
                      value={filters[col.key] ?? ''}
                      onChange={(e) => setColumnFilter(col.key, e.target.value)}
                      className="w-full px-2 py-1 text-[12px] rounded-[6px] border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] focus:outline-none focus:border-[var(--accent)]"
                    />
                  )}
                </th>
              ))}
              <th className="sticky top-[40px] md:right-0 z-10 md:z-20 px-2 py-1.5 bg-[var(--surface)] border-b md:border-l border-[var(--border)]" />
            </tr>
          </thead>

          <tbody>
            {loading ? (
              <tr>
                <td
                  colSpan={TABLE_COLUMNS.length + 2}
                  className="px-4 py-12 text-center text-[13px] text-[var(--text-muted)]"
                >
                  Loading records from Firebase...
                </td>
              </tr>
            ) : visibleRecords.length === 0 ? (
              <tr>
                <td
                  colSpan={TABLE_COLUMNS.length + 2}
                  className="px-4 py-12 text-center text-[var(--text-muted)]"
                >
                  <p className="text-[14px] font-medium text-[var(--text)]">
                    No records found
                  </p>
                  <p className="mt-1 text-[13px]">
                    {records.length === 0
                      ? 'Add your first removed component record or load sample entries to get started.'
                      : 'Adjust or clear your active filters to see matching records.'}
                  </p>
                  <div className="mt-4 flex flex-wrap justify-center gap-2.5">
                    {filtering ? (
                      <button
                        type="button"
                        onClick={handleResetFilters}
                        className="btn-surface px-4 py-2 rounded-[8px] text-[13px] font-semibold cursor-pointer"
                      >
                        Clear filters
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={onAddNew}
                          className="btn-primary px-4 py-2 rounded-[8px] text-[13px] font-semibold cursor-pointer"
                        >
                          Add first record
                        </button>
                        <button
                          type="button"
                          onClick={onLoadSamples}
                          className="btn-surface px-4 py-2 rounded-[8px] text-[13px] font-semibold cursor-pointer"
                        >
                          Load sample records
                        </button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ) : (
              visibleRecords.map((record, index) => {
                const editable = canManageRecord(currentUser, record);
                const confirmingDelete = pendingDeleteId === String(record.id);
                const rowBgClass =
                  index % 2 === 1
                    ? 'bg-[var(--surface-zebra)]'
                    : 'bg-[var(--surface)]';
                return (
                  <tr
                    key={record.id}
                    className={`group ${rowBgClass} hover:bg-[var(--surface-hover)] transition-colors`}
                  >
                    <td className="px-2.5 py-2.5 align-top border-b border-[var(--border)] font-mono-data text-[var(--text-muted)]">
                      {index + 1}
                    </td>

                    {TABLE_COLUMNS.map((col) => {
                      const text = col.getValue(record);
                      if (col.key === 'status') {
                        return (
                          <td
                            key={col.key}
                            className="px-2.5 py-2.5 align-top border-b border-[var(--border)]"
                          >
                            <span
                              className={`inline-block px-2.5 py-0.5 rounded-[6px] text-[12px] font-semibold whitespace-nowrap ${STATUS_CLASS[record.status]}`}
                            >
                              {text}
                            </span>
                          </td>
                        );
                      }
                      return (
                        <td
                          key={col.key}
                          className={`px-2.5 py-2.5 align-top border-b border-[var(--border)] text-[var(--text)] ${
                            col.isMono ? 'font-mono-data whitespace-nowrap' : ''
                          } ${col.key === 'reason' ? 'max-w-[260px] leading-snug' : ''}`}
                        >
                          {text || (
                            <span className="text-[var(--text-muted)]">—</span>
                          )}
                        </td>
                      );
                    })}

                    <td
                      className={`md:sticky md:right-0 md:z-10 px-2.5 py-2 align-top border-b md:border-l border-[var(--border)] whitespace-nowrap ${rowBgClass} group-hover:bg-[var(--surface-hover)] transition-colors`}
                    >
                      {editable ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            aria-label={`Edit ${record.name} (${record.sn})`}
                            onClick={() => {
                              setPendingDeleteId(null);
                              onEdit(record);
                            }}
                            className="btn-surface px-2.5 py-1 rounded-[7px] text-[12px] font-semibold whitespace-nowrap cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            aria-label={
                              confirmingDelete
                                ? `Confirm delete ${record.name} (${record.sn})`
                                : `Delete ${record.name} (${record.sn})`
                            }
                            onClick={() => handleDeleteClick(String(record.id))}
                            onBlur={() => {
                              if (confirmingDelete) setPendingDeleteId(null);
                            }}
                            className={`px-2.5 py-1 rounded-[7px] text-[12px] font-semibold whitespace-nowrap cursor-pointer transition-colors border ${
                              confirmingDelete
                                ? 'bg-[var(--bad-bg)] border-[var(--bad-text)] text-[var(--bad-text)]'
                                : 'btn-surface text-[var(--bad-text)]'
                            }`}
                          >
                            {confirmingDelete ? 'Confirm?' : 'Delete'}
                          </button>
                        </div>
                      ) : (
                        <span className="text-[12px] text-[var(--text-muted)]">
                          Read only
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={handleResetFilters}
          disabled={!filtering}
          className="btn-surface px-4 py-2 rounded-[9px] text-[14px] font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Clear filters</span>
        </button>

        <button
          type="button"
          onClick={() => onExportCsv(visibleRecords)}
          className="btn-surface px-4 py-2 rounded-[9px] text-[14px] font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Download CSV</span>
        </button>
      </div>
    </section>
  );
}
