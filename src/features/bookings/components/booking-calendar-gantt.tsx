import { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Building,
  ShieldAlert,
} from 'lucide-react';
import type { Booking } from '../types';
import { getOtaConfig } from '../types';
import type { Unit } from '@/features/units/types';
import { useAuthStore } from '@/stores/use-auth-store';

interface BookingCalendarGanttProps {
  currentDate: Date;
  onDateChange: (newDate: Date) => void;
  units: Unit[];
  bookings: Booking[];
  onSelectBooking: (booking: Booking) => void;
  onCreateBookingAt: (unitId: number, checkInDate: string, checkOutDate?: string) => void;
  onUpdateBookingDates?: (
    booking: Booking,
    updates: { unit_id?: number; check_in?: string; check_out?: string }
  ) => Promise<void>;
  conflictBookingId?: number | null;
}

type BarDragMode = 'move' | 'resize-left' | 'resize-right';

interface BarDragState {
  booking: Booking;
  mode: BarDragMode;
  startX: number;
  dayWidthPx: number;
  dayDelta: number;
  targetUnitId: number;
  hasMoved: boolean;
}

function shiftIsoDateTime(isoStr: string, deltaDays: number): string {
  const [datePart, timePart] = isoStr.split('T');
  const [y, m, d] = datePart.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}T${timePart || '14:00:00'}`;
}

function daysBetweenDates(startIso: string, endIso: string): number {
  const [sy, sm, sd] = startIso.slice(0, 10).split('-').map(Number);
  const [ey, em, ed] = endIso.slice(0, 10).split('-').map(Number);
  const startUtc = Date.UTC(sy, sm - 1, sd);
  const endUtc = Date.UTC(ey, em - 1, ed);
  return Math.round((endUtc - startUtc) / (1000 * 60 * 60 * 24));
}

export function BookingCalendarGantt({
  currentDate,
  onDateChange,
  units,
  bookings,
  onSelectBooking,
  onCreateBookingAt,
  onUpdateBookingDates,
  conflictBookingId,
}: BookingCalendarGanttProps) {
  const { user } = useAuthStore();
  const canManageBookings = Boolean(user?.permissions.includes('manage:bookings'));
  const canManageUnits = Boolean(user?.permissions.includes('manage:units'));
  const isStaff = canManageBookings || canManageUnits;

  const [dragSelecting, setDragSelecting] = useState<{
    unitId: number;
    startDay: number;
    currentDay: number;
  } | null>(null);

  const [barDrag, setBarDrag] = useState<BarDragState | null>(null);
  const [hoveredDay, setHoveredDay] = useState<number | null>(null);
  const justDraggedRef = useRef(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const todayHeaderRef = useRef<HTMLDivElement>(null);
  const hasInitialScrolledRef = useRef(false);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const daysInMonth = useMemo(() => {
    return new Date(year, month + 1, 0).getDate();
  }, [year, month]);

  const daysArray = useMemo(() => {
    const today = new Date();
    return Array.from({ length: daysInMonth }, (_, i) => {
      const d = new Date(year, month, i + 1);
      return {
        dayNumber: i + 1,
        dateStr: `${year}-${String(month + 1).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`,
        dayName: d.toLocaleDateString('en-US', { weekday: 'short' }),
        isWeekend: d.getDay() === 0 || d.getDay() === 6,
        isToday:
          today.getFullYear() === year &&
          today.getMonth() === month &&
          today.getDate() === i + 1,
      };
    });
  }, [year, month, daysInMonth]);

  const hasTodayInMonth = useMemo(
    () => daysArray.some((d) => d.isToday),
    [daysArray]
  );

  useEffect(() => {
    if (!hasTodayInMonth) return;
    const el = todayHeaderRef.current;
    const container = containerRef.current;
    if (!el || !container) return;

    const stickyLeftWidth = 256; // w-64
    const visibleTimelineWidth = Math.max(0, container.clientWidth - stickyLeftWidth);
    const targetScrollLeft = Math.max(
      0,
      el.offsetLeft - stickyLeftWidth - visibleTimelineWidth / 2 + el.offsetWidth / 2
    );
    container.scrollTo({
      left: targetScrollLeft,
      behavior: hasInitialScrolledRef.current ? 'smooth' : 'auto',
    });
    hasInitialScrolledRef.current = true;
  }, [year, month, hasTodayInMonth]);

  const propertyGroups = useMemo(() => {
    const groups = new Map<number, { propertyName: string; units: Unit[] }>();

    units.forEach((u) => {
      const pId = u.property_id || 0;
      const pName = u.property?.name || 'Assigned Units';
      if (!groups.has(pId)) {
        groups.set(pId, { propertyName: pName, units: [] });
      }
      groups.get(pId)!.units.push(u);
    });

    return Array.from(groups.values());
  }, [units]);

  const handlePrevMonth = () => {
    onDateChange(new Date(year, month - 1, 1));
  };

  const handleNextMonth = () => {
    onDateChange(new Date(year, month + 1, 1));
  };

  const handleToday = () => {
    onDateChange(new Date());
  };

  const monthYearLabel = useMemo(() => {
    return new Date(year, month, 1).toLocaleDateString('en-US', {
      month: 'short',
      year: 'numeric',
    });
  }, [year, month]);

  const updateHoveredDayFromPointer = useCallback(
    (e: React.MouseEvent<HTMLElement>) => {
      const row = e.currentTarget.closest('[data-timeline-row]') as HTMLElement | null;
      if (!row) return;
      const rect = row.getBoundingClientRect();
      if (rect.width <= 0) return;
      const ratio = (e.clientX - rect.left) / rect.width;
      const dayIdx = Math.min(daysInMonth, Math.max(1, Math.floor(ratio * daysInMonth) + 1));
      setHoveredDay(dayIdx);
    },
    [daysInMonth]
  );

  const handleMouseDownCell = (unitId: number, dayNumber: number) => {
    if (!canManageBookings) return;
    setDragSelecting({ unitId, startDay: dayNumber, currentDay: dayNumber });
  };

  const handleMouseEnterCell = (unitId: number, dayNumber: number) => {
    if (!dragSelecting || dragSelecting.unitId !== unitId) return;
    setDragSelecting((prev) => (prev ? { ...prev, currentDay: dayNumber } : null));
  };

  const handleCellMouseUp = useCallback(() => {
    if (!dragSelecting) return;
    const { unitId, startDay, currentDay } = dragSelecting;
    const minDay = Math.min(startDay, currentDay);
    const maxDay = Math.max(startDay, currentDay);

    const checkInDateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(minDay).padStart(2, '0')}`;
    let checkOutDateStr: string;

    if (minDay === maxDay) {
      const nextDay = minDay + 1;
      if (nextDay <= daysInMonth) {
        checkOutDateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(nextDay).padStart(2, '0')}`;
      } else {
        const nextMonthDate = new Date(year, month + 1, 1);
        checkOutDateStr = `${nextMonthDate.getFullYear()}-${String(nextMonthDate.getMonth() + 1).padStart(2, '0')}-01`;
      }
    } else {
      checkOutDateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(maxDay).padStart(2, '0')}`;
    }

    onCreateBookingAt(unitId, checkInDateStr, checkOutDateStr);
    setDragSelecting(null);
  }, [dragSelecting, year, month, daysInMonth, onCreateBookingAt]);

  const handleStartBarDrag = (
    e: React.MouseEvent,
    booking: Booking,
    mode: BarDragMode
  ) => {
    if (!canManageBookings || booking.ota_source !== 'direct' || !onUpdateBookingDates) {
      return;
    }
    if (e.button !== 0) return;

    e.stopPropagation();
    e.preventDefault();

    const timelineRow = (e.currentTarget as HTMLElement).closest('[data-timeline-row]') as HTMLElement | null;
    const timelineWidth = timelineRow?.getBoundingClientRect().width || 800;
    const dayWidthPx = Math.max(20, timelineWidth / daysInMonth);

    setBarDrag({
      booking,
      mode,
      startX: e.clientX,
      dayWidthPx,
      dayDelta: 0,
      targetUnitId: booking.unit_id,
      hasMoved: false,
    });
  };

  const getDraggedDates = useCallback((drag: BarDragState) => {
    const { booking, mode, dayDelta } = drag;
    const stayNights = Math.max(1, daysBetweenDates(booking.check_in, booking.check_out));

    if (mode === 'move') {
      return {
        check_in: shiftIsoDateTime(booking.check_in, dayDelta),
        check_out: shiftIsoDateTime(booking.check_out, dayDelta),
      };
    }

    if (mode === 'resize-left') {
      const clampedDelta = Math.min(dayDelta, stayNights - 1);
      return {
        check_in: shiftIsoDateTime(booking.check_in, clampedDelta),
        check_out: booking.check_out,
      };
    }

    const clampedDelta = Math.max(dayDelta, -(stayNights - 1));
    return {
      check_in: booking.check_in,
      check_out: shiftIsoDateTime(booking.check_out, clampedDelta),
    };
  }, []);

  useEffect(() => {
    if (!barDrag) return;

    const handleMouseMove = (e: MouseEvent) => {
      const dx = e.clientX - barDrag.startX;
      const dayDelta = Math.round(dx / barDrag.dayWidthPx);

      let nextUnitId = barDrag.targetUnitId;
      if (barDrag.mode === 'move') {
        const el = document.elementFromPoint(e.clientX, e.clientY);
        const unitRow = el?.closest('[data-unit-id]') as HTMLElement | null;
        if (unitRow) {
          const hoveredId = Number(unitRow.getAttribute('data-unit-id'));
          const hoveredUnit = units.find((u) => u.id === hoveredId);
          if (hoveredUnit && hoveredUnit.is_active && hoveredUnit.beds24_room_id) {
            nextUnitId = hoveredId;
          }
        }
      }

      const movedEnough =
        barDrag.hasMoved ||
        Math.abs(dx) >= 4 ||
        nextUnitId !== barDrag.booking.unit_id;

      setBarDrag((prev) =>
        prev
          ? {
              ...prev,
              dayDelta,
              targetUnitId: nextUnitId,
              hasMoved: movedEnough,
            }
          : null
      );
    };

    const handleMouseUpBar = () => {
      const current = barDrag;
      setBarDrag(null);

      if (!current.hasMoved) {
        return;
      }

      justDraggedRef.current = true;
      setTimeout(() => {
        justDraggedRef.current = false;
      }, 60);

      const { check_in, check_out } = getDraggedDates(current);
      const updates: { unit_id?: number; check_in?: string; check_out?: string } = {};

      if (current.targetUnitId !== current.booking.unit_id) {
        updates.unit_id = current.targetUnitId;
      }
      if (check_in !== current.booking.check_in) {
        updates.check_in = check_in;
      }
      if (check_out !== current.booking.check_out) {
        updates.check_out = check_out;
      }

      if (
        Object.keys(updates).length > 0 &&
        daysBetweenDates(check_in, check_out) >= 1
      ) {
        void onUpdateBookingDates?.(current.booking, updates);
      }
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUpBar);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUpBar);
    };
  }, [barDrag, units, getDraggedDates, onUpdateBookingDates]);

  useEffect(() => {
    window.addEventListener('mouseup', handleCellMouseUp);
    return () => window.removeEventListener('mouseup', handleCellMouseUp);
  }, [handleCellMouseUp]);

  const calculateBarPosition = (booking: Booking) => {
    const parseWallClock = (isoStr: string) => {
      const parts = isoStr.split('T');
      const dateParts = parts[0].split('-').map(Number);
      const timeParts = (parts[1] || '12:00:00').split(':').map(Number);
      return new Date(dateParts[0], dateParts[1] - 1, dateParts[2], timeParts[0], timeParts[1]);
    };

    const inDate = parseWallClock(booking.check_in);
    const outDate = parseWallClock(booking.check_out);

    const monthStart = new Date(year, month, 1, 0, 0, 0);
    const monthEnd = new Date(year, month, daysInMonth, 23, 59, 59);

    if (outDate < monthStart || inDate > monthEnd) {
      return null;
    }

    let startDayOffset: number;
    if (inDate < monthStart) {
      startDayOffset = 0;
    } else {
      const dayIndex = inDate.getDate() - 1;
      const hour = inDate.getHours();
      const fraction = hour >= 13 ? 0.5 : 0.0;
      startDayOffset = dayIndex + fraction;
    }

    let endDayOffset: number;
    if (outDate > monthEnd) {
      endDayOffset = daysInMonth;
    } else {
      const dayIndex = outDate.getDate() - 1;
      const hour = outDate.getHours();
      const fraction = hour <= 12 ? 0.5 : 1.0;
      endDayOffset = dayIndex + fraction;
    }

    const durationDays = Math.max(0.4, endDayOffset - startDayOffset);
    const leftPercent = (startDayOffset / daysInMonth) * 100;
    const widthPercent = (durationDays / daysInMonth) * 100;

    return {
      left: `${leftPercent}%`,
      width: `${widthPercent}%`,
      startsBeforeMonth: inDate < monthStart,
      endsAfterMonth: outDate > monthEnd,
    };
  };

  return (
    <div className="flex flex-col h-full bg-[var(--bg-surface)] rounded-xl border border-[var(--border-subtle)] overflow-hidden select-none">
      {/* Top Calendar Toolbar */}
      <div className="px-5 py-3 border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1 bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-lg p-0.5">
            <button
              type="button"
              onClick={handlePrevMonth}
              className="p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] rounded-md transition-colors cursor-pointer"
              title="Previous Month"
            >
              <ChevronLeft className="size-4" />
            </button>
            <span className="w-24 text-center px-2 py-1 font-serif font-semibold text-[var(--text-primary)] text-sm whitespace-nowrap">
              {monthYearLabel}
            </span>
            <button
              type="button"
              onClick={handleNextMonth}
              className="p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] rounded-md transition-colors cursor-pointer"
              title="Next Month"
            >
              <ChevronRight className="size-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleToday}
            className="px-3 py-1.5 bg-[var(--bg-surface)] border border-[var(--border-strong)] hover:bg-[var(--bg-subtle)] text-[var(--text-primary)] text-xs font-medium rounded-lg transition-colors cursor-pointer"
          >
            Today
          </button>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-3.5 text-xs text-[var(--text-secondary)]">
          <div className="flex items-center gap-1.5">
            <span className={`size-2.5 rounded-xs ${getOtaConfig('direct').legendDot} inline-block`} />
            <span>Ktrium</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className={`size-2.5 rounded-xs ${getOtaConfig('airbnb').legendDot} inline-block`} />
            <span>Airbnb</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className={`size-2.5 rounded-xs ${getOtaConfig('booking').legendDot} inline-block`} />
            <span>Booking.com</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className={`size-2.5 rounded-xs ${getOtaConfig('agoda').legendDot} inline-block`} />
            <span>Agoda</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-xs bg-[var(--bg-subtle)] border border-l-[3px] border-[var(--border-strong)] border-l-[var(--text-muted)] inline-block" />
            <span>Block</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-xs bg-[var(--bg-surface)] border border-dashed border-[var(--warn-text)] inline-block" />
            <span>Pending</span>
          </div>
          {bookings.some((b) => b.status === 'canceled') && (
            <div className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-xs bg-[var(--danger-wash)] border border-dashed border-[var(--danger)] inline-block" />
              <span>Cancelled</span>
            </div>
          )}
        </div>
      </div>

      {/* Main Gantt Grid Scroll Area */}
      <div
        ref={containerRef}
        onMouseLeave={() => setHoveredDay(null)}
        className="flex-1 overflow-auto relative"
      >
        <div className="w-max min-w-full flex flex-col">
          {/* Header Row: Unit Column + Days Columns */}
          <div className="flex sticky top-0 z-40 bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)]/80">
            <div className="w-64 min-w-64 p-3 font-medium text-[11px] text-[var(--text-secondary)] uppercase tracking-wider border-r border-[var(--border-subtle)]/75 shrink-0 sticky left-0 z-50 bg-[var(--bg-subtle)] shadow-[2px_0_5px_-2px_rgba(0,0,0,0.08)] flex items-center justify-between">
              <span>Property &amp; Units</span>
              <span className="text-[11px] text-[var(--text-muted)] font-normal tabular-nums">
                {units.length}
              </span>
            </div>

            <div className="flex-1 min-w-max flex">
              {daysArray.map((day) => {
                const isHoveredCol = hoveredDay === day.dayNumber;
                return (
                  <div
                    key={day.dayNumber}
                    ref={day.isToday ? todayHeaderRef : undefined}
                    onMouseEnter={() => setHoveredDay(day.dayNumber)}
                    className={`flex-1 min-w-[44px] py-2 px-1.5 text-center border-r border-[var(--border-subtle)]/40 last:border-r-0 transition-colors ${
                      day.isToday
                        ? 'bg-[var(--brand-solid)] text-[var(--cta-fg)] font-semibold rounded-t-lg'
                        : isHoveredCol
                        ? 'bg-[var(--bg-hover)]/65 text-[var(--text-primary)]'
                        : day.isWeekend
                        ? 'bg-[var(--bg-weekend)]/55 text-[var(--text-muted)]'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    <div
                      className={`text-[10px] font-medium uppercase leading-none ${
                        day.isToday ? 'text-[var(--cta-fg)]/85' : ''
                      }`}
                    >
                      {day.dayName}
                    </div>
                    <div
                      className={`text-xs mt-1 tabular-nums ${
                        day.isToday ? 'text-[var(--cta-fg)] font-bold' : 'font-medium text-[var(--text-primary)]'
                      }`}
                    >
                      {day.dayNumber}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Units Grouped by Property + Single Continuous Today Line */}
          <div className="relative z-0 flex flex-col">
            {hasTodayInMonth && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-64 right-0 z-[15] flex"
              >
                {daysArray.map((day) => (
                  <div key={day.dayNumber} className="flex-1 min-w-[44px] relative">
                    {day.isToday && (
                      <span className="absolute inset-y-0 left-1/2 -translate-x-1/2 border-l-2 border-dotted border-[var(--brand)]" />
                    )}
                  </div>
                ))}
              </div>
            )}

          {propertyGroups.map((group, groupIdx) => (
            <div key={groupIdx} className="border-b border-[var(--border-subtle)]/75">
              <div className="flex bg-[color-mix(in_oklab,var(--bg-subtle)_65%,var(--bg-surface))] border-b border-[var(--border-subtle)]/70">
                <div className="w-64 min-w-64 px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] flex items-center gap-1.5 border-r border-[var(--border-subtle)]/75 shrink-0 sticky left-0 z-[35] bg-[var(--bg-subtle)] shadow-[2px_0_5px_-2px_rgba(0,0,0,0.07)]">
                  <Building className="size-3.5 text-[var(--brand)] shrink-0" />
                  <span className="truncate">{group.propertyName}</span>
                </div>
                <div className="flex-1 min-w-max flex bg-[var(--bg-subtle)]/40">
                  {daysArray.map((day) => (
                    <div
                      key={day.dayNumber}
                      className="flex-1 min-w-[44px]"
                    />
                  ))}
                </div>
              </div>

              {group.units.map((unit) => {
                const isLinked = isStaff ? Boolean(unit.beds24_room_id) : true;
                const isSubUnit = Boolean(unit.parent_id);
                const isDragTargetRow = Boolean(
                  barDrag && barDrag.hasMoved && barDrag.targetUnitId === unit.id
                );

                const rowBookings = bookings
                  .filter((b) => {
                    if (barDrag && barDrag.hasMoved && barDrag.booking.id === b.id) {
                      return barDrag.targetUnitId === unit.id;
                    }
                    return b.unit_id === unit.id;
                  })
                  .map((b) => {
                    if (barDrag && barDrag.hasMoved && barDrag.booking.id === b.id) {
                      const draggedDates = getDraggedDates(barDrag);
                      return {
                        ...b,
                        unit_id: barDrag.targetUnitId,
                        check_in: draggedDates.check_in,
                        check_out: draggedDates.check_out,
                        nights: Math.max(1, daysBetweenDates(draggedDates.check_in, draggedDates.check_out)),
                      };
                    }
                    return b;
                  });

                return (
                  <div
                    key={unit.id}
                    data-unit-id={unit.id}
                    className={`flex border-b border-[var(--border-subtle)]/60 last:border-b-0 group hover:bg-[var(--bg-hover)]/35 transition-colors relative ${
                      !isLinked ? 'bg-[var(--bg-subtle)]/25' : ''
                    } ${isDragTargetRow ? 'bg-[var(--sage-wash)]/60' : ''}`}
                  >
                    {/* Left Sticky Unit Column */}
                    <div
                      className={`w-64 min-w-64 p-3 border-r border-[var(--border-subtle)]/75 shrink-0 sticky left-0 z-[35] shadow-[2px_0_5px_-2px_rgba(0,0,0,0.07)] flex flex-col justify-center transition-colors ${
                        isDragTargetRow
                          ? 'bg-[color-mix(in_oklab,var(--sage-wash)_60%,var(--bg-surface))]'
                          : !isLinked
                          ? 'bg-[color-mix(in_oklab,var(--bg-subtle)_25%,var(--bg-surface))] group-hover:bg-[color-mix(in_oklab,var(--bg-hover)_75%,var(--bg-surface))]'
                          : 'bg-[var(--bg-surface)] group-hover:bg-[color-mix(in_oklab,var(--bg-hover)_75%,var(--bg-surface))]'
                      }`}
                    >
                      <div className={!isLinked ? 'opacity-65' : ''}>
                        <div className="flex items-center gap-1.5">
                          {isSubUnit && (
                            <span className="text-[11px] text-[var(--text-muted)] font-mono">└─</span>
                          )}
                          <h4 className="text-xs font-medium text-[var(--text-primary)] truncate" title={unit.name}>
                            {unit.name}
                          </h4>
                        </div>

                        <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-[var(--text-muted)] tabular-nums">
                          <span>Cap {unit.capacity}</span>
                          {isStaff && (
                            <>
                              <span>·</span>
                              {!isLinked ? (
                                <span
                                  className="text-[var(--warn-text)] font-medium"
                                  title="Cannot accept bookings without Beds24 room link"
                                >
                                  Unlinked
                                </span>
                              ) : (
                                <span className="font-mono">{unit.beds24_room_id}</span>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Timeline Day Cells Area */}
                    <div data-timeline-row className="flex-1 min-w-max flex relative h-14">
                      {daysArray.map((day) => {
                        const isDragSelected =
                          dragSelecting &&
                          dragSelecting.unitId === unit.id &&
                          day.dayNumber >= Math.min(dragSelecting.startDay, dragSelecting.currentDay) &&
                          day.dayNumber <= Math.max(dragSelecting.startDay, dragSelecting.currentDay);
                        const isHoveredCol = hoveredDay === day.dayNumber;

                        return (
                          <div
                            key={day.dayNumber}
                            onMouseDown={() => isLinked && handleMouseDownCell(unit.id, day.dayNumber)}
                            onMouseEnter={() => {
                              setHoveredDay(day.dayNumber);
                              if (isLinked) handleMouseEnterCell(unit.id, day.dayNumber);
                            }}
                            className={`flex-1 min-w-[44px] px-1.5 border-r border-[var(--border-subtle)]/35 last:border-r-0 relative transition-colors ${
                              isDragSelected
                                ? 'bg-[var(--cta)]/22'
                                : isHoveredCol
                                ? 'bg-[var(--bg-hover)]/40'
                                : day.isWeekend
                                ? 'bg-[var(--bg-weekend)]/70'
                                : ''
                            } ${isLinked && canManageBookings ? 'cursor-pointer hover:bg-[var(--cta)]/12' : ''}`}
                            title={
                              isLinked && canManageBookings
                                ? `Click or drag to book ${day.dateStr}`
                                : undefined
                            }
                          />
                        );
                      })}

                      {/* Rendered Booking Bars */}
                      <div className="absolute inset-y-1.5 inset-x-0 pointer-events-none">
                        {rowBookings.map((b) => {
                          const pos = calculateBarPosition(b);
                          if (!pos) return null;

                          const ota = getOtaConfig(b.ota_source);
                          const isConflict = conflictBookingId === b.id;
                          const isPending = b.status === 'pending';
                          const isCanceled = b.status === 'canceled';
                          const isBlock = b.ota_source === 'block';
                          const isDraggableDirect =
                            canManageBookings &&
                            !isCanceled &&
                            b.ota_source === 'direct' &&
                            Boolean(onUpdateBookingDates);
                          const isBeingDragged = Boolean(
                            barDrag && barDrag.hasMoved && barDrag.booking.id === b.id
                          );

                          return (
                            <div
                              key={b.id}
                              onMouseMove={updateHoveredDayFromPointer}
                              onMouseDown={(e) => {
                                if (isDraggableDirect) {
                                  handleStartBarDrag(e, b, 'move');
                                }
                              }}
                              onClick={(e) => {
                                e.stopPropagation();
                                if (justDraggedRef.current) return;
                                onSelectBooking(b);
                              }}
                              style={{
                                left: pos.left,
                                width: pos.width,
                              }}
                              className={`absolute inset-y-0 pointer-events-auto rounded-md shadow-2xs border text-xs px-2.5 flex items-center justify-between overflow-hidden transition-all ${
                                isDraggableDirect
                                  ? 'cursor-grab active:cursor-grabbing'
                                  : 'cursor-pointer'
                              } ${
                                isBeingDragged
                                  ? 'ring-2 ring-[var(--brand)] shadow-lg z-[25] opacity-95 scale-[1.02]'
                                  : 'hover:shadow-md hover:ring-1 hover:ring-[var(--border-strong)] hover:z-20'
                              } ${
                                isCanceled
                                  ? 'bg-[var(--danger-wash)] hover:bg-[var(--danger-wash)] border-[var(--danger-border)] border-l-[3.5px] border-l-[var(--danger)] border-dashed [border-left-style:solid] text-[var(--danger-text)] opacity-90'
                                  : `${ota.barBg} ${ota.barHoverBg} ${ota.barBorder} ${ota.barText}`
                              } ${
                                isPending ? 'border-dashed [border-left-style:solid] opacity-95' : ''
                              } ${
                                isConflict
                                  ? 'ring-2 ring-[var(--danger)] z-[25] shadow-lg'
                                  : ''
                              }`}
                              title={`${
                                isBlock ? 'Blocked' : b.guest?.full_name || 'Ktrium'
                              } (${b.check_in.slice(0, 10)} to ${b.check_out.slice(0, 10)}) · ${ota.label}${
                                isCanceled ? ' · Cancelled' : ''
                              }`}
                            >
                              {isDraggableDirect && !pos.startsBeforeMonth && (
                                <div
                                  onMouseDown={(e) => handleStartBarDrag(e, b, 'resize-left')}
                                  onClick={(e) => e.stopPropagation()}
                                  className="absolute left-0 inset-y-0 w-2 cursor-ew-resize hover:bg-[var(--brand)]/20 z-10"
                                  title="Adjust check-in"
                                />
                              )}

                              <div className="flex items-center gap-1.5 truncate px-0.5">
                                {isBlock ? (
                                  <span className="font-medium text-[11px] truncate flex items-center gap-1">
                                    <ShieldAlert className="size-3" />
                                    Blocked
                                  </span>
                                ) : isBeingDragged ? (
                                  <span className="font-semibold text-[11px] truncate tabular-nums">
                                    {b.check_in.slice(5, 10)} → {b.check_out.slice(5, 10)} ({b.nights}n)
                                  </span>
                                ) : (
                                  <>
                                    <span
                                      className={`font-medium text-[11px] truncate ${
                                        isCanceled ? 'line-through' : ''
                                      }`}
                                    >
                                      {b.guest?.full_name || `Booking #${b.id}`}
                                    </span>
                                    {b.nights && (
                                      <span
                                        className={`text-[10px] shrink-0 tabular-nums ${
                                          isCanceled
                                            ? 'text-[var(--danger-text)]/75'
                                            : 'text-[var(--text-muted)]'
                                        }`}
                                      >
                                        ({b.nights}n)
                                      </span>
                                    )}
                                  </>
                                )}
                              </div>

                              <div className="flex items-center gap-1 shrink-0 ml-1">
                                {canManageBookings && b.ota_source === 'direct' && (
                                  <span
                                    className={`size-1.5 rounded-full ${
                                      b.sync.status === 'synced'
                                        ? 'bg-[var(--cta)]'
                                        : b.sync.status === 'failed'
                                        ? 'bg-[var(--danger)]'
                                        : 'bg-[var(--warn-text)]'
                                    }`}
                                    title={`Sync: ${b.sync.status}`}
                                  />
                                )}
                              </div>

                              {isDraggableDirect && !pos.endsAfterMonth && (
                                <div
                                  onMouseDown={(e) => handleStartBarDrag(e, b, 'resize-right')}
                                  onClick={(e) => e.stopPropagation()}
                                  className="absolute right-0 inset-y-0 w-2 cursor-ew-resize hover:bg-[var(--brand)]/20 z-10"
                                  title="Adjust check-out"
                                />
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
          </div>
        </div>
      </div>
    </div>
  );
}
