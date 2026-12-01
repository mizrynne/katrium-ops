import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ShellErrorBoundaryProps {
  children: ReactNode;
  resetKey?: string;
}

interface ShellErrorBoundaryState {
  hasError: boolean;
  errorMessage: string | null;
}

export class ShellErrorBoundary extends Component<
  ShellErrorBoundaryProps,
  ShellErrorBoundaryState
> {
  state: ShellErrorBoundaryState = {
    hasError: false,
    errorMessage: null,
  };

  static getDerivedStateFromError(error: Error): ShellErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected view error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('AppShell route error:', error, info);
  }

  componentDidUpdate(prevProps: ShellErrorBoundaryProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, errorMessage: null });
    }
  }

  handleRetry = () => {
    this.setState({ hasError: false, errorMessage: null });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="h-full min-h-[320px] flex items-center justify-center">
          <div className="max-w-md w-full rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-6 text-center space-y-4">
            <div className="mx-auto size-11 rounded-full bg-[var(--danger-wash)] border border-[var(--danger-border)] text-[var(--danger-text)] flex items-center justify-center">
              <AlertTriangle className="size-5" />
            </div>
            <div className="space-y-1">
              <h2 className="font-serif text-xl font-semibold text-[var(--text-primary)]">
                Unable to render this view
              </h2>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                {this.state.errorMessage || 'A problem occurred while loading this page.'}
              </p>
            </div>
            <button
              type="button"
              onClick={this.handleRetry}
              className="inline-flex items-center gap-2 h-9 px-4 rounded-lg bg-[var(--cta)] hover:bg-[var(--cta-hover)] text-[var(--cta-fg)] text-xs font-medium transition-colors cursor-pointer"
            >
              <RotateCcw className="size-3.5" />
              <span>Retry View</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
