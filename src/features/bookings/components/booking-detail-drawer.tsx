import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useQueryClient } from '@tanstack/react-query';
import {
  X,
  Calendar,
  Clock,
  User,
  Phone,
  Mail,
  CreditCard,
  Building,
  ShieldAlert,
  Lock,
  Trash2,
  AlertCircle,
  ExternalLink,
  Edit2,
} from 'lucide-react';
import type { Booking, UpdateBookingPayload, BookingRuleError } from '../types';
import { getOtaConfig } from '../types';
import { updateBooking, cancelBooking } from '../api';
import { listTransactionCategories } from '@/features/financials/api';
import { createLedgerEntry } from '@/features/financials/ledger-api';
import { useAuthStore } from '@/stores/use-auth-store';

interface BookingDetailDrawerProps {
  booking: Booking | null;
  isOpen: boolean;
  onClose: () => void;
  onBookingUpdated?: (updated: Booking) => void;
  onBookingCanceled?: (id: number) => void;
}

export function BookingDetailDrawer({
  booking,
  isOpen,
  onClose,
  onBookingUpdated,
  onBookingCanceled,
}: BookingDetailDrawerProps) {
  const queryClient = useQueryClient();
  const { user } = useAuthStore();
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isCanceling, setIsCanceling] = useState(false);
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);
  const [retainedAmount, setRetainedAmount] = useState<string>('0');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  const [numAdults, setNumAdults] = useState<number>(booking?.num_adults ?? 1);
  const [numChildren, setNumChildren] = useState<number>(booking?.num_children ?? 0);
  const [totalPrice, setTotalPrice] = useState<number>(booking?.total_price ?? 0);
  const [amountPaid, setAmountPaid] = useState<number>(booking?.amount_paid ?? 0);
  const [deposit, setDeposit] = useState<number>(booking?.deposit ?? 0);
  const [status, setStatus] = useState<'confirmed' | 'pending' | 'noshow'>(
    booking?.status === 'noshow' ? 'noshow' : booking?.status === 'pending' ? 'pending' : 'confirmed'
  );

  const [lastSeenId, setLastSeenId] = useState<number | undefined>(undefined);
  if (booking && booking.id !== lastSeenId) {
    setLastSeenId(booking.id);
    setNumAdults(booking.num_adults);
    setNumChildren(booking.num_children);
    setTotalPrice(booking.total_price);
    setAmountPaid(booking.amount_paid);
    setDeposit(booking.deposit);
    setStatus(booking.status === 'noshow' ? 'noshow' : booking.status === 'pending' ? 'pending' : 'confirmed');
    setIsEditing(false);
    setShowCancelConfirm(false);
    setRetainedAmount(
      String(booking.deposit > 0 ? booking.deposit : booking.amount_paid > 0 ? booking.amount_paid : 0)
    );
    setErrorMessage(null);
    setFieldErrors({});
  }

  if (!booking) return null;

  const isSuperadmin = Boolean(user?.roles.includes('Superadmin'));
  const hasManageBookings =
    isSuperadmin || Boolean(user?.permissions.includes('manage:bookings'));
  const hasManageGuests =
    isSuperadmin || Boolean(user?.permissions.includes('manage:guests'));
  const hasManageFinancials =
    isSuperadmin || Boolean(user?.permissions.includes('manage:financials'));

  const isOta = booking.ota_source !== 'direct' && booking.ota_source !== 'block';
  const isBlock = booking.ota_source === 'block';
  const otaConfig = getOtaConfig(booking.ota_source);

  const formatDateTime = (dtStr: string) => {
    try {
      const parts = dtStr.split('T');
      const datePart = parts[0];
      const timePart = parts[1] ? parts[1].slice(0, 5) : '';
      return { date: datePart, time: timePart || '14:00' };
    } catch {
      return { date: dtStr, time: '' };
    }
  };

  const checkInFormatted = formatDateTime(booking.check_in);
  const checkOutFormatted = formatDateTime(booking.check_out);

  const handleSave = async () => {
    if (!booking) return;
    setIsSaving(true);
    setErrorMessage(null);
    setFieldErrors({});

    try {
      const payload: UpdateBookingPayload = {
        num_adults: Number(numAdults),
        num_children: Number(numChildren),
        amount_paid: Number(amountPaid),
        deposit: Number(deposit),
      };

      if (!isOta && !isBlock) {
        payload.total_price = Number(totalPrice);
        payload.status = status;
      }

      const res = await updateBooking(booking.id, payload);
      onBookingUpdated?.(res.data);
      setIsEditing(false);
    } catch (err: unknown) {
      const response = (err as { response?: { status?: number; data?: unknown } })?.response;
      if (response?.status === 422) {
        const errorData = response.data as BookingRuleError | { message: string; errors: Record<string, string[]> };
        if ('code' in errorData) {
          setErrorMessage(errorData.message);
        } else {
          setErrorMessage(errorData.message || 'Validation failed.');
          setFieldErrors(errorData.errors || {});
        }
      } else {
        setErrorMessage('Failed to update booking.');
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancelBooking = async () => {
    if (!booking) return;
    if (isOta) {
      setErrorMessage(`Cancel this ${otaConfig.label} reservation on the channel.`);
      return;
    }

    const parsedRetained = Number(retainedAmount);
    if (retainedAmount.trim() !== '' && (Number.isNaN(parsedRetained) || parsedRetained < 0)) {
      setErrorMessage('Retained amount must be ₱0.00 or higher.');
      return;
    }

    setIsCanceling(true);
    setErrorMessage(null);

    try {
      await cancelBooking(booking.id);

      if (parsedRetained > 0 && hasManageFinancials) {
        const categoriesRes = await listTransactionCategories({ is_active: true });
        const forfeitedCategory = categoriesRes.data.find(
          (c) =>
            c.slug === 'forfeited-deposit' ||
            c.slug === 'forfeited_deposit' ||
            c.statement_line === 'forfeited_deposit'
        );

        if (forfeitedCategory) {
          const todayIso = new Date().toISOString().slice(0, 10);
          await createLedgerEntry({
            unit_id: booking.unit_id,
            category_id: forfeitedCategory.id,
            unit_amount: Math.round(parsedRetained * 100) / 100,
            quantity: 1,
            transaction_date: todayIso,
            booking_id: booking.id,
            description: `Forfeited deposit retained on canceled booking #${booking.id}`,
          });
        }
      }

      queryClient.invalidateQueries({ queryKey: ['ledger'] });
      queryClient.invalidateQueries({ queryKey: ['financial-summary'] });
      onBookingCanceled?.(booking.id);
      onClose();
    } catch (err: unknown) {
      const response = (err as { response?: { status?: number; data?: unknown } })?.response;
      if (response?.status === 422) {
        const errorData = response.data as BookingRuleError;
        setErrorMessage(errorData.message || 'Cannot cancel this reservation.');
      } else {
        setErrorMessage('Failed to cancel reservation.');
      }
    } finally {
      setIsCanceling(false);
      setShowCancelConfirm(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.55 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black z-40 backdrop-blur-xs"
          />

          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 300 }}
            className="fixed inset-y-0 right-0 w-full max-w-lg bg-[var(--bg-surface)] shadow-2xl z-50 flex flex-col border-l border-[var(--border-subtle)] overflow-hidden"
          >
            {/* Header */}
            <div className="px-6 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5 text-xs">
                <span className="font-medium text-[var(--text-primary)]">{otaConfig.label}</span>
                <span className="text-[var(--text-muted)]">·</span>
                <span
                  className={`inline-flex items-center gap-1.5 font-medium capitalize ${
                    booking.status === 'confirmed'
                      ? 'text-[var(--sage-text)]'
                      : booking.status === 'pending'
                      ? 'text-[var(--warn-text)]'
                      : booking.status === 'canceled'
                      ? 'text-[var(--danger-text)]'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  <span
                    className={`size-1.5 rounded-full ${
                      booking.status === 'confirmed'
                        ? 'bg-[var(--cta)]'
                        : booking.status === 'pending'
                        ? 'bg-[var(--warn-text)]'
                        : booking.status === 'canceled'
                        ? 'bg-[var(--danger)]'
                        : 'bg-[var(--text-muted)]'
                    }`}
                  />
                  {booking.status}
                </span>
              </div>

              <div className="flex items-center gap-1">
                {hasManageBookings && !isBlock && !isEditing && (
                  <button
                    type="button"
                    onClick={() => setIsEditing(true)}
                    className="p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] rounded-md transition-colors cursor-pointer"
                    title="Edit Folio"
                  >
                    <Edit2 className="size-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] rounded-md transition-colors cursor-pointer"
                >
                  <X className="size-5" />
                </button>
              </div>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5 text-sm text-[var(--text-primary)]">
              {errorMessage && (
                <div className="p-3.5 bg-[var(--danger-wash)] border border-[var(--danger-border)] rounded-lg text-[var(--danger-text)] text-xs flex items-start gap-2.5">
                  <AlertCircle className="size-4 shrink-0 mt-0.5 text-[var(--danger)]" />
                  <div>
                    <p className="font-medium">{errorMessage}</p>
                    {fieldErrors && Object.keys(fieldErrors).length > 0 && (
                      <ul className="mt-1 list-disc list-inside space-y-0.5 text-[11px]">
                        {Object.entries(fieldErrors).map(([f, msgs]) => (
                          <li key={f}>{msgs.join(', ')}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              )}

              {isOta && (
                <div className="p-3 bg-[var(--warn-wash)] border border-[var(--warn-border)] rounded-lg text-[var(--warn-text)] text-xs flex items-center gap-2.5">
                  <Lock className="size-4 shrink-0 text-[var(--warn-text)]" />
                  <span>
                    Synced from <strong>{otaConfig.label}</strong>. Dates, unit, and rate are managed on the channel.
                  </span>
                </div>
              )}

              {isBlock && (
                <div className="p-3 bg-[var(--bg-subtle)] border border-[var(--border-strong)] rounded-lg text-[var(--text-secondary)] text-xs flex items-center gap-2.5">
                  <ShieldAlert className="size-4 shrink-0 text-[var(--text-secondary)]" />
                  <span>Beds24 calendar block.</span>
                </div>
              )}

              {/* Title & Confirmation */}
              <div>
                <h3 className="font-serif text-xl font-semibold text-[var(--text-primary)]">
                  {isBlock
                    ? 'Calendar Block'
                    : booking.guest?.full_name || 'Guest Reservation'}
                </h3>
                {hasManageBookings && booking.channel_confirmation_code && (
                  <div className="mt-1 text-xs text-[var(--text-secondary)] font-mono">
                    Ref: {booking.channel_confirmation_code}
                  </div>
                )}
              </div>

              {/* Unit Details */}
              <div className="p-4 bg-[var(--bg-subtle)]/45 rounded-xl border border-[var(--border-subtle)] space-y-1">
                <div className="flex items-center gap-2 text-[11px] font-medium text-[var(--text-secondary)] uppercase tracking-wider">
                  <Building className="size-3.5 text-[var(--brand)]" />
                  <span>Unit</span>
                </div>
                <h4 className="text-sm font-medium text-[var(--text-primary)]">
                  {booking.unit?.name || `Unit #${booking.unit_id}`}
                </h4>
              </div>

              {/* Stay Window & Times */}
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-[11px] font-medium text-[var(--text-secondary)] uppercase tracking-wider">
                  <Calendar className="size-3.5 text-[var(--brand)]" />
                  <span>Stay Schedule</span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 bg-[var(--bg-subtle)]/45 rounded-lg border border-[var(--border-subtle)] tabular-nums">
                    <span className="text-[11px] text-[var(--text-secondary)] block">Check-In</span>
                    <span className="text-sm font-medium text-[var(--text-primary)] block mt-0.5">
                      {checkInFormatted.date}
                    </span>
                    <span className="text-xs text-[var(--text-muted)] flex items-center gap-1 mt-1">
                      <Clock className="size-3" />
                      {checkInFormatted.time}
                    </span>
                  </div>

                  <div className="p-3 bg-[var(--bg-subtle)]/45 rounded-lg border border-[var(--border-subtle)] tabular-nums">
                    <span className="text-[11px] text-[var(--text-secondary)] block">Check-Out</span>
                    <span className="text-sm font-medium text-[var(--text-primary)] block mt-0.5">
                      {checkOutFormatted.date}
                    </span>
                    <span className="text-xs text-[var(--text-muted)] flex items-center gap-1 mt-1">
                      <Clock className="size-3" />
                      {checkOutFormatted.time}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs px-1 text-[var(--text-secondary)] tabular-nums">
                  <span>
                    <strong className="text-[var(--text-primary)] font-medium">{booking.nights ?? '—'}</strong> night(s)
                  </span>
                  <span>
                    <strong className="text-[var(--text-primary)] font-medium">
                      {isEditing ? numAdults : booking.num_adults}
                    </strong>{' '}
                    adult(s) ·{' '}
                    <strong className="text-[var(--text-primary)] font-medium">
                      {isEditing ? numChildren : booking.num_children}
                    </strong>{' '}
                    child(ren)
                  </span>
                </div>
              </div>

              {/* Guest Profile Details */}
              {!isBlock && booking.guest && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-[11px] font-medium text-[var(--text-secondary)] uppercase tracking-wider">
                      <User className="size-3.5 text-[var(--brand)]" />
                      <span>Guest</span>
                    </div>

                    {hasManageGuests && booking.guest.tag && (
                      <span
                        className={`text-[11px] font-medium uppercase ${
                          booking.guest.tag === 'vip'
                            ? 'text-[var(--sage-text)]'
                            : booking.guest.tag === 'blacklisted'
                            ? 'text-[var(--danger-text)]'
                            : 'text-[var(--text-secondary)]'
                        }`}
                      >
                        {booking.guest.tag}
                      </span>
                    )}
                  </div>

                  <div className="p-4 bg-[var(--bg-subtle)]/45 rounded-xl border border-[var(--border-subtle)] space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-[var(--text-primary)] text-sm">
                        {booking.guest.full_name || 'Guest'}
                      </span>
                      {hasManageGuests && booking.guest.total_stays !== null && (
                        <span className="text-xs text-[var(--text-secondary)] tabular-nums">
                          {booking.guest.total_stays} completed stay(s)
                        </span>
                      )}
                    </div>

                    {hasManageBookings && (booking.guest.email || booking.guest.phone) && (
                      <div className="space-y-1.5 pt-2 text-xs border-t border-[var(--border-subtle)]">
                        {booking.guest.email && (
                          <div className="flex items-center gap-2 text-[var(--text-secondary)]">
                            <Mail className="size-3.5 text-[var(--text-muted)]" />
                            <span>{booking.guest.email}</span>
                          </div>
                        )}
                        {booking.guest.phone && (
                          <div className="flex items-center gap-2 text-[var(--text-secondary)] font-mono">
                            <Phone className="size-3.5 text-[var(--text-muted)]" />
                            <span>{booking.guest.phone}</span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Folio / Financial Breakdown */}
              {!isBlock && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-[11px] font-medium text-[var(--text-secondary)] uppercase tracking-wider">
                    <CreditCard className="size-3.5 text-[var(--brand)]" />
                    <span>Folio (PHP)</span>
                  </div>

                  <div className="p-4 bg-[var(--bg-subtle)]/45 rounded-xl border border-[var(--border-subtle)] space-y-3">
                    {isEditing ? (
                      <div className="space-y-3 text-xs">
                        {!isOta && (
                          <div>
                            <label className="block text-[var(--text-primary)] font-medium mb-1">
                              Total Price (₱)
                            </label>
                            <input
                              type="number"
                              min={0}
                              value={totalPrice}
                              onChange={(e) => setTotalPrice(Number(e.target.value))}
                              className="w-full px-3 py-1.5 border border-[var(--border-strong)] bg-[var(--bg-input)] rounded-md text-sm text-[var(--text-primary)] tabular-nums focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] outline-hidden"
                            />
                          </div>
                        )}

                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[var(--text-primary)] font-medium mb-1">
                              Amount Paid (₱)
                            </label>
                            <input
                              type="number"
                              min={0}
                              value={amountPaid}
                              onChange={(e) => setAmountPaid(Number(e.target.value))}
                              className="w-full px-3 py-1.5 border border-[var(--border-strong)] bg-[var(--bg-input)] rounded-md text-sm text-[var(--text-primary)] tabular-nums focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] outline-hidden"
                            />
                          </div>
                          <div>
                            <label className="block text-[var(--text-primary)] font-medium mb-1">
                              Deposit (₱)
                            </label>
                            <input
                              type="number"
                              min={0}
                              value={deposit}
                              onChange={(e) => setDeposit(Number(e.target.value))}
                              className="w-full px-3 py-1.5 border border-[var(--border-strong)] bg-[var(--bg-input)] rounded-md text-sm text-[var(--text-primary)] tabular-nums focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] outline-hidden"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[var(--text-primary)] font-medium mb-1">Adults</label>
                            <input
                              type="number"
                              min={1}
                              max={99}
                              value={numAdults}
                              onChange={(e) => setNumAdults(Number(e.target.value))}
                              className="w-full px-3 py-1.5 border border-[var(--border-strong)] bg-[var(--bg-input)] rounded-md text-sm text-[var(--text-primary)] tabular-nums focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] outline-hidden"
                            />
                          </div>
                          <div>
                            <label className="block text-[var(--text-primary)] font-medium mb-1">Children</label>
                            <input
                              type="number"
                              min={0}
                              max={99}
                              value={numChildren}
                              onChange={(e) => setNumChildren(Number(e.target.value))}
                              className="w-full px-3 py-1.5 border border-[var(--border-strong)] bg-[var(--bg-input)] rounded-md text-sm text-[var(--text-primary)] tabular-nums focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] outline-hidden"
                            />
                          </div>
                        </div>

                        {!isOta && (
                          <div>
                            <label className="block text-[var(--text-primary)] font-medium mb-1">Status</label>
                            <select
                              value={status}
                              onChange={(e) =>
                                setStatus(e.target.value as 'confirmed' | 'pending' | 'noshow')
                              }
                              className="w-full px-3 py-1.5 border border-[var(--border-strong)] rounded-md text-sm text-[var(--text-primary)] focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] outline-hidden bg-[var(--bg-input)]"
                            >
                              <option value="confirmed">Confirmed</option>
                              <option value="pending">Pending</option>
                              <option value="noshow">No Show</option>
                            </select>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-2 text-xs tabular-nums">
                        <div className="flex justify-between items-center text-[var(--text-secondary)]">
                          <span>Total Stay</span>
                          <span className="font-medium text-[var(--text-primary)] text-sm">
                            ₱{booking.total_price.toLocaleString()}
                          </span>
                        </div>
                        <div className="flex justify-between items-center text-[var(--text-secondary)]">
                          <span>Paid</span>
                          <span className="font-medium text-[var(--sage-text)]">
                            ₱{booking.amount_paid.toLocaleString()}
                          </span>
                        </div>
                        <div className="flex justify-between items-center text-[var(--text-secondary)]">
                          <span>Deposit</span>
                          <span className="font-medium text-[var(--text-primary)]">
                            ₱{booking.deposit.toLocaleString()}
                          </span>
                        </div>
                        <div className="pt-2 border-t border-[var(--border-subtle)] flex justify-between items-center">
                          <span className="font-medium text-[var(--text-primary)]">Balance Due</span>
                          <span
                            className={`font-semibold text-sm ${
                              booking.balance_due > 0 ? 'text-[var(--warn-text)]' : 'text-[var(--sage-text)]'
                            }`}
                          >
                            ₱{booking.balance_due.toLocaleString()}
                          </span>
                        </div>

                        {booking.commission_amount > 0 && hasManageBookings && (
                          <div className="pt-1 text-[11px] text-[var(--text-muted)] flex justify-between">
                            <span>Channel Commission</span>
                            <span>₱{booking.commission_amount.toLocaleString()}</span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Beds24 Sync Status */}
              {hasManageBookings && (
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-[11px] font-medium text-[var(--text-secondary)] uppercase tracking-wider">
                    <ExternalLink className="size-3.5 text-[var(--brand)]" />
                    <span>Beds24 Sync</span>
                  </div>

                  <div className="p-3 bg-[var(--bg-subtle)]/45 rounded-lg border border-[var(--border-subtle)] text-xs space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[var(--text-secondary)]">Status</span>
                      <span
                        className={`inline-flex items-center gap-1.5 font-medium capitalize text-xs ${
                          booking.sync.status === 'synced'
                            ? 'text-[var(--sage-text)]'
                            : booking.sync.status === 'pending'
                            ? 'text-[var(--warn-text)]'
                            : booking.sync.status === 'failed'
                            ? 'text-[var(--danger-text)]'
                            : 'text-[var(--text-secondary)]'
                        }`}
                      >
                        <span
                          className={`size-1.5 rounded-full ${
                            booking.sync.status === 'synced'
                              ? 'bg-[var(--cta)]'
                              : booking.sync.status === 'pending'
                              ? 'bg-[var(--warn-text)]'
                              : booking.sync.status === 'failed'
                              ? 'bg-[var(--danger)]'
                              : 'bg-[var(--text-muted)]'
                          }`}
                        />
                        {booking.sync.status.replace('_', ' ')}
                      </span>
                    </div>

                    {booking.sync.beds24_booking_id && (
                      <div className="flex items-center justify-between">
                        <span className="text-[var(--text-secondary)]">Beds24 ID</span>
                        <span className="font-mono text-[var(--text-primary)]">
                          {booking.sync.beds24_booking_id}
                        </span>
                      </div>
                    )}

                    {booking.sync.last_synced_at && (
                      <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] tabular-nums">
                        <span>Last Synced</span>
                        <span>{new Date(booking.sync.last_synced_at).toLocaleString()}</span>
                      </div>
                    )}

                    {booking.sync.error && (
                      <div className="mt-2 p-2 bg-[var(--danger-wash)] text-[var(--danger-text)] rounded border border-[var(--danger-border)] text-[11px]">
                        {booking.sync.error}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Cancel Confirmation + Retained / Forfeited Deposit Panel */}
            {showCancelConfirm && (
              <div className="px-6 py-4 border-t border-[var(--danger-border)] bg-[var(--danger-wash)]/55 space-y-3 text-xs shrink-0">
                <div className="space-y-1">
                  <span className="font-semibold text-[var(--danger-text)] block">
                    Cancel Reservation #{booking.id}
                  </span>
                  <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                    Cancelling voids all system-generated booking and rule ledger rows automatically.
                  </p>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-[var(--text-primary)] mb-1 flex items-center justify-between">
                    <span>Retained / Forfeited Deposit (₱)</span>
                    <span className="text-[10.5px] text-[var(--text-muted)] font-normal">
                      {hasManageFinancials
                        ? 'Posts manual forfeited-deposit row if > ₱0'
                        : 'Finance records manual row if > ₱0'}
                    </span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono text-[var(--text-muted)] pointer-events-none">
                      ₱
                    </span>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={retainedAmount}
                      onChange={(e) => setRetainedAmount(e.target.value)}
                      placeholder="0.00"
                      className="w-full h-9 pl-7 pr-3 text-xs bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowCancelConfirm(false)}
                    disabled={isCanceling}
                    className="px-3 py-1.5 bg-[var(--bg-surface)] border border-[var(--border-strong)] text-[var(--text-primary)] rounded-lg text-xs font-medium hover:bg-[var(--bg-hover)] cursor-pointer"
                  >
                    Keep Booking
                  </button>
                  <button
                    type="button"
                    onClick={handleCancelBooking}
                    disabled={isCanceling}
                    className="px-3.5 py-1.5 bg-[var(--danger)] hover:bg-[var(--danger-hover)] text-[var(--cta-fg)] rounded-lg text-xs font-medium disabled:opacity-50 cursor-pointer"
                  >
                    {isCanceling ? 'Cancelling...' : 'Confirm Cancel'}
                  </button>
                </div>
              </div>
            )}

            {/* Footer Actions */}
            <div className="px-6 py-4 border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 flex items-center justify-between shrink-0">
              {isEditing ? (
                <div className="flex items-center justify-end gap-2 w-full">
                  <button
                    type="button"
                    onClick={() => {
                      setIsEditing(false);
                      setErrorMessage(null);
                    }}
                    disabled={isSaving}
                    className="px-4 py-2 border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] rounded-lg text-xs font-medium transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleSave}
                    disabled={isSaving}
                    className="px-5 py-2 bg-[var(--cta)] hover:bg-[var(--cta-hover)] text-[var(--cta-fg)] rounded-lg text-xs font-medium transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    {isSaving ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              ) : (
                <div className="flex items-center justify-between w-full">
                  {hasManageBookings && !isBlock && booking.status !== 'canceled' && !showCancelConfirm ? (
                    <button
                      type="button"
                      onClick={() => {
                        if (isOta) {
                          setErrorMessage(
                            `Cancel this reservation directly on ${otaConfig.label}.`
                          );
                        } else {
                          setRetainedAmount(
                            String(
                              booking.deposit > 0
                                ? booking.deposit
                                : booking.amount_paid > 0
                                ? booking.amount_paid
                                : 0
                            )
                          );
                          setShowCancelConfirm(true);
                        }
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border transition-colors ${
                        isOta
                          ? 'border-[var(--border-subtle)] text-[var(--text-muted)] bg-[var(--bg-subtle)] cursor-not-allowed'
                          : 'border-[var(--danger-border)] text-[var(--danger-text)] hover:bg-[var(--danger-wash)] cursor-pointer'
                      }`}
                    >
                      <Trash2 className="size-3.5" />
                      <span>Cancel Booking</span>
                    </button>
                  ) : (
                    <div />
                  )}

                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2 bg-[var(--bg-surface)] border border-[var(--border-strong)] hover:bg-[var(--bg-subtle)] text-[var(--text-primary)] rounded-lg text-xs font-medium transition-colors cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
