import React from 'react';
import { useNavigate } from 'react-router';
import { ShieldAlert, ArrowLeft, House } from 'lucide-react';

interface UnauthorizedProps {
  title?: string;
  message?: string;
  homePath?: string;
}

export const Unauthorized: React.FC<UnauthorizedProps> = ({
  title = "Access Denied",
  message = "You don't have permission to access this page.",
  homePath = "/",
}) => {
  const navigate = useNavigate();

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] px-4 py-12">
      <div className="w-full max-w-md rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-8 text-center shadow-sm">
        <div className="mx-auto mb-6 flex h-14 w-14 items-center justify-center rounded-full bg-[var(--danger-wash)] text-[var(--danger-text)]">
          <ShieldAlert className="h-7 w-7" />
        </div>

        <h1 className="font-serif text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
          {title}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
          {message}
        </p>

        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--bg-input)] border border-[var(--border-strong)] px-4 py-2.5 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            Return
          </button>

          <button
            type="button"
            onClick={() => navigate(homePath)}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--cta)] px-4 py-2.5 text-sm font-medium text-[var(--cta-fg)] transition-colors hover:bg-[var(--cta-hover)] cursor-pointer"
          >
            <House className="h-4 w-4" />
            Go Home
          </button>
        </div>
      </div>
    </div>
  );
};

export default Unauthorized;