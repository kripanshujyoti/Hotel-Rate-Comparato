import { useState, type FormEvent } from 'react';
import { CITY_SUGGESTIONS } from '../data/destinations';
import type { SearchQuery, SearchValidationErrors } from '../types/hotel';
import { addDaysToIso, calculateNights, validateSearchQuery } from '../utils/date';
import { CalendarIcon, MapPinIcon, SearchIcon } from './Icons';

interface SearchFormProps {
  query: SearchQuery;
  onChange: (nextQuery: SearchQuery) => void;
  onSubmit: (validQuery: SearchQuery) => void;
  isLoading?: boolean;
}

export function SearchForm({ query, onChange, onSubmit, isLoading = false }: SearchFormProps) {
  const [errors, setErrors] = useState<SearchValidationErrors>({});

  const nights = calculateNights(query.checkIn, query.checkOut);
  const minCheckOut = query.checkIn ? addDaysToIso(query.checkIn, 1) : undefined;

  function handleFieldChange(field: keyof SearchQuery, value: string) {
    const nextQuery: SearchQuery = { ...query, [field]: value };
    onChange(nextQuery);

    if (errors[field] || (field === 'checkIn' && errors.checkOut)) {
      const nextErrors = { ...errors };
      delete nextErrors[field];
      if (field === 'checkIn' && nextQuery.checkOut && nextQuery.checkOut > value) {
        delete nextErrors.checkOut;
      }
      setErrors(nextErrors);
    }
  }

  function handleQuickCity(city: string) {
    const nextQuery: SearchQuery = { ...query, city };
    onChange(nextQuery);
    if (errors.city) {
      const nextErrors = { ...errors };
      delete nextErrors.city;
      setErrors(nextErrors);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validationErrors = validateSearchQuery(query);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setErrors({});
    onSubmit({
      city: query.city.trim(),
      checkIn: query.checkIn,
      checkOut: query.checkOut,
    });
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      aria-label="Hotel rate search"
      className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xl shadow-navy-950/15 sm:p-6"
    >
      <div className="grid grid-cols-1 gap-4 md:grid-cols-12 md:items-start">
        <div className="md:col-span-5">
          <label
            htmlFor="search-city"
            className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-600"
          >
            <MapPinIcon className="h-3.5 w-3.5 text-teal-600" />
            Destination City
          </label>
          <input
            id="search-city"
            name="city"
            type="text"
            list="staysmart-cities"
            value={query.city}
            onChange={(e) => handleFieldChange('city', e.target.value)}
            placeholder="e.g., Delhi, Mumbai, Jaipur"
            aria-invalid={Boolean(errors.city)}
            aria-describedby={errors.city ? 'search-city-error' : undefined}
            className={`w-full rounded-xl border bg-slate-50/70 px-3.5 py-3 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 ${
              errors.city
                ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-200'
                : 'border-slate-200 focus:border-teal-500 focus:ring-teal-500/20'
            }`}
          />
          <datalist id="staysmart-cities">
            {CITY_SUGGESTIONS.map((city) => (
              <option key={city} value={city} />
            ))}
          </datalist>
          {errors.city && (
            <p
              id="search-city-error"
              role="alert"
              className="mt-1.5 text-xs font-medium text-rose-600"
            >
              {errors.city}
            </p>
          )}
        </div>

        <div className="md:col-span-3">
          <label
            htmlFor="search-checkin"
            className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-600"
          >
            <CalendarIcon className="h-3.5 w-3.5 text-teal-600" />
            Check-in
          </label>
          <input
            id="search-checkin"
            name="checkIn"
            type="date"
            value={query.checkIn}
            onChange={(e) => handleFieldChange('checkIn', e.target.value)}
            aria-invalid={Boolean(errors.checkIn)}
            aria-describedby={errors.checkIn ? 'search-checkin-error' : undefined}
            className={`w-full rounded-xl border bg-slate-50/70 px-3.5 py-3 text-sm font-medium text-slate-900 focus:bg-white focus:outline-none focus:ring-2 ${
              errors.checkIn
                ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-200'
                : 'border-slate-200 focus:border-teal-500 focus:ring-teal-500/20'
            }`}
          />
          {errors.checkIn && (
            <p
              id="search-checkin-error"
              role="alert"
              className="mt-1.5 text-xs font-medium text-rose-600"
            >
              {errors.checkIn}
            </p>
          )}
        </div>

        <div className="md:col-span-3">
          <label
            htmlFor="search-checkout"
            className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-600"
          >
            <CalendarIcon className="h-3.5 w-3.5 text-teal-600" />
            Check-out
          </label>
          <input
            id="search-checkout"
            name="checkOut"
            type="date"
            min={minCheckOut}
            value={query.checkOut}
            onChange={(e) => handleFieldChange('checkOut', e.target.value)}
            aria-invalid={Boolean(errors.checkOut)}
            aria-describedby={errors.checkOut ? 'search-checkout-error' : undefined}
            className={`w-full rounded-xl border bg-slate-50/70 px-3.5 py-3 text-sm font-medium text-slate-900 focus:bg-white focus:outline-none focus:ring-2 ${
              errors.checkOut
                ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-200'
                : 'border-slate-200 focus:border-teal-500 focus:ring-teal-500/20'
            }`}
          />
          {errors.checkOut && (
            <p
              id="search-checkout-error"
              role="alert"
              className="mt-1.5 text-xs font-medium text-rose-600"
            >
              {errors.checkOut}
            </p>
          )}
        </div>

        <div className="md:col-span-1 md:pt-6">
          <button
            type="submit"
            disabled={isLoading}
            aria-label="Search hotel rates"
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition-all hover:bg-teal-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-70 md:px-3"
          >
            {isLoading ? (
              <span
                className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"
                aria-hidden="true"
              />
            ) : (
              <SearchIcon className="h-4 w-4 shrink-0" />
            )}
            <span className="md:sr-only">{isLoading ? 'Searching...' : 'Compare Rates'}</span>
          </button>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-500">Popular cities:</span>
          {CITY_SUGGESTIONS.map((city) => {
            const isSelected = query.city.trim().toLowerCase() === city.toLowerCase();
            return (
              <button
                key={city}
                type="button"
                onClick={() => handleQuickCity(city)}
                className={`rounded-full px-2.5 py-1 text-xs font-medium transition-colors ${
                  isSelected
                    ? 'bg-navy-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-teal-50 hover:text-teal-800'
                }`}
              >
                {city}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-3">
          {nights > 0 && (
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-navy-900 tabular-nums">
              {nights} {nights === 1 ? 'night' : 'nights'}
            </span>
          )}
          <button
            type="submit"
            disabled={isLoading}
            className="hidden items-center gap-2 rounded-xl bg-navy-900 px-5 py-2 text-xs font-semibold text-white transition-all hover:bg-navy-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 disabled:opacity-70 md:inline-flex"
          >
            {isLoading ? 'Searching...' : 'Compare Rates'}
          </button>
        </div>
      </div>
    </form>
  );
}
