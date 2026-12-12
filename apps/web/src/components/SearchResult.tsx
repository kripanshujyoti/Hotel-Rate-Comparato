import type { SearchHotelsResponse, SupplierOutcome } from '@staysmart/shared';
import { calculateNights, formatDisplayDate } from '../utils/date';
import { formatCurrency } from '../utils/pricing';
import { CheckCircleIcon, MapPinIcon } from './Icons';

interface SearchResultProps {
  response: SearchHotelsResponse;
}

function outcomeText(outcome: SupplierOutcome): string {
  switch (outcome.status) {
    case 'ok':
      return `Cheapest: ${formatCurrency(outcome.cheapestPrice ?? 0)} per night`;
    case 'empty':
      return 'No hotels for this city';
    case 'timed_out':
      return 'Took over 5 seconds, so the request was cancelled';
    case 'failed':
      return 'Unavailable after retries';
  }
}

export function SearchResult({ response }: SearchResultProps) {
  const { hotel, suppliers, city, checkIn, checkOut, workflowId } = response;
  const nights = calculateNights(checkIn, checkOut);
  const incomplete = suppliers.some((s) => s.status === 'failed' || s.status === 'timed_out');

  return (
    <section aria-label="Search result" className="animate-fade-up space-y-4">
      {incomplete && (
        <p
          role="status"
          className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-3 text-sm text-amber-900"
        >
          One supplier did not respond, so this result covers only the other one.
        </p>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {hotel ? (
          <article className="overflow-hidden rounded-2xl border border-teal-400 bg-white shadow-md lg:col-span-2">
            <div className="flex flex-wrap items-start justify-between gap-4 bg-gradient-to-br from-navy-900 to-teal-900 p-6 text-white">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-400 px-3 py-1 text-xs font-bold text-navy-950">
                  <CheckCircleIcon className="h-3.5 w-3.5" />
                  Cheapest hotel
                </span>
                <h2 className="mt-3 text-2xl font-extrabold tracking-tight">{hotel.name}</h2>
                <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-200">
                  <MapPinIcon className="h-4 w-4" />
                  {hotel.city}
                </p>
              </div>
              <div className="text-right">
                <p className="text-3xl font-extrabold tabular-nums">
                  {formatCurrency(hotel.price)}
                </p>
                <p className="text-xs text-slate-300">per night</p>
              </div>
            </div>

            <dl className="grid grid-cols-2 gap-x-6 gap-y-4 p-6 text-sm sm:grid-cols-3">
              {[
                ['Hotel ID', hotel.hotelId],
                ['City', hotel.city],
                ['Supplier', hotel.supplier],
                ['Check-in', formatDisplayDate(checkIn)],
                ['Check-out', formatDisplayDate(checkOut)],
                [
                  `Total, ${nights} ${nights === 1 ? 'night' : 'nights'}`,
                  formatCurrency(hotel.price * nights),
                ],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs font-medium text-slate-500">{label}</dt>
                  <dd className="mt-0.5 font-bold text-navy-900 tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>
          </article>
        ) : (
          <div className="rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center shadow-sm lg:col-span-2">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100">
              <MapPinIcon className="h-6 w-6 text-teal-600" />
            </div>
            <h2 className="mt-4 text-lg font-bold text-navy-900">No hotels found</h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
              Nothing is listed in &ldquo;{city}&rdquo; from {formatDisplayDate(checkIn)} to{' '}
              {formatDisplayDate(checkOut)}. Try Delhi, Mumbai or Jaipur.
            </p>
          </div>
        )}

        <aside className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="text-sm font-bold text-navy-900">Supplier responses</h3>
          <ul className="mt-3 space-y-3">
            {suppliers.map((outcome) => (
              <li key={outcome.supplier} className="rounded-xl bg-slate-50 px-4 py-3">
                <p className="text-sm font-bold text-navy-900">{outcome.supplier}</p>
                <p className="mt-0.5 text-xs text-slate-600">{outcomeText(outcome)}</p>
              </li>
            ))}
          </ul>
          <p className="mt-4 break-all text-[11px] text-slate-400">Workflow: {workflowId}</p>
        </aside>
      </div>
    </section>
  );
}
