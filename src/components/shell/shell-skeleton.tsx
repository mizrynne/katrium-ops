export function ShellContentSkeleton() {
  return (
    <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Loading view">
      {/* Page Title & Actions Skeleton */}
      <div className="flex items-center justify-between gap-4">
        <div className="h-8 w-52 rounded-lg bg-[var(--bg-subtle)]" />
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-24 rounded-lg bg-[var(--bg-subtle)]" />
          <div className="h-9 w-32 rounded-lg bg-[var(--bg-subtle)]" />
        </div>
      </div>

      {/* Filter / Toolbar Strip Skeleton */}
      <div className="h-14 w-full rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-3 flex items-center gap-3">
        <div className="h-8 w-64 rounded-lg bg-[var(--bg-subtle)]" />
        <div className="h-8 w-36 rounded-lg bg-[var(--bg-subtle)]" />
        <div className="h-8 w-36 rounded-lg bg-[var(--bg-subtle)]" />
      </div>

      {/* Summary Cards Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="h-24 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 space-y-2.5"
          >
            <div className="h-3 w-24 rounded bg-[var(--bg-subtle)]" />
            <div className="h-6 w-20 rounded bg-[var(--bg-subtle)]" />
          </div>
        ))}
      </div>

      {/* Main Content Surface */}
      <div className="h-[340px] rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-3">
        <div className="h-4 w-44 rounded bg-[var(--bg-subtle)]" />
        <div className="h-10 w-full rounded-lg bg-[var(--bg-subtle)]/70" />
        <div className="h-10 w-full rounded-lg bg-[var(--bg-subtle)]/50" />
        <div className="h-10 w-full rounded-lg bg-[var(--bg-subtle)]/70" />
        <div className="h-10 w-full rounded-lg bg-[var(--bg-subtle)]/50" />
      </div>
    </div>
  );
}

export function AppShellBootSkeleton() {
  return (
    <div className="flex h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Persistent Desktop Rail Placeholder */}
      <aside className="hidden md:flex flex-col w-[240px] bg-[var(--bg-sidebar)] border-r border-[var(--border-subtle)] p-4 space-y-6 shrink-0 animate-pulse">
        <div className="flex items-center gap-2.5 pt-1">
          <div className="size-8 rounded-lg bg-[var(--bg-subtle)]" />
          <div className="h-4 w-28 rounded bg-[var(--bg-subtle)]" />
        </div>
        <div className="space-y-2">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-9 w-full rounded-lg bg-[var(--bg-subtle)]/75" />
          ))}
        </div>
      </aside>

      {/* Main Viewport Placeholder */}
      <main className="flex-1 min-w-0 p-6 lg:p-7 overflow-hidden">
        <ShellContentSkeleton />
      </main>
    </div>
  );
}

export function PublicRouteFallback() {
  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] flex items-center justify-center">
      <div className="size-8 rounded-full border-2 border-[var(--border-strong)] border-t-[var(--brand)] animate-spin" />
    </div>
  );
}
