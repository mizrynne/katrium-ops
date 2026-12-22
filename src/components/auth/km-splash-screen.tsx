import { useEffect, useState } from 'react';

interface KmSplashScreenProps {
  /** Hold the splash open while session restoration is still running. */
  isReady: boolean;
  /** Called once the assembly animation + fade-out complete. */
  onComplete: () => void;
}

export function KmSplashScreen({ isReady, onComplete }: KmSplashScreenProps) {
  const [showFinishEffects, setShowFinishEffects] = useState(false);
  const [animFinished, setAnimFinished] = useState(false);
  const [isFadingOut, setIsFadingOut] = useState(false);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      const revealTimer = window.setTimeout(() => setShowFinishEffects(true), 0);
      const doneTimer = window.setTimeout(() => setAnimFinished(true), 420);
      return () => {
        window.clearTimeout(revealTimer);
        window.clearTimeout(doneTimer);
      };
    }

    // Pieces settle by ~1.19s; trigger joy hop + metallic shimmer sweep right as the head lands
    const fxTimer = window.setTimeout(() => {
      setShowFinishEffects(true);
    }, 1120);

    // Wait for hop (0.55s) and shimmer sweep (0.82s) to finish cleanly
    const doneTimer = window.setTimeout(() => {
      setAnimFinished(true);
    }, 2000);

    return () => {
      window.clearTimeout(fxTimer);
      window.clearTimeout(doneTimer);
    };
  }, []);

  useEffect(() => {
    if (!animFinished || !isReady) return;

    const fadeTimer = window.setTimeout(() => {
      setIsFadingOut(true);
    }, 0);

    const completeTimer = window.setTimeout(() => {
      onComplete();
    }, 340);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(completeTimer);
    };
  }, [animFinished, isReady, onComplete]);

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading KM Staycations"
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[var(--bg-canvas)] select-none transition-opacity duration-300 ease-out ${
        isFadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Subtle warm radial glow behind the assembled mark */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_48%_42%_at_50%_46%,var(--warn-wash),transparent_72%)] opacity-65"
      />

      <div className="relative z-10 flex flex-col items-center gap-6 px-6">
        {/* Animated 4-piece KM Staycations emblem */}
        <div
          className={`relative size-36 sm:size-44 ${
            showFinishEffects ? 'km-joy-hop' : ''
          }`}
        >
          <svg
            viewBox="0 0 1459 1458"
            className="size-full overflow-visible"
            aria-hidden="true"
          >
            <image
              href="/km-pieces/stem.png"
              x={137}
              y={192}
              width={744}
              height={1260}
              className="km-piece-stem"
            />
            <image
              href="/km-pieces/arm.png"
              x={549}
              y={1}
              width={257}
              height={772}
              className="km-piece-arm"
            />
            <image
              href="/km-pieces/heart.png"
              x={653}
              y={345}
              width={666}
              height={938}
              className="km-piece-heart"
            />
            <image
              href="/km-pieces/head.png"
              x={379}
              y={251}
              width={249}
              height={253}
              className="km-piece-head"
            />
          </svg>

          {/* Shimmer sweep masked strictly to the assembled KM logo silhouette */}
          {showFinishEffects && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 overflow-hidden"
              style={{
                WebkitMaskImage: 'url(/km-logo.png)',
                WebkitMaskSize: 'contain',
                WebkitMaskRepeat: 'no-repeat',
                WebkitMaskPosition: 'center',
                maskImage: 'url(/km-logo.png)',
                maskSize: 'contain',
                maskRepeat: 'no-repeat',
                maskPosition: 'center',
              }}
            >
              <div className="km-shimmer absolute inset-y-0 -left-1/3 w-2/3 bg-gradient-to-r from-transparent via-white/80 to-transparent" />
            </div>
          )}
        </div>

        {/* Wordmark */}
        <div
          className={`text-center transition-all duration-500 ease-out ${
            showFinishEffects
              ? 'opacity-100 translate-y-0'
              : 'opacity-0 translate-y-2'
          }`}
        >
          <p className="font-serif text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
            KM Staycations
          </p>
          <p className="text-xs text-[var(--text-secondary)] mt-1 tracking-wide">
            We make every stay worry-free
          </p>
        </div>
      </div>
    </div>
  );
}
