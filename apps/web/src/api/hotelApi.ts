import type {
  ApiErrorResponse,
  CancelSearchResponse,
  SearchHotelsRequest,
  SearchHotelsResponse,
} from '@staysmart/shared';

// Empty by default: requests go to the same origin and Vite proxies them to the API.
const API_BASE_URL: string = import.meta.env.VITE_API_BASE_URL ?? '';

export class SearchApiError extends Error {
  constructor(
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'SearchApiError';
  }
}

const backendUnavailable = () =>
  new SearchApiError(
    'BACKEND_UNAVAILABLE',
    'The server could not be reached. Check that the API is running, then try again.',
  );

async function post<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, { method: 'POST', ...init });
  } catch (err) {
    if (init.signal?.aborted) {
      throw err;
    }
    throw backendUnavailable();
  }

  const body: unknown = await response.json().catch(() => null);
  if (response.ok && body) {
    return body as T;
  }
  const error = (body as ApiErrorResponse | null)?.error;
  if (error) {
    throw new SearchApiError(error.code, error.message);
  }
  // A dev proxy with no API behind it answers with an empty or HTML error page.
  throw backendUnavailable();
}

export function searchHotels(
  request: SearchHotelsRequest,
  signal?: AbortSignal,
): Promise<SearchHotelsResponse> {
  return post<SearchHotelsResponse>('/api/search-hotels', {
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
    signal,
  });
}

export function cancelSearch(workflowId: string): Promise<CancelSearchResponse> {
  return post<CancelSearchResponse>(`/api/search-hotels/${encodeURIComponent(workflowId)}/cancel`);
}
