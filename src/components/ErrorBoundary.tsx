import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RefreshCw } from 'lucide-react';
import { BrandLogo } from './BrandLogo';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

/**
 * Global safety net ensuring a corrupt image or unexpected runtime glitch
 * never leaves customers staring at a blank screen.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Singla Marble House ErrorBoundary:', error, info);
  }

  handleReload = (): void => {
    this.setState({ hasError: false, message: '' });
    window.location.href = '/';
  };

  render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        style={{
          minHeight: '100dvh',
          display: 'grid',
          placeItems: 'center',
          padding: 24,
          background: 'var(--bg-page)',
        }}
      >
        <div
          className="card panel-card"
          style={{
            maxWidth: 460,
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 14,
          }}
        >
          <BrandLogo variant="stacked" />
          <h1 className="display-title" style={{ fontSize: '1.9rem' }}>
            Something went wrong
          </h1>
          <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
            We caught an unexpected error so the app stayed safe. Tap below to reload cleanly.
          </p>
          <button type="button" className="btn btn-cta-highlight" onClick={this.handleReload}>
            <RefreshCw size={16} /> Reload App
          </button>
        </div>
      </div>
    );
  }
}
