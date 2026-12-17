import { Component, type ErrorInfo, type ReactNode } from 'react';
import { MotionConfig } from 'motion/react';
import { BrowserRouter } from 'react-router-dom';
import { PortalSessionProvider } from '../context/PortalSessionContext';
import i18n from '../i18n';
import { AppRoutes } from './routes';

interface ErrorBoundaryState {
  hasError: boolean;
}

class AppErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[Axentra UI Error]', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F8FAFC] text-[#101C36] flex items-center justify-center p-6">
          <div className="max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 text-center space-y-3 shadow-sm">
            <h1 className="text-lg font-semibold">{i18n.t('portal.errors.boundaryTitle')}</h1>
            <p className="text-sm text-[#5B6784]">
              {i18n.t('portal.errors.boundaryBody')}
            </p>
            <a
              href="/"
              className="inline-flex items-center justify-center rounded-full bg-[#315CEB] px-5 py-2 text-xs font-semibold text-white hover:bg-[#244BD1]"
            >
              {i18n.t('portal.errors.boundaryAction')}
            </a>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <AppErrorBoundary>
        <BrowserRouter>
          <PortalSessionProvider>
            <AppRoutes />
          </PortalSessionProvider>
        </BrowserRouter>
      </AppErrorBoundary>
    </MotionConfig>
  );
}
