interface LoadingStateProps {
  city?: string;
  onCancel: () => void;
  isCancelling?: boolean;
}

export function LoadingState({ city, onCancel, isCancelling = false }: LoadingStateProps) {
  return (
    <section
      role="status"
      aria-live="polite"
      aria-label="Loading hotel rates"
      className="space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
        <div className="flex items-center gap-3">
          <span
            className="h-5 w-5 animate-spin rounded-full border-2 border-teal-600 border-t-transparent"
            aria-hidden="true"
          />
          <div>
            <p className="text-sm font-bold text-navy-900">
              {isCancelling
                ? 'Cancelling search...'
                : `Searching hotels${city ? ` in ${city}` : ''}...`}
            </p>
            <p className="text-xs text-slate-500">
              Asking Supplier A and Supplier B at the same time.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onCancel}
          disabled={isCancelling}
          className="rounded-xl border border-rose-200 bg-white px-4 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 disabled:cursor-not-allowed disabled:opacity-60"
        >
          Cancel search
        </button>
      </div>

      <div className="grid animate-pulse grid-cols-1 gap-4 lg:grid-cols-3" aria-hidden="true">
        <div className="h-64 rounded-2xl bg-slate-200 lg:col-span-2" />
        <div className="h-64 rounded-2xl bg-slate-100" />
      </div>
    </section>
  );
}
