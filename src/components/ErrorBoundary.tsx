import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'Ralat tidak dijangka berlaku.',
    };
  }

  render() {
    if (this.state.hasError) {
      let friendlyMessage =
        'Maaf, sambungan pangkalan data atau paparan aplikasi menghadapi masalah.';
      if (this.state.errorMessage.includes('Missing or insufficient permissions')) {
        friendlyMessage =
          'Akses Firestore ditolak oleh peraturan keselamatan. Sila pastikan akaun Google anda disahkan dan cuba muat semula.';
      } else if (this.state.errorMessage.includes('Quota exceeded')) {
        friendlyMessage =
          'Had kuota harian Firestore telah dicapai. Kuota akan ditetapkan semula pada keesokan hari.';
      }

      return (
        <div className="min-h-screen bg-surface text-on-surface flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-surface-container border border-outline-variant rounded-xl p-6 space-y-4">
            <h1 className="font-display text-lg font-semibold text-error">
              Ralat Sistem Billing Tracker 2026
            </h1>
            <p className="text-sm text-on-surface-variant leading-relaxed">
              {friendlyMessage}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg bg-primary-container hover:bg-primary text-on-primary-container text-sm font-semibold transition-colors cursor-pointer"
            >
              Muat Semula Aplikasi
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
