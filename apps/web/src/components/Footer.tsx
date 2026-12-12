import { StaySmartLogo } from './Icons';

export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-navy-950 text-slate-300">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
          <div className="md:col-span-5">
            <div className="flex items-center gap-2.5">
              <StaySmartLogo className="h-8 w-8" />
              <span className="text-lg font-bold tracking-tight text-white">
                Stay<span className="text-teal-400">Smart</span>
              </span>
            </div>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-slate-400">
              Compares hotel rates from two suppliers. Built with React, TypeScript, Express and
              Temporal workflows.
            </p>
          </div>

          <div className="md:col-span-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white">Explore</h3>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <a href="#search-section" className="transition hover:text-teal-400">
                  Compare Rates
                </a>
              </li>
              <li>
                <a href="#destinations-section" className="transition hover:text-teal-400">
                  Featured Destinations
                </a>
              </li>
              <li>
                <a href="#how-it-works-section" className="transition hover:text-teal-400">
                  How StaySmart Works
                </a>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white">
              About the data
            </h3>
            <p className="mt-3 text-xs leading-relaxed text-slate-400">
              Supplier A and Supplier B are mock APIs with sample prices in INR. No real bookings
              are made.
            </p>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-slate-800/80 pt-6 text-xs text-slate-500 sm:flex-row">
          <p>&copy; {new Date().getFullYear()} StaySmart. Intelligent Hotel Rate Comparator.</p>
          <p>Temporal workflow demo</p>
        </div>
      </div>
    </footer>
  );
}
