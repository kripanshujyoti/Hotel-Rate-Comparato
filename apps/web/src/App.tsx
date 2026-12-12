import { useMemo, useRef, useState } from 'react';
import { ErrorState, Footer, LoadingState, Navbar, SearchForm, SearchResult } from './components';
import { ArrowRightIcon, SparklesIcon } from './components/Icons';
import { DESTINATIONS } from './data/destinations';
import { useHotelSearch } from './hooks/useHotelSearch';
import type { SearchQuery } from './types/hotel';
import { getDefaultStayDates } from './utils/date';

const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    title: 'Enter city and dates',
    description: 'The form and the API both check that check-out is after check-in.',
  },
  {
    step: '02',
    title: 'Ask both suppliers at once',
    description:
      'A Temporal workflow calls Supplier A and Supplier B in parallel, retrying temporary failures and cancelling a supplier after five seconds.',
  },
  {
    step: '03',
    title: 'Get the cheapest hotel',
    description: 'The lowest nightly price wins. If both are equal, Supplier A is selected.',
  },
];

const ERROR_TITLES: Record<string, string> = {
  ALL_SUPPLIERS_FAILED: 'Both suppliers are unavailable',
  BACKEND_UNAVAILABLE: 'Cannot reach the server',
  TEMPORAL_UNAVAILABLE: 'Search service unavailable',
  SEARCH_TIMEOUT: 'The search took too long',
  VALIDATION_ERROR: 'Check your search details',
};

export function App() {
  const defaultDates = useMemo(() => getDefaultStayDates(), []);
  const [query, setQuery] = useState<SearchQuery>({ city: 'Delhi', ...defaultDates });
  const { state, search, cancel, reset } = useHotelSearch();
  const resultsRef = useRef<HTMLDivElement>(null);

  const isBusy = state.status === 'loading' || state.status === 'cancelling';

  function runSearch(nextQuery: SearchQuery) {
    setQuery(nextQuery);
    void search(nextQuery);
    resultsRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  }

  function handleDestination(city: string) {
    const checkIn = query.checkIn || defaultDates.checkIn;
    const checkOut =
      query.checkOut && query.checkOut > checkIn ? query.checkOut : defaultDates.checkOut;
    runSearch({ city, checkIn, checkOut });
  }

  return (
    <div id="top" className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <Navbar onNavigateHome={reset} />

      <main className="flex-1">
        {/* Hero & Search Section */}
        <section
          id="search-section"
          className="relative overflow-hidden bg-gradient-to-br from-navy-950 via-navy-900 to-navy-800 pb-20 pt-14 text-white sm:pb-24 sm:pt-20"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-teal-500/15 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 left-10 h-72 w-72 rounded-full bg-sky-400/10 blur-3xl"
          />

          <div className="relative mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-teal-400/30 bg-teal-500/10 px-3.5 py-1 text-xs font-semibold text-teal-300">
                <SparklesIcon className="h-3.5 w-3.5" />
                <span>Multi-Supplier Rate Comparison</span>
              </div>

              <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-white sm:text-5xl sm:leading-[1.12]">
                Find the cheapest hotel across two suppliers.
              </h1>

              <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
                Enter a city and your dates. StaySmart asks both suppliers at once and returns the
                lowest nightly price.
              </p>
            </div>
          </div>
        </section>

        {/* Overlapping Search Card */}
        <div className="relative z-10 mx-auto -mt-12 max-w-6xl px-4 sm:px-6 lg:px-8">
          <SearchForm query={query} onChange={setQuery} onSubmit={runSearch} isLoading={isBusy} />
        </div>

        <div ref={resultsRef} className="mx-auto max-w-6xl scroll-mt-20 px-4 pt-10 sm:px-6 lg:px-8">
          {(state.status === 'loading' || state.status === 'cancelling') && (
            <LoadingState
              city={state.query.city}
              isCancelling={state.status === 'cancelling'}
              onCancel={() => void cancel()}
            />
          )}

          {state.status === 'cancelled' && (
            <p
              role="status"
              className="animate-fade-up rounded-2xl border border-slate-200 bg-white px-5 py-4 text-sm font-medium text-navy-900 shadow-sm"
            >
              Search cancelled. Change your details or search again.
            </p>
          )}

          {state.status === 'error' && (
            <ErrorState
              title={ERROR_TITLES[state.code]}
              message={state.message}
              onRetry={() => runSearch(state.query)}
              onReset={reset}
            />
          )}

          {state.status === 'success' && <SearchResult response={state.response} />}
        </div>

        <section id="destinations-section" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
          <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
            Sample Destinations
          </p>
          <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-navy-900 sm:text-3xl">
            Try a search in one click
          </h2>

          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {DESTINATIONS.map((destination) => (
              <button
                key={destination.city}
                type="button"
                disabled={isBusy}
                onClick={() => handleDestination(destination.city)}
                className={`flex h-32 flex-col justify-between rounded-2xl bg-gradient-to-br ${destination.gradient} p-5 text-left text-white shadow-sm transition-all hover:-translate-y-1 hover:shadow-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 disabled:cursor-not-allowed disabled:opacity-60`}
              >
                <span className="flex items-center justify-between text-xl font-bold">
                  {destination.city}
                  <ArrowRightIcon className="h-4 w-4" />
                </span>
                <span className="text-xs text-slate-200">{destination.note}</span>
              </button>
            ))}
          </div>
        </section>

        {/* How StaySmart Works */}
        <section id="how-it-works-section" className="border-t border-slate-200/80 bg-white py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
                How It Works
              </p>
              <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-navy-900 sm:text-3xl">
                One search, two suppliers, one workflow
              </h2>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
              {HOW_IT_WORKS_STEPS.map((item) => (
                <div
                  key={item.step}
                  className="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-6"
                >
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-navy-900 text-xs font-bold text-teal-400 tabular-nums">
                    {item.step}
                  </span>
                  <h3 className="mt-4 text-base font-bold text-navy-900">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}

export default App;
