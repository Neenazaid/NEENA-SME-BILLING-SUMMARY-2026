import { FolderSync, ReceiptText, ShieldCheck } from 'lucide-react';

interface AuthScreenProps {
  onSignIn: () => void;
  isSigningIn: boolean;
  authError: string;
}

export function AuthScreen({ onSignIn, isSigningIn, authError }: AuthScreenProps) {
  return (
    <div className="min-h-screen bg-surface text-on-surface flex flex-col items-center justify-center p-6">
      <div className="w-full max-w-md bg-surface-container border border-outline-variant rounded-xl p-6 sm:p-8 space-y-6 shadow-2xl">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-primary-container flex items-center justify-center text-on-primary-container shrink-0">
            <ReceiptText className="w-5 h-5" strokeWidth={2.2} />
          </div>
          <div>
            <h1 className="font-display text-xl font-semibold text-on-surface">
              Billing Tracker 2026
            </h1>
            <p className="text-xs text-on-surface-variant">
              Penjejakan bil kempen media &amp; penyegerakan Google Drive
            </p>
          </div>
        </div>

        <div className="bg-surface-container-low border border-outline-variant rounded-xl p-4 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-secondary">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>Akses Google Drive, Sheets &amp; Firestore</span>
          </div>
          <p className="text-xs sm:text-sm text-on-surface-variant leading-relaxed">
            Log masuk dengan akaun Google anda untuk membaca folder{' '}
            <strong className="text-on-surface">Billing Summary</strong> di Google Drive, menyegerakkan helaian kerja Google Sheets, dan menyimpan rekod ke pangkalan data awan.
          </p>
          <div className="flex items-center gap-2 text-xs text-primary pt-1">
            <FolderSync className="w-3.5 h-3.5 shrink-0" />
            <span>Kebenaran baca sahaja untuk Google Drive &amp; Sheets</span>
          </div>
        </div>

        {authError && (
          <div className="px-4 py-3 rounded-lg bg-error-container/60 border border-error/40 text-xs sm:text-sm text-on-error-container">
            {authError}
          </div>
        )}

        <button
          type="button"
          onClick={onSignIn}
          disabled={isSigningIn}
          className="gsi-material-button w-full flex items-center justify-center gap-3 px-4 py-2.5 rounded-lg bg-white hover:bg-slate-100 disabled:opacity-60 text-[#1f1f1f] border border-[#747775]/40 text-sm font-medium transition-colors cursor-pointer shadow-sm"
        >
          <span className="w-5 h-5 shrink-0 flex items-center justify-center">
            <svg
              version="1.1"
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 48 48"
              className="w-5 h-5 block"
              aria-hidden="true"
            >
              <path
                fill="#EA4335"
                d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
              />
              <path
                fill="#4285F4"
                d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
              />
              <path
                fill="#FBBC05"
                d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
              />
              <path
                fill="#34A853"
                d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
              />
              <path fill="none" d="M0 0h48v48H0z" />
            </svg>
          </span>
          <span>{isSigningIn ? 'Menghubungkan akaun...' : 'Sign in with Google'}</span>
        </button>
      </div>
    </div>
  );
}
