import React, { useCallback, useLayoutEffect, useRef, useState } from 'react';

interface StickyHeaderTableProps {
  colgroup: React.ReactNode;
  header: React.ReactNode;
  body: React.ReactNode;
  footer?: React.ReactNode;
  wrapperClassName?: string;
  tableClassName?: string;
  bodyContainerClassName?: string;
  tableKey?: string;
}

export const StickyHeaderTable: React.FC<StickyHeaderTableProps> = ({
  colgroup,
  header,
  body,
  footer,
  wrapperClassName = 'bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl overflow-hidden flex flex-col',
  tableClassName = '',
  bodyContainerClassName = '',
  tableKey,
}) => {
  const headerScrollRef = useRef<HTMLDivElement>(null);
  const bodyScrollRef = useRef<HTMLDivElement>(null);
  const bodyTableRef = useRef<HTMLTableElement>(null);
  const [scrollbarWidth, setScrollbarWidth] = useState(0);

  const measureScrollbar = useCallback(() => {
    const bodyEl = bodyScrollRef.current;
    if (!bodyEl) return;
    const nextWidth = Math.max(0, bodyEl.offsetWidth - bodyEl.clientWidth);
    setScrollbarWidth((prev) => (prev === nextWidth ? prev : nextWidth));
  }, []);

  useLayoutEffect(() => {
    const bodyEl = bodyScrollRef.current;
    const bodyTableEl = bodyTableRef.current;
    if (!bodyEl) return;

    measureScrollbar();

    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      measureScrollbar();
    });
    observer.observe(bodyEl);
    if (bodyTableEl) observer.observe(bodyTableEl);

    return () => observer.disconnect();
  }, [measureScrollbar, body]);

  const handleBodyScroll = (e: React.UIEvent<HTMLDivElement>) => {
    if (headerScrollRef.current) {
      headerScrollRef.current.scrollLeft = e.currentTarget.scrollLeft;
    }
  };

  return (
    <div key={tableKey} className={wrapperClassName}>
      {/* Fixed Header Bar — sits outside the body scroll container so scrollbars never clip the header */}
      <div className="shrink-0 bg-[var(--bg-table-header)] border-b border-[var(--border-strong)]">
        <div
          ref={headerScrollRef}
          className="overflow-hidden"
          style={scrollbarWidth > 0 ? { marginRight: `${scrollbarWidth}px` } : undefined}
        >
          <table className={`w-full text-left border-collapse table-fixed ${tableClassName}`}>
            {colgroup}
            <thead className="text-[var(--brand-nav-text)]">{header}</thead>
          </table>
        </div>
      </div>

      {/* Scrollable Table Body */}
      <div
        ref={bodyScrollRef}
        onScroll={handleBodyScroll}
        className={`overflow-auto table-body-scroll flex-1 ${bodyContainerClassName}`}
      >
        <table
          ref={bodyTableRef}
          className={`w-full text-left border-collapse table-fixed ${tableClassName}`}
        >
          {colgroup}
          <tbody className="divide-y divide-[var(--border-subtle)] text-xs text-[var(--text-primary)]">
            {body}
          </tbody>
        </table>
      </div>

      {footer}
    </div>
  );
};
