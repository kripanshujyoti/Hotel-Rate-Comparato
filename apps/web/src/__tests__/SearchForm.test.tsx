import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SearchForm } from '../components/SearchForm';
import type { SearchQuery } from '../types/hotel';

function SearchFormHarness({
  initialQuery,
  onSubmit,
}: {
  initialQuery: SearchQuery;
  onSubmit: (q: SearchQuery) => void;
}) {
  const [query, setQuery] = useState<SearchQuery>(initialQuery);
  return <SearchForm query={query} onChange={setQuery} onSubmit={onSubmit} />;
}

describe('SearchForm', () => {
  it('validates required city and dates before submitting', async () => {
    const user = userEvent.setup();
    const handleSubmit = vi.fn();

    render(
      <SearchFormHarness
        initialQuery={{ city: '', checkIn: '', checkOut: '' }}
        onSubmit={handleSubmit}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Search hotel rates' }));

    expect(screen.getByText('Please enter a destination city.')).toBeInTheDocument();
    expect(screen.getByText('Please select a check-in date.')).toBeInTheDocument();
    expect(screen.getByText('Please select a check-out date.')).toBeInTheDocument();
    expect(handleSubmit).not.toHaveBeenCalled();
  });

  it('prevents check-out dates earlier than or equal to check-in date', async () => {
    const user = userEvent.setup();
    const handleSubmit = vi.fn();

    render(
      <SearchFormHarness
        initialQuery={{ city: 'London', checkIn: '2026-06-15', checkOut: '2026-06-12' }}
        onSubmit={handleSubmit}
      />,
    );

    const checkOutInput = screen.getByLabelText(/check-out/i);
    expect(checkOutInput).toHaveAttribute('min', '2026-06-16');

    await user.click(screen.getByRole('button', { name: 'Search hotel rates' }));

    expect(screen.getByText('Check-out date must be after check-in date.')).toBeInTheDocument();
    expect(handleSubmit).not.toHaveBeenCalled();
  });

  it('submits trimmed query when all fields are valid', async () => {
    const user = userEvent.setup();
    const handleSubmit = vi.fn();

    render(
      <SearchFormHarness
        initialQuery={{ city: '  Tokyo  ', checkIn: '2026-07-01', checkOut: '2026-07-04' }}
        onSubmit={handleSubmit}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Search hotel rates' }));

    expect(handleSubmit).toHaveBeenCalledWith({
      city: 'Tokyo',
      checkIn: '2026-07-01',
      checkOut: '2026-07-04',
    });
  });
});
