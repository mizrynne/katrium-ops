import { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '@/hooks/use-pwa-install';

interface PwaInstallButtonProps {
  compact?: boolean;
}

export function PwaInstallButton({ compact = false }: PwaInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return compact ? (
      <button
        type="button"
        onClick={() => void install()}
        className="size-8 rounded-lg flex items-center justify-center text-[var(--sage-text)] bg-[var(--sage-wash)] border border-[var(--sage-border)] hover:opacity-90 transition-opacity cursor-pointer"
        title="Install App"
        aria-label="Install App"
      >
        <Download className="size-4 shrink-0" />
      </button>
    ) : (
      <button
        type="button"
        onClick={() => void install()}
        className="flex w-full items-center gap-2.5 px-3 py-2 rounded-lg transition-colors font-medium text-[var(--sage-text)] bg-[var(--sage-wash)] border border-[var(--sage-border)] hover:opacity-90 whitespace-nowrap cursor-pointer"
      >
        <Download className="size-3.5 shrink-0" />
        <span className="text-xs">Install App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        {compact ? (
          <button
            type="button"
            onClick={() => setShowIOSGuide(true)}
            className="size-8 rounded-lg flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
            title="Install on iOS"
            aria-label="Install on iOS"
          >
            <Download className="size-4 shrink-0" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setShowIOSGuide(true)}
            className="flex w-full items-center gap-2.5 px-3 py-2 rounded-lg transition-colors font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] whitespace-nowrap cursor-pointer"
          >
            <Download className="size-3.5 shrink-0" />
            <span className="text-xs">Install App</span>
          </button>
        )}

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]">
            <div className="w-full max-w-sm rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-6 shadow-[var(--shadow-card)] text-[var(--text-primary)]">
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-serif text-lg font-semibold">
                  Install K-atriuM on iOS
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="p-1 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
                  aria-label="Close"
                >
                  <X className="size-4" />
                </button>
              </div>
              <ol className="mt-3 space-y-2 text-xs text-[var(--text-secondary)] leading-relaxed">
                <li className="flex items-center gap-2">
                  <span className="size-5 rounded-full bg-[var(--bg-subtle)] text-[var(--text-primary)] font-medium flex items-center justify-center shrink-0">
                    1
                  </span>
                  <span>
                    Tap the <strong className="text-[var(--text-primary)] inline-flex items-center gap-1">Share <Share className="size-3 inline" /></strong> button in Safari&apos;s toolbar.
                  </span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="size-5 rounded-full bg-[var(--bg-subtle)] text-[var(--text-primary)] font-medium flex items-center justify-center shrink-0">
                    2
                  </span>
                  <span>
                    Scroll down and tap <strong className="text-[var(--text-primary)]">Add to Home Screen</strong>.
                  </span>
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full h-9 rounded-lg bg-[var(--cta)] hover:bg-[var(--cta-hover)] text-[var(--cta-fg)] text-xs font-medium transition-colors cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
