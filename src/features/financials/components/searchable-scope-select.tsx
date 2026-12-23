import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';

export interface SearchableScopeOption {
  id: number;
  code: string;
  name: string;
}

interface SearchableScopeSelectProps {
  ariaLabel: string;
  options: SearchableScopeOption[];
  value: number | null;
  onChange: (id: number | null) => void;
  searchPlaceholder: string;
  emptyLabel: string;
  noResultsLabel: string;
  className?: string;
}

export function SearchableScopeSelect({
  ariaLabel,
  options,
  value,
  onChange,
  searchPlaceholder,
  emptyLabel,
  noResultsLabel,
  className = 'w-[260px] max-w-full',
}: SearchableScopeSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selectedOption = useMemo(
    () => options.find((opt) => opt.id === value) ?? null,
    [options, value]
  );

  const filteredOptions = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return options;
    return options.filter(
      (opt) =>
        opt.code.toLowerCase().includes(trimmed) ||
        opt.name.toLowerCase().includes(trimmed) ||
        `${opt.code} · ${opt.name}`.toLowerCase().includes(trimmed)
    );
  }, [options, query]);

  useEffect(() => {
    if (!isOpen) return;

    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 0);

    const handleClickOutside = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
        setQuery('');
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        setQuery('');
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen]);

  const safeHighlightedIndex =
    filteredOptions.length === 0
      ? -1
      : Math.min(highlightedIndex, filteredOptions.length - 1);

  const handleSelect = (id: number) => {
    onChange(id);
    setIsOpen(false);
    setQuery('');
  };

  const handleToggle = () => {
    if (isOpen) {
      setIsOpen(false);
      setQuery('');
    } else {
      const selectedIdx = options.findIndex((opt) => opt.id === value);
      setHighlightedIndex(selectedIdx >= 0 ? selectedIdx : 0);
      setIsOpen(true);
    }
  };

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={handleToggle}
        className="w-full h-9 px-3 bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] border border-[var(--border-strong)] rounded-lg text-xs font-medium text-[var(--text-primary)] flex items-center justify-between gap-2 focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] transition-colors cursor-pointer"
      >
        <span className="truncate">
          {selectedOption
            ? `${selectedOption.code} · ${selectedOption.name}`
            : emptyLabel}
        </span>
        <ChevronDown
          className={`size-3.5 text-[var(--text-secondary)] shrink-0 transition-transform ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div
          role="listbox"
          aria-label={ariaLabel}
          className="absolute left-0 mt-1.5 z-40 w-full min-w-[260px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl shadow-[var(--shadow-card)] overflow-hidden"
        >
          <div className="p-2 border-b border-[var(--border-subtle)]">
            <div className="relative flex items-center">
              <Search className="size-3.5 text-[var(--text-muted)] absolute left-2.5 pointer-events-none" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setHighlightedIndex(0);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    if (filteredOptions.length > 0) {
                      setHighlightedIndex((prev) =>
                        prev + 1 < filteredOptions.length ? prev + 1 : 0
                      );
                    }
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    if (filteredOptions.length > 0) {
                      setHighlightedIndex((prev) =>
                        prev - 1 >= 0 ? prev - 1 : filteredOptions.length - 1
                      );
                    }
                  } else if (
                    e.key === 'Enter' &&
                    safeHighlightedIndex >= 0 &&
                    filteredOptions[safeHighlightedIndex]
                  ) {
                    e.preventDefault();
                    handleSelect(filteredOptions[safeHighlightedIndex].id);
                  }
                }}
                placeholder={searchPlaceholder}
                className="w-full h-8 pl-8 pr-7 bg-[var(--bg-canvas)] border border-[var(--border-subtle)] rounded-lg text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/20 focus:border-[var(--cta)]"
              />
              {query && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => {
                    setQuery('');
                    setHighlightedIndex(0);
                    inputRef.current?.focus();
                  }}
                  className="absolute right-2 p-0.5 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="max-h-60 overflow-y-auto py-1">
            {options.length === 0 ? (
              <div className="px-3 py-4 text-center text-xs text-[var(--text-muted)]">
                {emptyLabel}
              </div>
            ) : filteredOptions.length === 0 ? (
              <div className="px-3 py-4 text-center text-xs text-[var(--text-muted)]">
                {noResultsLabel}
              </div>
            ) : (
              filteredOptions.map((opt, idx) => {
                const isSelected = opt.id === value;
                const isHighlighted = idx === safeHighlightedIndex;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setHighlightedIndex(idx)}
                    onClick={() => handleSelect(opt.id)}
                    className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[var(--brand-nav-bg)] text-[var(--brand-nav-text)] font-semibold'
                        : isHighlighted
                        ? 'bg-[var(--bg-hover)] text-[var(--text-primary)]'
                        : 'text-[var(--text-primary)]'
                    }`}
                  >
                    <span className="truncate">
                      <span className="font-mono text-[11px] opacity-80">
                        {opt.code}
                      </span>
                      <span className="mx-1.5 opacity-50">·</span>
                      <span>{opt.name}</span>
                    </span>
                    {isSelected && (
                      <Check className="size-3.5 shrink-0 text-[var(--brand-nav-text)]" />
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
