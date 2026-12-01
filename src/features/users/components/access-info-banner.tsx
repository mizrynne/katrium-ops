import React, { useState } from 'react';
import { ShieldCheck, Info, ChevronDown, ChevronUp, KeyRound, UserCheck } from 'lucide-react';
import { ROLE_DEFINITIONS, type RoleName } from '../types';

export const AccessInfoBanner: React.FC = () => {
  const [isExpanded, setIsExpanded] = useState(false);

  return (
    <div className="bg-white border border-neutral-200/80 rounded-xl p-4 shadow-2xs transition-all">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="size-9 rounded-lg bg-orange-50 text-[#e36f3c] flex items-center justify-center shrink-0 mt-0.5 border border-orange-100">
            <ShieldCheck className="size-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-neutral-900 tracking-tight">
                Google Workspace Pre-Provisioning & Access Rules
              </h3>
              <span className="text-[11px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200/60">
                Passwordless
              </span>
            </div>
            <p className="text-xs text-neutral-600 mt-1 leading-relaxed">
              New team members and partners must be pre-provisioned here using their authorized Google email. Passwords
              are never stored. Role permissions provide the baseline, while direct overrides add supplementary access.
            </p>
          </div>
        </div>

        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className="text-xs font-medium text-neutral-600 hover:text-neutral-900 flex items-center gap-1 shrink-0 py-1 px-2.5 rounded-md hover:bg-neutral-100 transition-colors"
        >
          {isExpanded ? 'Hide guide' : 'View role guide'}
          {isExpanded ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
        </button>
      </div>

      {isExpanded && (
        <div className="mt-4 pt-4 border-t border-neutral-100 grid grid-cols-1 md:grid-cols-3 gap-3">
          {(Object.entries(ROLE_DEFINITIONS) as [RoleName, typeof ROLE_DEFINITIONS[RoleName]][]).map(([role, meta]) => (
            <div key={role} className="bg-neutral-50/70 border border-neutral-200/60 rounded-lg p-3 text-xs">
              <div className="flex items-center justify-between mb-1">
                <span className="font-semibold text-neutral-900">{meta.label}</span>
                <span className="text-[10px] font-mono text-neutral-500 uppercase">{role}</span>
              </div>
              <p className="text-neutral-600 text-[11.5px] leading-relaxed mb-2">{meta.description}</p>
              <div className="flex items-center gap-1.5 text-[11px] text-neutral-500 pt-1.5 border-t border-neutral-200/40">
                {role === 'Superadmin' ? (
                  <>
                    <KeyRound className="size-3 text-amber-600 shrink-0" />
                    <span>Unrestricted master access</span>
                  </>
                ) : (
                  <>
                    <UserCheck className="size-3 text-neutral-400 shrink-0" />
                    <span>Supports selective overrides</span>
                  </>
                )}
              </div>
            </div>
          ))}

          <div className="md:col-span-3 bg-amber-50/60 border border-amber-200/50 rounded-lg p-2.5 flex items-center gap-2 text-xs text-amber-900">
            <Info className="size-4 text-amber-600 shrink-0" />
            <span>
              <strong>Rule:</strong> You cannot modify your own role or permission overrides. Only Superadmins can assign the Superadmin role or grant user management capabilities.
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
