import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Button } from './Button';
import { IconAlert, IconRefresh } from './Icons';

interface ErrorBoundaryProps {
  children: ReactNode;
  resetKey?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps): void {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false });
    }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[Axentra Admin] Render failure:', error, info.componentStack);
  }

  private handleReload = (): void => {
    this.setState({ hasError: false });
  };

  render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        role="alert"
        className="mx-auto max-w-2xl rounded-[6px] border border-ax-danger-border bg-ax-surface p-6"
      >
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[6px] bg-ax-danger-bg text-ax-danger-text">
            <IconAlert size={18} />
          </span>
          <div className="space-y-2">
            <h1 className="text-base font-semibold text-ax-text">
              This view ran into a problem
            </h1>
            <p className="text-xs leading-relaxed text-ax-text-subtle">
              Reload this view or switch to another tab. If the problem persists, refresh this
              Confluence page.
            </p>
            <div className="pt-1">
              <Button variant="primary" size="sm" onClick={this.handleReload}>
                <IconRefresh size={13} />
                <span>Reload view</span>
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }
}
