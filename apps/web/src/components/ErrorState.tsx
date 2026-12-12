import { AlertCircleIcon, RefreshIcon } from './Icons';

interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  onReset?: () => void;
}

export function ErrorState({
  title = 'Search failed',
  message,
  onRetry,
  onReset,
}: ErrorStateProps) {
  return (
    <section
      role="alert"
      className="animate-fade-up rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-sm"
    >
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
        <AlertCircleIcon className="h-6 w-6" />
      </div>
      <h3 className="mt-4 text-lg font-bold text-navy-900">{title}</h3>
      <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">{message}</p>

      <div className="mt-6 flex flex-wrap justify-center gap-3">
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-2 rounded-xl bg-navy-900 px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-navy-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
          >
            <RefreshIcon className="h-4 w-4" />
            Try Again
          </button>
        )}
        {onReset && (
          <button
            type="button"
            onClick={onReset}
            className="rounded-xl border border-slate-200 bg-slate-50 px-5 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
          >
            Reset Search
          </button>
        )}
      </div>
    </section>
  );
}
