import {
  addDays,
  differenceInCalendarDays,
  endOfMonth,
  format,
  isValid,
  parseISO,
  startOfMonth,
  subMonths,
} from 'date-fns';
import type { Booking } from '@/features/bookings/types';
import type { Property, Unit } from '@/features/units/types';
import type {
  LedgerRow,
  SummaryTotals,
} from '@/features/financials/ledger-types';
import { formatPHP } from '@/features/financials/ledger-types';
import { formatChannelLabel } from '@/features/financials/terminology';

export type RevenueRange = '7d' | '30d' | '90d';

export interface RevenueSeriesPoint {
  dateKey: string;
  label: string;
  value: number;
  bookings: number;
}

export interface RevenuePerformanceData {
  range: RevenueRange;
  total: number;
  priorTotal: number;
  deltaPercent: number | null;
  bookingCount: number;
  points: RevenueSeriesPoint[];
}

export interface UnitHealthItem {
  unitId: number;
  name: string;
  displayCode: string;
  occupancyPct: number;
  priorOccupancyPct: number;
  deltaPct: number;
  nightsBooked: number;
  availableNights: number;
  status: 'active' | 'idle';
  lastCheckOut: string | null;
  idleDays: number | null;
}

export interface PropertyHealthItem {
  propertyId: number;
  name: string;
  code: string;
  nightsBooked: number;
  availableNights: number;
  occupancyPct: number;
  priorOccupancyPct: number;
  deltaPct: number;
  contributionPct: number;
  unitCount: number;
  activeUnitCount: number;
  idleUnitCount: number;
}

export interface PortfolioHealthData {
  items: UnitHealthItem[];
  properties: PropertyHealthItem[];
  totalNightsBooked: number;
  totalAvailableNights: number;
  averageOccupancy: number;
  priorAverageOccupancy: number;
  averageDelta: number;
  activeCount: number;
  idleCount: number;
}

export interface BookingSourceItem {
  channel: string;
  label: string;
  count: number;
  revenue: number;
  sharePct: number;
  color: string;
}

export interface BookingSourcesData {
  items: BookingSourceItem[];
  totalBookings: number;
  directSharePct: number;
  directDeltaPct: number | null;
}

export interface AttentionItem {
  id: string;
  severity: 'warn' | 'danger' | 'info';
  title: string;
  subtitle: string;
  to: string;
  kind: 'adjustment' | 'missing_bill' | 'pending_booking' | 'sync_error' | 'idle_unit';
}

export interface UpcomingStayItem {
  id: number;
  guestName: string;
  guestContact: string;
  unitName: string;
  stayLabel: string;
  checkInLabel: string;
  nights: number;
  channel: string;
  bookingValue: number;
  balanceDue: number;
  readiness: 'ready' | 'pending_payment' | 'sync_issue';
  readinessLabel: string;
  checkInIso: string;
  to: string;
}

export interface ActiveStayBreakdownItem {
  id: number;
  guestName: string;
  unitName: string;
  stayLabel: string;
  channel: string;
  adults: number;
  children: number;
  guestCount: number;
  to: string;
}

export interface ActivityFeedItem {
  id: string;
  title: string;
  subtitle: string;
  timestamp: string;
  relativeLabel: string;
  kind: 'booking' | 'payment' | 'adjustment' | 'ledger';
  to: string;
}

const CHANNEL_BAR_COLORS: Record<string, string> = {
  direct: 'var(--cta)',
  airbnb: 'var(--brand-solid)',
  booking: 'var(--warn-text)',
  agoda: 'var(--danger)',
  trip: 'var(--brand)',
  vrbo: 'var(--text-secondary)',
  other: 'var(--border-strong)',
};

export function getPriorYearMonth(yearMonth: string): string {
  const parsed = parseISO(`${yearMonth.slice(0, 7)}-01`);
  if (!isValid(parsed)) return yearMonth.slice(0, 7);
  return format(subMonths(parsed, 1), 'yyyy-MM');
}

export function formatShortMonthName(yearMonth: string): string {
  const parsed = parseISO(`${yearMonth.slice(0, 7)}-01`);
  if (!isValid(parsed)) return yearMonth;
  return format(parsed, 'MMMM');
}

export function formatCompactPHP(amount: number): string {
  const sign = amount < 0 ? '-' : '';
  const abs = Math.abs(amount);
  const formatted = new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.round(abs));
  return `${sign}${formatted}`;
}

export function computePercentDelta(
  current: number,
  prior: number
): number | null {
  if (!Number.isFinite(current) || !Number.isFinite(prior)) return null;
  if (Math.abs(prior) < 0.01) return null;
  return ((current - prior) / Math.abs(prior)) * 100;
}

function parseBookingDate(raw: string): Date | null {
  if (!raw) return null;
  const d = parseISO(raw);
  if (isValid(d)) return d;
  const fallback = new Date(raw);
  return isValid(fallback) ? fallback : null;
}

function isBillableBooking(booking: Booking): boolean {
  return (
    booking.ota_source !== 'block' &&
    booking.status !== 'canceled' &&
    booking.status !== 'noshow'
  );
}

function getBookingNights(booking: Booking): number {
  if (booking.nights && booking.nights > 0) return booking.nights;
  const ci = parseBookingDate(booking.check_in);
  const co = parseBookingDate(booking.check_out);
  if (!ci || !co) return 1;
  return Math.max(1, differenceInCalendarDays(co, ci));
}

function countOverlapNightsInRange(
  checkIn: Date,
  checkOut: Date,
  rangeStart: Date,
  rangeEndExclusive: Date
): number {
  const startMs = Math.max(checkIn.getTime(), rangeStart.getTime());
  const endMs = Math.min(checkOut.getTime(), rangeEndExclusive.getTime());
  if (endMs <= startMs) return 0;
  return Math.round((endMs - startMs) / (1000 * 60 * 60 * 24));
}

/**
 * Resolves the month shown in booking-driven dashboard widgets.
 * Prefers the current real calendar month whenever it has booking activity,
 * otherwise falls back to the latest month containing bookings so offline
 * preview datasets still show accurate live calculations.
 */
export function resolveDashboardMonthAndAnchor(
  bookings: Booking[],
  currentOpenMonth: string,
  today: Date = new Date()
): {
  activeMonth: string;
  anchorDate: Date;
  isHistoricalFallback: boolean;
} {
  const billable = bookings.filter(isBillableBooking);
  const hasCurrentMonthBookings = billable.some(
    (b) =>
      b.check_in.slice(0, 7) === currentOpenMonth ||
      b.check_out.slice(0, 7) === currentOpenMonth
  );

  if (hasCurrentMonthBookings || billable.length === 0) {
    return {
      activeMonth: currentOpenMonth,
      anchorDate: today,
      isHistoricalFallback: false,
    };
  }

  // Pick the most recent month with bookings
  const months = billable
    .map((b) => b.check_in.slice(0, 7))
    .filter((m) => /^\d{4}-\d{2}$/.test(m))
    .sort();
  const latestMonth = months[months.length - 1] || currentOpenMonth;

  // Choose an anchor date early enough in the active month so active stays &
  // upcoming 7-day arrivals reflect the schedule meaningfully.
  const monthBookings = billable
    .filter((b) => b.check_in.slice(0, 7) === latestMonth)
    .sort(
      (a, b) =>
        new Date(a.check_in).getTime() - new Date(b.check_in).getTime()
    );

  let anchorDate = endOfMonth(parseISO(`${latestMonth}-01`));
  if (monthBookings.length > 0) {
    const firstCheckIn = parseBookingDate(monthBookings[0].check_in);
    const secondCheckIn = monthBookings[1]
      ? parseBookingDate(monthBookings[1].check_in)
      : null;
    anchorDate = secondCheckIn
      ? addDays(secondCheckIn, 1)
      : firstCheckIn
      ? addDays(firstCheckIn, 1)
      : anchorDate;
  }

  return {
    activeMonth: latestMonth,
    anchorDate,
    isHistoricalFallback: latestMonth !== currentOpenMonth,
  };
}

export function buildRevenuePerformance(
  bookings: Booking[],
  range: RevenueRange,
  anchorDate: Date
): RevenuePerformanceData {
  const daysCount = range === '7d' ? 7 : range === '30d' ? 30 : 90;
  const endDay = new Date(
    anchorDate.getFullYear(),
    anchorDate.getMonth(),
    anchorDate.getDate()
  );
  const startDay = addDays(endDay, -(daysCount - 1));
  const priorEndDay = addDays(startDay, -1);
  const priorStartDay = addDays(priorEndDay, -(daysCount - 1));

  const billable = bookings.filter(isBillableBooking);

  // Use daily buckets for 7d/30d (sampled cleanly on x-axis) and weekly buckets for 90d
  const pointsMap = new Map<string, RevenueSeriesPoint>();
  const orderedKeys: string[] = [];

  if (range === '90d') {
    const buckets = 9;
    const bucketSize = Math.ceil(daysCount / buckets);
    for (let i = 0; i < buckets; i++) {
      const d = addDays(startDay, i * bucketSize);
      if (d > endDay) break;
      const key = format(d, 'yyyy-MM-dd');
      orderedKeys.push(key);
      pointsMap.set(key, {
        dateKey: key,
        label: format(d, 'MMM d'),
        value: 0,
        bookings: 0,
      });
    }
  } else {
    const step = range === '7d' ? 1 : 4;
    for (let i = 0; i < daysCount; i += step) {
      const d = addDays(startDay, i);
      const key = format(d, 'yyyy-MM-dd');
      orderedKeys.push(key);
      pointsMap.set(key, {
        dateKey: key,
        label: format(d, 'MMM d'),
        value: 0,
        bookings: 0,
      });
    }
    const lastKey = format(endDay, 'yyyy-MM-dd');
    if (orderedKeys[orderedKeys.length - 1] !== lastKey) {
      orderedKeys.push(lastKey);
      pointsMap.set(lastKey, {
        dateKey: lastKey,
        label: format(endDay, 'MMM d'),
        value: 0,
        bookings: 0,
      });
    }
  }

  let total = 0;
  let priorTotal = 0;
  let bookingCount = 0;

  for (const b of billable) {
    const ci = parseBookingDate(b.check_in);
    const co = parseBookingDate(b.check_out);
    if (!ci || !co) continue;

    const totalNights = getBookingNights(b);
    const nightlyRate = b.total_price / Math.max(1, totalNights);

    const curOverlap = countOverlapNightsInRange(
      ci,
      co,
      startDay,
      addDays(endDay, 1)
    );
    const priorOverlap = countOverlapNightsInRange(
      ci,
      co,
      priorStartDay,
      addDays(priorEndDay, 1)
    );

    if (curOverlap > 0) {
      const allocated = nightlyRate * curOverlap;
      total += allocated;
      bookingCount += 1;

      // Distribute booking value across the points within the booking window
      const ciKey = format(
        new Date(ci.getFullYear(), ci.getMonth(), ci.getDate()),
        'yyyy-MM-dd'
      );
      let placed = false;
      for (let i = 0; i < orderedKeys.length; i++) {
        const curKey = orderedKeys[i];
        const nextKey = orderedKeys[i + 1];
        if (!nextKey || (ciKey >= curKey && ciKey < nextKey)) {
          const bucket = pointsMap.get(curKey);
          if (bucket) {
            bucket.value += allocated;
            bucket.bookings += 1;
            placed = true;
          }
          break;
        }
      }
      if (!placed && orderedKeys.length > 0) {
        const lastBucket = pointsMap.get(orderedKeys[orderedKeys.length - 1]);
        if (lastBucket) {
          lastBucket.value += allocated;
          lastBucket.bookings += 1;
        }
      }
    }

    if (priorOverlap > 0) {
      priorTotal += nightlyRate * priorOverlap;
    }
  }

  const points = orderedKeys
    .map((k) => pointsMap.get(k)!)
    .map((p) => ({
      ...p,
      value: Math.round(p.value),
    }));

  return {
    range,
    total: Math.round(total),
    priorTotal: Math.round(priorTotal),
    deltaPercent: computePercentDelta(total, priorTotal),
    bookingCount,
    points,
  };
}

export function buildPortfolioHealth(
  units: Unit[],
  bookings: Booking[],
  activeMonth: string,
  anchorDate: Date,
  propertiesList: Property[] = []
): PortfolioHealthData {
  // Only top-level active units (roll sub-unit bookings up to parent)
  const topLevelUnits = units.filter((u) => u.is_active && !u.parent_id);
  const childToParent = new Map<number, number>();
  for (const u of units) {
    if (u.parent_id) childToParent.set(u.id, u.parent_id);
  }

  const propertyLookup = new Map<number, { name: string; code: string }>();
  for (const p of propertiesList) {
    propertyLookup.set(p.id, { name: p.name, code: p.code });
  }
  for (const u of units) {
    if (u.property && !propertyLookup.has(u.property_id)) {
      propertyLookup.set(u.property_id, {
        name: u.property.name,
        code: u.property.code ?? `P${u.property_id}`,
      });
    }
  }

  const monthStart = startOfMonth(parseISO(`${activeMonth}-01`));
  const monthEndExcl = addDays(endOfMonth(monthStart), 1);
  const daysInMonth = differenceInCalendarDays(monthEndExcl, monthStart);

  const priorMonthStart = startOfMonth(subMonths(monthStart, 1));
  const priorMonthEndExcl = addDays(endOfMonth(priorMonthStart), 1);
  const daysInPriorMonth = differenceInCalendarDays(
    priorMonthEndExcl,
    priorMonthStart
  );

  const billable = bookings.filter(isBillableBooking);

  const propAccum = new Map<
    number,
    {
      propertyId: number;
      name: string;
      code: string;
      nightsCur: number;
      nightsPrior: number;
      capacityCur: number;
      capacityPrior: number;
      unitCount: number;
      activeUnitCount: number;
      idleUnitCount: number;
    }
  >();

  const items: UnitHealthItem[] = topLevelUnits.map((unit) => {
    const unitBookings = billable.filter((b) => {
      const rootUnitId = childToParent.get(b.unit_id) ?? b.unit_id;
      return rootUnitId === unit.id;
    });

    let nightsCur = 0;
    let nightsPrior = 0;
    let lastCheckOutDate: Date | null = null;

    for (const b of unitBookings) {
      const ci = parseBookingDate(b.check_in);
      const co = parseBookingDate(b.check_out);
      if (!ci || !co) continue;

      nightsCur += countOverlapNightsInRange(ci, co, monthStart, monthEndExcl);
      nightsPrior += countOverlapNightsInRange(
        ci,
        co,
        priorMonthStart,
        priorMonthEndExcl
      );

      if (co <= anchorDate && (!lastCheckOutDate || co > lastCheckOutDate)) {
        lastCheckOutDate = co;
      }
    }

    const effectiveCapacityDays = Math.max(1, daysInMonth * Math.max(1, unit.qty || 1));
    const effectivePriorDays = Math.max(1, daysInPriorMonth * Math.max(1, unit.qty || 1));
    const occupancyPct = Math.min(
      100,
      Math.round((nightsCur / effectiveCapacityDays) * 100)
    );
    const priorOccupancyPct = Math.min(
      100,
      Math.round((nightsPrior / effectivePriorDays) * 100)
    );

    const idleDays = lastCheckOutDate
      ? Math.max(0, differenceInCalendarDays(anchorDate, lastCheckOutDate))
      : null;

    const status: 'active' | 'idle' = nightsCur > 0 ? 'active' : 'idle';

    const meta = propertyLookup.get(unit.property_id) ?? {
      name: `Property #${unit.property_id}`,
      code: `P${unit.property_id}`,
    };
    const existing = propAccum.get(unit.property_id) ?? {
      propertyId: unit.property_id,
      name: meta.name,
      code: meta.code,
      nightsCur: 0,
      nightsPrior: 0,
      capacityCur: 0,
      capacityPrior: 0,
      unitCount: 0,
      activeUnitCount: 0,
      idleUnitCount: 0,
    };
    existing.nightsCur += nightsCur;
    existing.nightsPrior += nightsPrior;
    existing.capacityCur += effectiveCapacityDays;
    existing.capacityPrior += effectivePriorDays;
    existing.unitCount += 1;
    if (status === 'active') existing.activeUnitCount += 1;
    else existing.idleUnitCount += 1;
    propAccum.set(unit.property_id, existing);

    return {
      unitId: unit.id,
      name: unit.name,
      displayCode: unit.display_code,
      occupancyPct,
      priorOccupancyPct,
      deltaPct: occupancyPct - priorOccupancyPct,
      nightsBooked: nightsCur,
      availableNights: effectiveCapacityDays,
      status,
      lastCheckOut: lastCheckOutDate
        ? format(lastCheckOutDate, 'MMM d')
        : null,
      idleDays,
    };
  });

  items.sort((a, b) => b.occupancyPct - a.occupancyPct);

  const totalNightsBooked = items.reduce((acc, i) => acc + i.nightsBooked, 0);
  const totalAvailableNights = items.reduce((acc, i) => acc + i.availableNights, 0);

  const properties: PropertyHealthItem[] = Array.from(propAccum.values())
    .map((p) => {
      const occupancyPct =
        p.capacityCur > 0
          ? Math.min(100, Math.round((p.nightsCur / p.capacityCur) * 100))
          : 0;
      const priorOccupancyPct =
        p.capacityPrior > 0
          ? Math.min(100, Math.round((p.nightsPrior / p.capacityPrior) * 100))
          : 0;
      const contributionPct =
        totalNightsBooked > 0
          ? Math.round((p.nightsCur / totalNightsBooked) * 100)
          : 0;

      return {
        propertyId: p.propertyId,
        name: p.name,
        code: p.code,
        nightsBooked: p.nightsCur,
        availableNights: p.capacityCur,
        occupancyPct,
        priorOccupancyPct,
        deltaPct: occupancyPct - priorOccupancyPct,
        contributionPct,
        unitCount: p.unitCount,
        activeUnitCount: p.activeUnitCount,
        idleUnitCount: p.idleUnitCount,
      };
    })
    .sort((a, b) => b.nightsBooked - a.nightsBooked || b.occupancyPct - a.occupancyPct);

  // Normalize rounding drift across contributing properties so percentages sum to 100
  if (totalNightsBooked > 0 && properties.length > 0) {
    const sum = properties.reduce((acc, p) => acc + p.contributionPct, 0);
    if (sum !== 100) {
      properties[0].contributionPct = Math.max(
        0,
        properties[0].contributionPct + (100 - sum)
      );
    }
  }

  const avg =
    items.length > 0
      ? Math.round(
          items.reduce((acc, item) => acc + item.occupancyPct, 0) / items.length
        )
      : 0;
  const priorAvg =
    items.length > 0
      ? Math.round(
          items.reduce((acc, item) => acc + item.priorOccupancyPct, 0) /
            items.length
        )
      : 0;

  return {
    items,
    properties,
    totalNightsBooked,
    totalAvailableNights,
    averageOccupancy: avg,
    priorAverageOccupancy: priorAvg,
    averageDelta: avg - priorAvg,
    activeCount: items.filter((i) => i.status === 'active').length,
    idleCount: items.filter((i) => i.status === 'idle').length,
  };
}

export function buildBookingSources(
  bookings: Booking[],
  activeMonth: string
): BookingSourcesData {
  const priorMonth = getPriorYearMonth(activeMonth);
  const billable = bookings.filter(isBillableBooking);

  const currentBookings = billable.filter(
    (b) => b.check_in.slice(0, 7) === activeMonth
  );
  const priorBookings = billable.filter(
    (b) => b.check_in.slice(0, 7) === priorMonth
  );

  const counts = new Map<string, { count: number; revenue: number }>();
  for (const b of currentBookings) {
    const key = (b.ota_source || 'other').toLowerCase();
    const existing = counts.get(key) ?? { count: 0, revenue: 0 };
    existing.count += 1;
    existing.revenue += b.total_price || 0;
    counts.set(key, existing);
  }

  const totalBookings = currentBookings.length;
  const items: BookingSourceItem[] = Array.from(counts.entries())
    .map(([channel, stats]) => ({
      channel,
      label: formatChannelLabel(channel),
      count: stats.count,
      revenue: stats.revenue,
      sharePct:
        totalBookings > 0 ? Math.round((stats.count / totalBookings) * 100) : 0,
      color: CHANNEL_BAR_COLORS[channel] ?? CHANNEL_BAR_COLORS.other,
    }))
    .sort((a, b) => b.count - a.count || b.revenue - a.revenue);

  // Normalize rounding drift so shares sum neatly to 100 when non-empty
  if (items.length > 0 && totalBookings > 0) {
    const sum = items.reduce((acc, i) => acc + i.sharePct, 0);
    if (sum !== 100) {
      items[0].sharePct = Math.max(0, items[0].sharePct + (100 - sum));
    }
  }

  const directCur = counts.get('direct')?.count ?? 0;
  const directSharePct =
    totalBookings > 0 ? Math.round((directCur / totalBookings) * 100) : 0;

  const priorDirect = priorBookings.filter(
    (b) => (b.ota_source || '').toLowerCase() === 'direct'
  ).length;
  const priorDirectShare =
    priorBookings.length > 0
      ? Math.round((priorDirect / priorBookings.length) * 100)
      : null;

  return {
    items,
    totalBookings,
    directSharePct,
    directDeltaPct:
      priorDirectShare !== null ? directSharePct - priorDirectShare : null,
  };
}

export function buildNeedsAttentionItems(params: {
  units: Unit[];
  bookings: Booking[];
  activeMonth: string;
  anchorDate: Date;
  canViewUnits: boolean;
  canViewCalendar: boolean;
}): AttentionItem[] {
  const {
    units,
    bookings,
    activeMonth,
    anchorDate,
    canViewUnits,
    canViewCalendar,
  } = params;

  // Parent / top-level active units only (exclude child units)
  const parentUnits = units.filter((u) => u.is_active && !u.parent_id);
  const childToParent = new Map<number, number>();
  for (const u of units) {
    if (u.parent_id) childToParent.set(u.id, u.parent_id);
  }

  const billable = bookings.filter(isBillableBooking);
  const monthStart = startOfMonth(parseISO(`${activeMonth}-01`));
  const anchorDayStart = new Date(
    anchorDate.getFullYear(),
    anchorDate.getMonth(),
    anchorDate.getDate()
  );

  const destination = canViewCalendar ? '/calendar' : canViewUnits ? '/units' : '/';

  const candidates: (AttentionItem & { sortScore: number })[] = [];

  for (const unit of parentUnits) {
    // Roll child unit bookings up into their parent unit
    const unitBookings = billable.filter((b) => {
      const rootUnitId = childToParent.get(b.unit_id) ?? b.unit_id;
      return rootUnitId === unit.id;
    });

    // Skip if currently occupied on anchorDate
    const isOccupiedNow = unitBookings.some((b) => {
      const ci = parseBookingDate(b.check_in);
      const co = parseBookingDate(b.check_out);
      return ci && co && ci <= anchorDate && co > anchorDate;
    });
    if (isOccupiedNow) continue;

    // Skip if there was a booking active within the last 2 days (so < 3 days without a booking)
    let latestPastCheckOut: Date | null = null;
    for (const b of unitBookings) {
      const co = parseBookingDate(b.check_out);
      if (!co) continue;
      if (co <= anchorDate && (!latestPastCheckOut || co > latestPastCheckOut)) {
        latestPastCheckOut = co;
      }
    }

    const monthBookings = unitBookings.filter(
      (b) =>
        b.check_in.slice(0, 7) === activeMonth ||
        b.check_out.slice(0, 7) === activeMonth
    );

    if (latestPastCheckOut) {
      const idleDays = Math.max(
        0,
        differenceInCalendarDays(anchorDayStart, latestPastCheckOut)
      );
      if (idleDays < 3) continue;

      candidates.push({
        id: `idle-${unit.id}`,
        severity: idleDays >= 7 ? 'danger' : 'warn',
        kind: 'idle_unit',
        title: `${unit.name} · No booking for ${idleDays} days`,
        subtitle: `${unit.display_code} · Last checkout ${format(
          latestPastCheckOut,
          'MMM d'
        )}`,
        to: destination,
        sortScore: idleDays,
      });
      continue;
    }

    // No past checkout on or before anchorDate: compute unbooked days since month start
    const unbookedDays = Math.max(
      0,
      differenceInCalendarDays(anchorDayStart, monthStart)
    );
    if (unbookedDays < 3 && monthBookings.length > 0) continue;

    const nextBooking = unitBookings
      .map((b) => ({ b, ci: parseBookingDate(b.check_in) }))
      .filter((x): x is { b: Booking; ci: Date } => Boolean(x.ci && x.ci > anchorDate))
      .sort((a, b) => a.ci.getTime() - b.ci.getTime())[0];

    const subtitle = nextBooking
      ? `${unit.display_code} · Next check-in ${format(nextBooking.ci, 'MMM d')}`
      : `${unit.display_code} · No bookings in ${formatShortMonthName(
          activeMonth
        )}`;

    candidates.push({
      id: `idle-${unit.id}`,
      severity: monthBookings.length === 0 || unbookedDays >= 7 ? 'danger' : 'warn',
      kind: 'idle_unit',
      title:
        monthBookings.length === 0
          ? `${unit.name} · No bookings yet`
          : `${unit.name} · No booking for ${Math.max(3, unbookedDays)}+ days`,
      subtitle,
      to: destination,
      sortScore: monthBookings.length === 0 ? 999 : unbookedDays,
    });
  }

  return candidates
    .sort((a, b) => b.sortScore - a.sortScore)
    .map((c) => ({
      id: c.id,
      severity: c.severity,
      kind: c.kind,
      title: c.title,
      subtitle: c.subtitle,
      to: c.to,
    }));
}

export function buildUpcomingStays(
  bookings: Booking[],
  anchorDate: Date
): {
  activeInHouseCount: number;
  activeGuestsCount: number;
  activeStays: ActiveStayBreakdownItem[];
  next7DaysCount: number;
  next7DaysReadyCount: number;
  next7DaysStays: UpcomingStayItem[];
  stays: UpcomingStayItem[];
} {
  const billable = bookings
    .filter(isBillableBooking)
    .sort(
      (a, b) =>
        new Date(a.check_in).getTime() - new Date(b.check_in).getTime()
    );

  const anchorDayStart = new Date(
    anchorDate.getFullYear(),
    anchorDate.getMonth(),
    anchorDate.getDate()
  );
  const sevenDaysAhead = addDays(anchorDayStart, 7);

  let activeInHouseCount = 0;
  let activeGuestsCount = 0;
  let next7DaysCount = 0;
  let next7DaysReadyCount = 0;
  const activeStays: ActiveStayBreakdownItem[] = [];
  const next7DaysStays: UpcomingStayItem[] = [];

  const toStayItem = (b: Booking): UpcomingStayItem => {
    const ci = parseBookingDate(b.check_in);
    const co = parseBookingDate(b.check_out);
    const nights = getBookingNights(b);
    const stayLabel =
      ci && co
        ? `${format(ci, 'MMM d')}–${format(co, 'd')} · ${nights}n`
        : `${nights}n`;
    const checkInLabel = ci ? format(ci, 'MMM d, yyyy') : 'TBD';

    const hasSyncError = b.sync.status === 'failed';
    const isPending = b.status === 'pending' || b.balance_due > 0;
    const readiness: UpcomingStayItem['readiness'] = hasSyncError
      ? 'sync_issue'
      : isPending
      ? 'pending_payment'
      : 'ready';
    const readinessLabel = hasSyncError
      ? 'Sync issue'
      : isPending
      ? 'Payment due'
      : 'Ready';

    return {
      id: b.id,
      guestName: b.guest?.full_name || 'Guest',
      guestContact: b.guest?.phone || b.guest?.email || 'No contact on file',
      unitName: b.unit?.name || `Unit #${b.unit_id}`,
      stayLabel,
      checkInLabel,
      nights,
      channel: formatChannelLabel(b.ota_source),
      bookingValue: b.total_price,
      balanceDue: b.balance_due,
      readiness,
      readinessLabel,
      checkInIso: b.check_in,
      to: '/calendar',
    };
  };

  for (const b of billable) {
    const ci = parseBookingDate(b.check_in);
    const co = parseBookingDate(b.check_out);
    if (!ci || !co) continue;

    if (ci <= anchorDate && co > anchorDate) {
      activeInHouseCount += 1;
      const adults = Math.max(0, b.num_adults || 0);
      const children = Math.max(0, b.num_children || 0);
      const guestCount = adults + children > 0 ? adults + children : 1;
      activeGuestsCount += guestCount;
      const nights = getBookingNights(b);
      activeStays.push({
        id: b.id,
        guestName: b.guest?.full_name || 'Guest',
        unitName: b.unit?.name || `Unit #${b.unit_id}`,
        stayLabel: `${format(ci, 'MMM d')}–${format(co, 'd')} · ${nights}n`,
        channel: formatChannelLabel(b.ota_source),
        adults: adults > 0 || children > 0 ? adults : 1,
        children,
        guestCount,
        to: '/calendar',
      });
    }
    if (ci >= anchorDayStart && ci <= sevenDaysAhead) {
      next7DaysCount += 1;
      if (b.status === 'confirmed' && b.balance_due <= 0 && b.sync.status !== 'failed') {
        next7DaysReadyCount += 1;
      }
      next7DaysStays.push(toStayItem(b));
    }
  }

  // Show active/upcoming stays relative to anchorDate (falling back to latest month stays if none ahead)
  let upcoming = billable.filter((b) => {
    const co = parseBookingDate(b.check_out);
    return co && co >= anchorDayStart;
  });
  if (upcoming.length === 0) {
    upcoming = billable.slice(-5);
  }

  const stays: UpcomingStayItem[] = upcoming.slice(0, 6).map(toStayItem);

  return {
    activeInHouseCount,
    activeGuestsCount,
    activeStays,
    next7DaysCount,
    next7DaysReadyCount,
    next7DaysStays,
    stays,
  };
}

function formatRelativeLabel(iso: string | null, anchor: Date): string {
  if (!iso) return 'Recently';
  const d = parseBookingDate(iso);
  if (!d) return 'Recently';
  const diffDays = Math.abs(differenceInCalendarDays(anchor, d));
  if (diffDays === 0) return format(d, 'MMM d, h:mm a');
  if (diffDays < 30) return format(d, 'MMM d');
  return format(d, 'MMM d, yyyy');
}

export function buildRecentActivity(params: {
  bookings: Booking[];
  ledgerRows: LedgerRow[];
  anchorDate: Date;
  canViewFinancials: boolean;
}): ActivityFeedItem[] {
  const { bookings, ledgerRows, anchorDate, canViewFinancials } = params;
  const items: ActivityFeedItem[] = [];

  for (const b of bookings.filter(isBillableBooking).slice(0, 6)) {
    const ts = b.updated_at || b.created_at || b.check_in;
    const paid = b.balance_due <= 0 && b.amount_paid > 0;
    items.push({
      id: `bk-${b.id}`,
      title: paid
        ? `Payment verified for ${b.guest?.full_name || `Booking #${b.id}`}`
        : `Booking updated for ${b.guest?.full_name || `Booking #${b.id}`}`,
      subtitle: `${b.unit?.name || `Unit #${b.unit_id}`} · ${formatChannelLabel(
        b.ota_source
      )}`,
      timestamp: ts,
      relativeLabel: formatRelativeLabel(ts, anchorDate),
      kind: paid ? 'payment' : 'booking',
      to: '/calendar',
    });
  }

  if (canViewFinancials) {
    for (const row of ledgerRows.slice(0, 6)) {
      const ts = row.created_at || row.transaction_date;
      items.push({
        id: `lg-${row.id}`,
        title:
          row.origin === 'adjustment'
            ? `Adjustment posted · ${row.unit?.display_code || `Unit #${row.unit_id}`}`
            : row.description ||
              row.category?.name ||
              `Ledger entry #${row.id}`,
        subtitle: `${row.unit?.display_code || `Unit #${row.unit_id}`} · ${formatPHP(
          row.amount
        )}`,
        timestamp: ts,
        relativeLabel: formatRelativeLabel(ts, anchorDate),
        kind: row.origin === 'adjustment' ? 'adjustment' : 'ledger',
        to: `/financial-ledger?audit_month=${row.audit_month.slice(0, 7)}`,
      });
    }
  }

  return items
    .sort(
      (a, b) =>
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    )
    .slice(0, 6);
}

export function getEffectiveFinancialDelta(
  currentTotals?: SummaryTotals,
  priorTotals?: SummaryTotals
): number | null {
  if (!currentTotals || !priorTotals) return null;
  return computePercentDelta(currentTotals.net_profit, priorTotals.net_profit);
}
