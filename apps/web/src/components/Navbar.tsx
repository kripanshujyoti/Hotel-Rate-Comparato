import { useState } from 'react';
import { CloseIcon, MenuIcon, StaySmartLogo } from './Icons';

interface NavbarProps {
  onNavigateHome?: () => void;
}

const NAV_LINKS = [
  { label: 'Search Rates', href: '#search-section' },
  { label: 'Destinations', href: '#destinations-section' },
  { label: 'How It Works', href: '#how-it-works-section' },
];

export function Navbar({ onNavigateHome }: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
      <nav
        aria-label="Primary navigation"
        className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8"
      >
        <a
          href="#top"
          onClick={() => {
            onNavigateHome?.();
            setMobileMenuOpen(false);
          }}
          className="flex items-center gap-2.5 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
        >
          <StaySmartLogo className="h-9 w-9 shrink-0" />
          <div className="flex flex-col">
            <span className="text-lg font-bold tracking-tight text-navy-900">
              Stay<span className="text-teal-600">Smart</span>
            </span>
            <span className="text-[11px] font-medium tracking-wide text-slate-500">
              Hotel Rate Intelligence
            </span>
          </div>
        </a>

        <div className="hidden items-center gap-7 md:flex">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-sm font-medium text-slate-600 transition-colors hover:text-navy-900 focus:outline-none focus-visible:text-teal-700"
            >
              {link.label}
            </a>
          ))}
        </div>

        <div className="hidden items-center gap-3 md:flex">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800">
            <span className="h-1.5 w-1.5 rounded-full bg-teal-500" aria-hidden="true" />
            Mock Suppliers
          </span>
          <a
            href="#search-section"
            className="rounded-xl bg-navy-900 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-all hover:bg-navy-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
          >
            Compare Rates
          </a>
        </div>

        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          aria-expanded={mobileMenuOpen}
          aria-controls="mobile-navigation"
          aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          className="inline-flex items-center justify-center rounded-lg border border-slate-200 p-2 text-slate-700 transition hover:bg-slate-100 md:hidden"
        >
          {mobileMenuOpen ? <CloseIcon /> : <MenuIcon />}
        </button>
      </nav>

      {mobileMenuOpen && (
        <div
          id="mobile-navigation"
          className="border-t border-slate-200 bg-white px-4 py-4 md:hidden"
        >
          <div className="flex flex-col gap-3">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-navy-900"
              >
                {link.label}
              </a>
            ))}
            <div className="mt-1 flex items-center justify-between border-t border-slate-100 pt-3">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800">
                <span className="h-1.5 w-1.5 rounded-full bg-teal-500" aria-hidden="true" />
                Mock Suppliers
              </span>
              <a
                href="#search-section"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-xl bg-navy-900 px-4 py-2 text-sm font-semibold text-white"
              >
                Compare Rates
              </a>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
