import React from 'react';
import { Button, Card } from '@vinodam/ui';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected display error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[var(--vt-bg)] p-4">
          <Card className="max-w-md w-full p-6 text-center space-y-4">
            <h1 className="font-display text-2xl font-extrabold text-[var(--vt-primary)]">
              Oops! Something tripped up
            </h1>
            <p className="text-sm text-[var(--vt-fg-muted)]">{this.state.message}</p>
            <div className="flex justify-center gap-2">
              <Button onClick={() => window.location.reload()}>Reload Page</Button>
              <Button
                variant="outline"
                onClick={() => {
                  this.setState({ hasError: false, message: '' });
                  window.location.href = '/';
                }}
              >
                Go Home
              </Button>
            </div>
          </Card>
        </div>
      );
    }
    return this.props.children;
  }
}
