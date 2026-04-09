import React from 'react';

type AboutModalProps = {
  open: boolean;
  onClose: () => void;
};

export default function AboutModal({ open, onClose }: AboutModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        className="w-full max-w-lg max-h-[85vh] overflow-y-auto bg-th-surface border border-th-border rounded-2xl shadow-2xl p-6"
        role="dialog"
        aria-labelledby="about-title"
        aria-modal="true"
      >
        <div className="flex items-start justify-between gap-4 mb-4">
          <h2 id="about-title" className="text-lg font-semibold text-th-fg">
            About Pine Notebook
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 p-1 rounded-md text-th-fg-3 hover:text-th-fg hover:bg-th-raised transition-colors"
            aria-label="Close"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <section className="mb-5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-th-fg-4 mb-2">Why use this</h3>
          <ul className="text-sm text-th-fg-2 space-y-2 list-disc list-inside leading-relaxed">
            <li>
              Keep passwords, links, code, and free-form notes in one place—structured <strong className="text-th-fg">blocks</strong> or
              simple <strong className="text-th-fg">notes</strong> pages.
            </li>
            <li>
              <strong className="text-th-fg">Search</strong> across everything quickly (titles, blocks, and notes) without sending your
              data to the cloud.
            </li>
            <li>
              Works offline on your computer. <strong className="text-th-fg">Export</strong> or <strong className="text-th-fg">import</strong>{' '}
              pages as files when you want a backup or to move content.
            </li>
            <li>No account, no subscription—just open the app and start writing.</li>
          </ul>
        </section>

        <section className="mb-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-th-fg-4 mb-2">Privacy</h3>
          <div className="text-sm text-th-fg-2 space-y-2 leading-relaxed rounded-xl border border-th-border/60 bg-th-raised/40 p-4">
            <p>
              Your pages, blocks, and notes are stored in a <strong className="text-th-fg">local database on this device</strong>.{' '}
              <strong className="text-th-fg">Pine Notebook</strong> does not require sign-in and does not sync your content to our
              servers—because there is no Pine Notebook cloud service built into the app.
            </p>
            <p>
              You control backups by using <strong className="text-th-fg">export</strong> (and keeping those files safe). If you copy your
              data elsewhere or use third-party backup tools, those services follow their own policies.
            </p>
            <p className="text-th-fg-3 text-xs">
              This app runs in Electron on your machine. Updating the app or your OS may change where application data is stored; your
              content remains local unless you share or upload it yourself.
            </p>
          </div>
        </section>

        <div className="flex justify-end mt-6">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium rounded-lg bg-emerald-600/20 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-600/30 transition-colors"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
