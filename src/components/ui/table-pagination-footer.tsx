import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface TablePaginationFooterProps {
  from: number | null;
  to: number | null;
  total: number;
  currentPage: number;
  lastPage: number;
  perPage: number;
  onPageChange: (page: number) => void;
  onPerPageChange: (perPage: number) => void;
  perPageOptions?: number[];
}

export const TablePaginationFooter: React.FC<TablePaginationFooterProps> = ({
  from,
  to,
  total,
  currentPage,
  lastPage,
  perPage,
  onPageChange,
  onPerPageChange,
  perPageOptions = [15, 25, 50],
}) => {
  const safeLastPage = Math.max(1, lastPage);

  return (
    <div className="px-4 sm:px-6 py-3 border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[var(--text-secondary)] tabular-nums shrink-0">
      <div className="flex items-center gap-3">
        <span>
          <strong className="text-[var(--text-primary)]">{from ?? 0}</strong>–
          <strong className="text-[var(--text-primary)]">{to ?? 0}</strong> of{' '}
          <strong className="text-[var(--text-primary)]">{total}</strong>
        </span>

        <div className="hidden sm:flex items-center gap-1.5">
          <span>Per page</span>
          <select
            value={perPage}
            onChange={(e) => onPerPageChange(Number(e.target.value))}
            className="h-7 bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded px-2 text-xs text-[var(--text-primary)] focus:outline-none cursor-pointer"
          >
            {perPageOptions.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage <= 1}
          className="p-1 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] disabled:opacity-40 disabled:cursor-not-allowed text-[var(--text-primary)] transition-colors cursor-pointer"
          title="Previous page"
        >
          <ChevronLeft className="size-4" />
        </button>

        <span className="px-2.5 font-medium text-[var(--text-primary)]">
          {currentPage} / {safeLastPage}
        </span>

        <button
          type="button"
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage >= safeLastPage}
          className="p-1 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] disabled:opacity-40 disabled:cursor-not-allowed text-[var(--text-primary)] transition-colors cursor-pointer"
          title="Next page"
        >
          <ChevronRight className="size-4" />
        </button>
      </div>
    </div>
  );
};
