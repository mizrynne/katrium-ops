import React, { useState, useRef, useEffect } from 'react';
import { Filter, RotateCcw } from 'lucide-react';

interface FilterPopoverProps {
  activeCount: number;
  onReset?: () => void;
  title?: string;
  children: React.ReactNode;
}

export const FilterPopover: React.FC<FilterPopoverProps> = ({
  activeCount,
  onReset,
  title = 'Filters',
  children,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen]);

  const hasActive = activeCount > 0;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        className={`h-10 px-3 border text-xs font-medium rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-2xs ${
          hasActive || isOpen
            ? 'bg-[var(--brand-nav-bg)] border-[var(--brand-nav-border)] text-[var(--brand-nav-text)]'
            : 'bg-[var(--bg-surface)] border-[var(--border-strong)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)]'
        }`}
        title={title}
      >
        <Filter className="size-3.5 shrink-0" />
        <span className="hidden sm:inline">{title}</span>
        {hasActive && (
          <span className="ml-0.5 px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-[var(--brand-solid)] text-[var(--cta-fg)] tabular-nums leading-none">
            {activeCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-label={title}
          className="absolute right-0 top-full mt-2 z-40 w-72 sm:w-80 max-w-[calc(100vw-2rem)] bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl shadow-[var(--shadow-card)] overflow-hidden"
        >
          <div className="px-4 py-2.5 bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] flex items-center justify-between">
            <span className="text-[11px] font-medium text-[var(--text-secondary)] uppercase tracking-wider">
              {title}
            </span>

            {hasActive && onReset && (
              <button
                type="button"
                onClick={onReset}
                className="text-[11px] font-medium text-[var(--brand)] hover:text-[var(--text-primary)] flex items-center gap-1 transition-colors cursor-pointer"
              >
                <RotateCcw className="size-3" />
                <span>Reset</span>
              </button>
            )}
          </div>

          <div className="p-4 space-y-4">{children}</div>
        </div>
      )}
    </div>
  );
};
