import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SearchHotelsResponse } from '@staysmart/shared';
import App from '../App';

const RESPONSE: SearchHotelsResponse = {
  workflowId: 'hotel-search-test',
  city: 'Delhi',
  checkIn: '2026-12-20',
  checkOut: '2026-12-25',
  status: 'FOUND',
  message: 'Cheapest hotel found',
  hotel: {
    hotelId: 'H101',
    name: 'Grand Palace Hotel',
    city: 'Delhi',
    price: 4500,
    supplier: 'Supplier A',
  },
  suppliers: [
    { supplier: 'Supplier A', status: 'ok', cheapestPrice: 4500 },
    { supplier: 'Supplier B', status: 'timed_out' },
  ],
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

const fetchMock = vi.fn<typeof fetch>();
const searchButton = () => screen.getByRole('button', { name: 'Search hotel rates' });

describe('StaySmart App', () => {
  beforeEach(() => vi.stubGlobal('fetch', fetchMock));
  afterEach(() => {
    vi.unstubAllGlobals();
    fetchMock.mockReset();
  });

  it('posts the search and shows every required result field', async () => {
    fetchMock.mockResolvedValue(json(RESPONSE));
    const user = userEvent.setup();
    render(<App />);

    await user.click(searchButton());

    expect(await screen.findByRole('heading', { name: 'Grand Palace Hotel' })).toBeInTheDocument();
    for (const text of ['H101', 'Supplier A', 'Dec 20, 2026', 'Dec 25, 2026', '₹4,500']) {
      expect(screen.getAllByText(text).length).toBeGreaterThan(0);
    }
    expect(screen.getByText(/took over 5 seconds/i)).toBeInTheDocument();

    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('/api/search-hotels');
    expect(JSON.parse(init!.body as string)).toMatchObject({
      city: 'Delhi',
      workflowId: expect.stringMatching(/^hotel-search-/),
    });
  });

  it('shows a loading state and blocks duplicate submissions', async () => {
    fetchMock.mockReturnValue(new Promise(() => {}));
    const user = userEvent.setup();
    render(<App />);

    await user.click(searchButton());

    expect(screen.getByRole('status', { name: /loading hotel rates/i })).toBeInTheDocument();
    expect(searchButton()).toBeDisabled();
    await user.type(screen.getByLabelText(/destination city/i), '{Enter}');
    expect(screen.getByRole('button', { name: /Supplier B is cheaper/ })).toBeDisabled();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('cancels the running workflow and ignores a late result', async () => {
    let answer: (response: Response) => void = () => {};
    fetchMock.mockImplementation((url) =>
      String(url).endsWith('/cancel')
        ? Promise.resolve(json({ status: 'CANCELLATION_REQUESTED' }, 202))
        : new Promise((resolve) => (answer = resolve)),
    );
    const user = userEvent.setup();
    render(<App />);

    await user.click(searchButton());
    await user.click(screen.getByRole('button', { name: 'Cancel search' }));

    expect(await screen.findByText(/search cancelled/i)).toBeInTheDocument();
    const { workflowId } = JSON.parse(fetchMock.mock.calls[0]![1]!.body as string);
    expect(fetchMock.mock.calls[1]![0]).toBe(`/api/search-hotels/${workflowId}/cancel`);
    expect(fetchMock.mock.calls[0]![1]!.signal!.aborted).toBe(true);

    answer(json(RESPONSE));
    await Promise.resolve();
    expect(screen.queryByRole('heading', { name: 'Grand Palace Hotel' })).not.toBeInTheDocument();
    expect(searchButton()).toBeEnabled();
  });

  it('shows "No hotels found"', async () => {
    fetchMock.mockResolvedValue(
      json({ ...RESPONSE, status: 'NO_HOTELS', hotel: null, suppliers: [] }),
    );
    const user = userEvent.setup();
    render(<App />);

    await user.click(searchButton());

    expect(await screen.findByRole('heading', { name: 'No hotels found' })).toBeInTheDocument();
  });

  it('explains that both suppliers failed, then retries', async () => {
    fetchMock
      .mockResolvedValueOnce(
        json({ error: { code: 'ALL_SUPPLIERS_FAILED', message: 'Both are down.' } }, 502),
      )
      .mockResolvedValueOnce(json(RESPONSE));
    const user = userEvent.setup();
    render(<App />);

    await user.click(searchButton());
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Both suppliers are unavailable');
    expect(alert).toHaveTextContent('Both are down.');

    await user.click(screen.getByRole('button', { name: /try again/i }));
    expect(await screen.findByRole('heading', { name: 'Grand Palace Hotel' })).toBeInTheDocument();
  });

  it.each([
    ['the network request fails', () => Promise.reject(new TypeError('Failed to fetch'))],
    [
      'the dev proxy has no API behind it',
      () => Promise.resolve(new Response('', { status: 500 })),
    ],
  ])('reports the backend as unavailable when %s', async (_name, respond) => {
    fetchMock.mockImplementation(respond);
    const user = userEvent.setup();
    render(<App />);

    await user.click(searchButton());

    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the server');
  });

  it('does not call the API when the form is invalid', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.clear(screen.getByLabelText(/destination city/i));
    await user.click(searchButton());

    expect(screen.getByText('Please enter a destination city.')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
