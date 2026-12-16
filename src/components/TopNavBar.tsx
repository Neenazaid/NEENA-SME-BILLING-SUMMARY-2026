import { FolderOpen, LogOut, Plus, ReceiptText } from 'lucide-react';

interface TopNavBarProps {
  onOpenDriveModal: () => void;
  onOpenAddModal: () => void;
  userEmail?: string | null;
  onSignOut?: () => void;
}

export function TopNavBar({
  onOpenDriveModal,
  onOpenAddModal,
  userEmail,
  onSignOut,
}: TopNavBarProps) {
  return (
    <header className="w-full border-b border-outline-variant bg-surface-container sticky top-0 z-30">
      <div className="flex justify-between items-center gap-4 w-full px-4 sm:px-6 py-3.5 max-w-7xl mx-auto">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-primary-container flex items-center justify-center text-on-primary-container shrink-0">
            <ReceiptText className="w-5 h-5" strokeWidth={2.2} />
          </div>
          <span className="font-display text-lg sm:text-xl font-semibold tracking-tight text-on-surface whitespace-nowrap truncate">
            Billing Tracker 2026
          </span>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenDriveModal}
            className="inline-flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-on-surface-variant hover:bg-surface-variant hover:text-on-surface transition-colors duration-150 whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <FolderOpen className="w-4 h-4 text-primary shrink-0" />
            <span className="hidden sm:inline">Folder BILLING SUMMARY (Drive)</span>
            <span className="sm:hidden">Drive</span>
          </button>

          <button
            type="button"
            onClick={onOpenAddModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary-container hover:bg-primary text-on-primary-container text-sm font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <Plus className="w-4 h-4 shrink-0" strokeWidth={2.5} />
            <span>Tambah Rekod</span>
          </button>

          {onSignOut && (
            <button
              type="button"
              onClick={onSignOut}
              title={userEmail ? `Log keluar (${userEmail})` : 'Log keluar'}
              aria-label="Log keluar"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-outline-variant bg-surface-container-low text-xs font-medium text-on-surface-variant hover:bg-surface-variant hover:text-on-surface transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden md:inline">Keluar</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
