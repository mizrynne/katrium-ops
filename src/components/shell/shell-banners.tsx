import { WifiOff, Clock, ShieldAlert, X, CloudOff } from 'lucide-react';
import { useUiStore } from '@/stores/use-ui-store';
import { useOnlineStatus } from '@/hooks/use-online-status';

export function ShellBanners() {
  const isOnline = useOnlineStatus();
  const {
    serverUnreachable,
    setServerUnreachable,
    rateLimitBanner,
    setRateLimitBanner,
    permissionErrorBanner,
    setPermissionErrorBanner,
  } = useUiStore();

  return (
    <div className="shrink-0">
      {!isOnline && (
        <div
          role="status"
          className="bg-[var(--warn-wash)] border-b border-[var(--warn-border)] px-6 py-2 flex items-center gap-2 text-xs text-[var(--warn-text)]"
        >
          <CloudOff className="size-3.5 shrink-0" />
          <span>
            <strong>Offline mode.</strong> Showing cached App Shell until your connection returns.
          </span>
        </div>
      )}

      {serverUnreachable && (
        <div className="bg-[var(--warn-wash)] border-b border-[var(--warn-border)] px-6 py-2.5 flex items-center justify-between text-xs text-[var(--warn-text)]">
          <div className="flex items-center gap-2">
            <WifiOff className="size-4 shrink-0" />
            <span>
              <strong>Can&apos;t reach the server.</strong> Your session has been kept — check your connection or try refreshing.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setServerUnreachable(false)}
            className="p-1 rounded hover:bg-[var(--bg-hover)] text-[var(--warn-text)] cursor-pointer"
            title="Dismiss"
          >
            <X className="size-3.5" />
          </button>
        </div>
      )}

      {rateLimitBanner && (
        <div className="bg-[var(--brand-subtle)] border-b border-[var(--border-subtle)] px-6 py-2.5 flex items-center justify-between text-xs text-[var(--brand)]">
          <div className="flex items-center gap-2">
            <Clock className="size-4 shrink-0" />
            <span>{rateLimitBanner.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setRateLimitBanner(null)}
            className="p-1 rounded hover:bg-[var(--bg-hover)] text-[var(--brand)] cursor-pointer"
            title="Dismiss"
          >
            <X className="size-3.5" />
          </button>
        </div>
      )}

      {permissionErrorBanner && (
        <div className="bg-[var(--danger-wash)] border-b border-[var(--danger-border)] px-6 py-2.5 flex items-center justify-between text-xs text-[var(--danger-text)]">
          <div className="flex items-center gap-2">
            <ShieldAlert className="size-4 shrink-0" />
            <span>{permissionErrorBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setPermissionErrorBanner(null)}
            className="p-1 rounded hover:bg-[var(--bg-hover)] text-[var(--danger-text)] cursor-pointer"
            title="Dismiss"
          >
            <X className="size-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
