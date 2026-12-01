import React, { useState, useEffect } from 'react';
import { UserCheck, ShieldAlert, ChevronDown, Check } from 'lucide-react';
import { api } from '@/lib/axios';
import type { UserResource } from '@/features/users/types';

interface PartnerPickerProps {
  value: number | null;
  onChange: (partnerId: number | null) => void;
  canManageUsers: boolean;
  disabled?: boolean;
}

const FALLBACK_PARTNERS: { id: number; name: string; email: string }[] = [
  { id: 3, name: 'David Lim', email: 'david.lim@pampanga-partners.ph' },
  { id: 5, name: 'Roberto Tan', email: 'roberto.tan@azure-invest.ph' },
];

export const PartnerPicker: React.FC<PartnerPickerProps> = ({
  value,
  onChange,
  canManageUsers,
  disabled = false,
}) => {
  const [partners, setPartners] = useState<{ id: number; name: string; email: string }[]>(FALLBACK_PARTNERS);
  const [isLoading, setIsLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (!canManageUsers) return;

    let isMounted = true;
    const fetchPartners = async () => {
      setIsLoading(true);
      try {
        const res = await api.get<{ data: UserResource[] }>('/users', {
          params: { per_page: 100 },
        });
        if (res.data?.data && isMounted) {
          const filtered = res.data.data
            .filter((u) => u.roles.includes('Partner'))
            .map((u) => ({ id: u.id, name: u.name, email: u.email }));
          if (filtered.length > 0) {
            setPartners(filtered);
          }
        }
      } catch (err) {
        console.warn('Failed to fetch partners from /users, keeping fallback partners:', err);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    fetchPartners();
    return () => {
      isMounted = false;
    };
  }, [canManageUsers]);

  if (!canManageUsers) {
    return (
      <div className="p-3 bg-[var(--bg-subtle)] border border-[var(--border-subtle)] rounded-lg text-xs text-[var(--text-secondary)] flex items-center gap-2">
        <ShieldAlert className="size-4 text-[var(--text-muted)] shrink-0" />
        <span>Partner assignment requires user management permission.</span>
      </div>
    );
  }

  const selectedPartner = partners.find((p) => p.id === value);

  return (
    <div className="relative">
      <label className="block text-xs font-medium text-[var(--text-primary)] mb-1">
        Assigned Business Partner
      </label>

      <button
        type="button"
        disabled={disabled || isLoading}
        onClick={() => setIsOpen(!isOpen)}
        className="w-full h-10 px-3 text-left text-xs sm:text-sm bg-[var(--bg-input)] border border-[var(--border-strong)] rounded-lg flex items-center justify-between focus:outline-none focus:ring-2 focus:ring-[var(--cta)]/25 focus:border-[var(--cta)] transition-colors disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
      >
        <div className="flex items-center gap-2 truncate">
          <UserCheck className="size-4 text-[var(--text-muted)] shrink-0" />
          {selectedPartner ? (
            <span className="font-medium text-[var(--text-primary)] truncate">
              {selectedPartner.name}{' '}
              <span className="text-[var(--text-muted)] font-normal">({selectedPartner.email})</span>
            </span>
          ) : (
            <span className="text-[var(--text-secondary)]">House / Unassigned</span>
          )}
        </div>
        <ChevronDown className={`size-4 text-[var(--text-muted)] transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setIsOpen(false)} />
          <div className="absolute left-0 right-0 top-full mt-1 z-40 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl shadow-lg max-h-56 overflow-y-auto py-1 divide-y divide-[var(--border-subtle)] text-xs animate-in fade-in zoom-in-95">
            <button
              type="button"
              onClick={() => {
                onChange(null);
                setIsOpen(false);
              }}
              className={`w-full px-3 py-2 text-left flex items-center justify-between hover:bg-[var(--bg-hover)] cursor-pointer ${
                value === null ? 'bg-[var(--sage-wash)] text-[var(--sage-text)] font-medium' : 'text-[var(--text-primary)]'
              }`}
            >
              <span>House / Unassigned</span>
              {value === null && <Check className="size-4 text-[var(--sage-text)]" />}
            </button>

            {partners.map((partner) => {
              const isSelected = value === partner.id;
              return (
                <button
                  key={partner.id}
                  type="button"
                  onClick={() => {
                    onChange(partner.id);
                    setIsOpen(false);
                  }}
                  className={`w-full px-3 py-2 text-left flex items-center justify-between hover:bg-[var(--bg-hover)] cursor-pointer ${
                    isSelected ? 'bg-[var(--sage-wash)] text-[var(--sage-text)] font-medium' : 'text-[var(--text-primary)]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="font-medium truncate">{partner.name}</div>
                    <div className="text-[11px] text-[var(--text-muted)] truncate">{partner.email}</div>
                  </div>
                  {isSelected && <Check className="size-4 text-[var(--sage-text)] shrink-0" />}
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};
