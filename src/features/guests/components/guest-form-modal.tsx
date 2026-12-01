import React, { useState } from 'react';
import { X, Plus, User, Mail, Phone, Globe, Crown, ShieldAlert, AlertCircle, FileText } from 'lucide-react';
import type { Guest, CreateGuestPayload, UpdateGuestPayload, GuestTag } from '../types';

interface GuestFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: CreateGuestPayload | UpdateGuestPayload, guestId?: number) => Promise<void>;
  editingGuest: Guest | null;
  isStaff: boolean;
}

const COUNTRY_OPTIONS = [
  { code: 'PH', label: 'Philippines (PH)' },
  { code: 'US', label: 'United States (US)' },
  { code: 'SG', label: 'Singapore (SG)' },
  { code: 'AU', label: 'Australia (AU)' },
  { code: 'JP', label: 'Japan (JP)' },
  { code: 'GB', label: 'United Kingdom (GB)' },
  { code: 'CA', label: 'Canada (CA)' },
  { code: 'KR', label: 'South Korea (KR)' },
  { code: 'AE', label: 'United Arab Emirates (AE)' },
  { code: 'CN', label: 'China (CN)' },
  { code: 'DE', label: 'Germany (DE)' },
  { code: 'HK', label: 'Hong Kong (HK)' },
];

export const GuestFormModal: React.FC<GuestFormModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  editingGuest,
  isStaff,
}) => {
  const isEditing = !!editingGuest;

  const [firstName, setFirstName] = useState<string>(editingGuest?.first_name ?? '');
  const [lastName, setLastName] = useState<string>(editingGuest?.last_name ?? '');
  const [email, setEmail] = useState<string>(editingGuest?.email ?? '');
  const [phone, setPhone] = useState<string>(editingGuest?.phone ?? '');
  const [mobile, setMobile] = useState<string>(editingGuest?.mobile ?? '');
  const [country, setCountry] = useState<string>(editingGuest?.country ?? 'PH');
  const [tag, setTag] = useState<GuestTag>(editingGuest?.tag ?? 'regular');
  const [notes, setNotes] = useState<string>(editingGuest?.notes ?? '');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [apiError, setApiError] = useState<{ message?: string; errors?: Record<string, string[]> } | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setApiError(null);

    const hasIdentifier =
      Boolean(firstName.trim()) ||
      Boolean(lastName.trim()) ||
      Boolean(email.trim()) ||
      Boolean(phone.trim()) ||
      Boolean(mobile.trim());

    if (!hasIdentifier) {
      setApiError({
        errors: {
          first_name: [
            'Provide at least a name, email, or phone number.',
          ],
        },
      });
      return;
    }

    setIsSubmitting(true);
    try {
      let finalPhone = phone.trim() || null;
      const finalMobile = mobile.trim() || null;
      if (!isEditing && !finalPhone && finalMobile) {
        finalPhone = finalMobile;
      }

      const payload: CreateGuestPayload = {
        first_name: firstName.trim() || null,
        last_name: lastName.trim() || null,
        email: email.trim().toLowerCase() || null,
        phone: finalPhone,
        mobile: finalMobile,
        country: country.trim().toUpperCase() || 'PH',
        tag: isStaff ? tag : 'regular',
        notes: isStaff ? notes.trim() || null : null,
      };

      if (isEditing) {
        await onSubmit(payload, editingGuest.id);
      } else {
        await onSubmit(payload);
      }
      onClose();
    } catch (err: unknown) {
      console.error('Submit guest error:', err);
      const resData = (err as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } })?.response?.data;
      if (resData) {
        setApiError(resData);
      } else {
        setApiError({
          message: (err as Error)?.message || 'Failed to save guest profile.',
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs animate-in fade-in duration-150">
      <div
        className="w-full max-w-xl max-h-[90vh] bg-[var(--bg-surface)] rounded-2xl shadow-xl border border-[var(--border-subtle)] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4.5 border-b border-[var(--border-subtle)] flex items-center justify-between shrink-0 bg-[var(--bg-subtle)]/50">
          <div className="flex items-center gap-2.5">
            <div className="size-8 rounded-lg bg-[var(--brand-nav-bg)] text-[var(--brand-nav-text)] flex items-center justify-center border border-[var(--brand-nav-border)]">
              <User className="size-4" />
            </div>
            <h2 className="font-serif text-lg font-semibold text-[var(--text-primary)] tracking-tight">
              {isEditing ? `Edit Guest: ${editingGuest.full_name || 'Guest'}` : 'Register Guest'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] rounded-lg hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4 text-xs">
          {apiError?.message && (
            <div className="p-3 bg-[var(--danger-wash)] border border-[var(--danger-border)] rounded-lg flex items-start gap-2 text-[var(--danger-text)]">
              <AlertCircle className="size-4 text-[var(--danger)] shrink-0 mt-0.5" />
              <span>{apiError.message}</span>
            </div>
          )}

          {/* Names */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[var(--text-primary)] mb-1">
                First Name
              </label>
              <input
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="e.g. Sofia"
                className={`w-full h-10 px-3 bg-[var(--bg-input)] border rounded-lg text-xs sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] ${
                  apiError?.errors?.first_name ? 'border-[var(--danger)] bg-[var(--danger-wash)]/40' : 'border-[var(--border-strong)]'
                }`}
              />
              {apiError?.errors?.first_name && (
                <p className="text-[11px] text-[var(--danger-text)] mt-1">{apiError.errors.first_name[0]}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-primary)] mb-1">
                Last Name
              </label>
              <input
                type="text"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="e.g. Mercado"
                className={`w-full h-10 px-3 bg-[var(--bg-input)] border rounded-lg text-xs sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] ${
                  apiError?.errors?.last_name ? 'border-[var(--danger)] bg-[var(--danger-wash)]/40' : 'border-[var(--border-strong)]'
                }`}
              />
              {apiError?.errors?.last_name && (
                <p className="text-[11px] text-[var(--danger-text)] mt-1">{apiError.errors.last_name[0]}</p>
              )}
            </div>
          </div>

          {/* Contact Details */}
          <div className="space-y-3 bg-[var(--bg-subtle)]/40 p-3.5 rounded-xl border border-[var(--border-subtle)]">
            <div>
              <label className="block text-xs font-medium text-[var(--text-primary)] mb-1 flex items-center gap-1.5">
                <Mail className="size-3.5 text-[var(--text-muted)]" />
                Email Address
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="guest@example.com"
                className={`w-full h-9.5 px-3 bg-[var(--bg-input)] border rounded-lg text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] ${
                  apiError?.errors?.email ? 'border-[var(--danger)] bg-[var(--danger-wash)]/40' : 'border-[var(--border-strong)]'
                }`}
              />
              {apiError?.errors?.email && (
                <p className="text-[11px] text-[var(--danger-text)] mt-1">{apiError.errors.email[0]}</p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[var(--text-primary)] mb-1 flex items-center gap-1.5">
                  <Phone className="size-3.5 text-[var(--text-muted)]" />
                  Primary Phone
                </label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+639171234567"
                  className={`w-full h-9.5 px-3 bg-[var(--bg-input)] border font-mono rounded-lg text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] ${
                    apiError?.errors?.phone ? 'border-[var(--danger)] bg-[var(--danger-wash)]/40' : 'border-[var(--border-strong)]'
                  }`}
                />
                {apiError?.errors?.phone && (
                  <p className="text-[11px] text-[var(--danger-text)] mt-1">{apiError.errors.phone[0]}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--text-primary)] mb-1 flex items-center gap-1.5">
                  <Phone className="size-3.5 text-[var(--text-muted)]" />
                  Secondary Mobile
                </label>
                <input
                  type="text"
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  placeholder="Optional"
                  className={`w-full h-9.5 px-3 bg-[var(--bg-input)] border font-mono rounded-lg text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] ${
                    apiError?.errors?.mobile ? 'border-[var(--danger)] bg-[var(--danger-wash)]/40' : 'border-[var(--border-strong)]'
                  }`}
                />
                {apiError?.errors?.mobile && (
                  <p className="text-[11px] text-[var(--danger-text)] mt-1">{apiError.errors.mobile[0]}</p>
                )}
              </div>
            </div>
          </div>

          {/* Country Selection */}
          <div>
            <label className="block text-xs font-medium text-[var(--text-primary)] mb-1 flex items-center gap-1.5">
              <Globe className="size-3.5 text-[var(--text-muted)]" />
              Country
            </label>
            <select
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className="w-full h-10 px-3 bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-xs text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)]"
            >
              {COUNTRY_OPTIONS.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          {/* Guest Tag (Staff only) */}
          {isStaff && (
            <div>
              <label className="block text-xs font-medium text-[var(--text-primary)] mb-2">
                Guest Tier
              </label>
              <div className="grid grid-cols-3 gap-2.5">
                {(['regular', 'vip', 'blacklisted'] as GuestTag[]).map((t) => {
                  const isSelected = tag === t;
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTag(t)}
                      className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between ${
                        isSelected
                          ? t === 'vip'
                            ? 'border-[var(--cta)] bg-[var(--sage-wash)] ring-1 ring-[var(--cta)]'
                            : t === 'blacklisted'
                            ? 'border-[var(--danger)] bg-[var(--danger-wash)] ring-1 ring-[var(--danger)]'
                            : 'border-[var(--brand)] bg-[var(--brand-nav-bg)] ring-1 ring-[var(--brand)]'
                          : 'border-[var(--border-strong)] hover:border-[var(--text-muted)] bg-[var(--bg-input)]'
                      }`}
                    >
                      <span className="font-medium text-xs text-[var(--text-primary)] capitalize flex items-center gap-1.5">
                        {t === 'vip' && <Crown className="size-3.5 text-[var(--sage-text)]" />}
                        {t === 'blacklisted' && <ShieldAlert className="size-3.5 text-[var(--danger-text)]" />}
                        {t === 'vip' ? 'VIP' : t}
                      </span>
                      {isSelected && (
                        <span
                          className={`size-2 rounded-full ${
                            t === 'vip'
                              ? 'bg-[var(--cta)]'
                              : t === 'blacklisted'
                              ? 'bg-[var(--danger)]'
                              : 'bg-[var(--brand)]'
                          }`}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Staff Notes */}
          {isStaff && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-[var(--text-primary)] flex items-center gap-1.5">
                  <FileText className="size-3.5 text-[var(--text-muted)]" />
                  Notes
                </label>
                <span className="text-[10px] text-[var(--text-muted)] tabular-nums">{notes.length}/255</span>
              </div>
              <textarea
                rows={3}
                maxLength={255}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Guest preferences or remarks..."
                className="w-full p-3 bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] leading-relaxed"
              />
            </div>
          )}
        </form>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 flex items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="px-4 py-2 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-lg hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="px-4.5 py-2 text-xs font-medium text-[var(--cta-fg)] bg-[var(--cta)] hover:bg-[var(--cta-hover)] rounded-lg transition-colors flex items-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-60"
          >
            {isSubmitting ? (
              <>
                <div className="size-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                <span>Saving...</span>
              </>
            ) : (
              <>
                <Plus className="size-3.5" />
                <span>{isEditing ? 'Save Changes' : 'Register Guest'}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
