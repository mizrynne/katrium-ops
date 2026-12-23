import React from 'react';
import { UserKey } from 'lucide-react';
import type { UnitPartner } from '@/types/unit.types';

interface UnitOwnerLabelProps {
  partner?: UnitPartner | null;
  showEmail?: boolean;
  className?: string;
}

export const UnitOwnerLabel: React.FC<UnitOwnerLabelProps> = ({
  partner,
  showEmail = false,
  className = '',
}) => {
  if (partner) {
    return (
      <span className={`inline-flex items-center gap-1.5 min-w-0 max-w-full ${className}`}>
        <UserKey
          className="size-3.5 shrink-0 text-[var(--sage-text)]"
          aria-hidden="true"
        />
        <span className="font-medium text-[var(--text-primary)] truncate">
          {showEmail ? `${partner.name} (${partner.email})` : partner.name}
        </span>
      </span>
    );
  }

  return (
    <span className={`inline-flex items-center gap-1.5 min-w-0 max-w-full ${className}`}>
      <span
        aria-hidden="true"
        className="inline-block size-3.5 shrink-0 bg-[var(--sage-text)] [mask-image:url(/km-logo.png)] [mask-size:contain] [mask-repeat:no-repeat] [mask-position:center] [-webkit-mask-image:url(/km-logo.png)] [-webkit-mask-size:contain] [-webkit-mask-repeat:no-repeat] [-webkit-mask-position:center]"
      />
      <span className="text-[var(--text-muted)] truncate">KM Staycations</span>
    </span>
  );
};
