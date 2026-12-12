# Project Audit: StaySmart Hotel Rate Comparator

Audit of the uploaded project **before any code was changed**.

> **Source of requirements:** the original assessment PDF was not part of the upload, so this audit
> uses the requirements written in the project brief. Cross-check it against the PDF before
> submitting.

## Baseline (the uploaded code, run as-is)

| Check                                                       | Result                                 |
| ----------------------------------------------------------- | -------------------------------------- |
| `npm ci`, `npm run build`                                   | Pass                                   |
| `npm run typecheck`, `npm run lint`, `npm run format:check` | Pass                                   |
| API tests (Jest)                                            | 24 / 24 pass                           |
| Web tests (Vitest)                                          | 8 / 8 pass                             |
| Git history                                                 | Repository initialised, no commits yet |

The foundation is clean. The gap is that the core of the assessment (Temporal) had not been started.

## Requirement audit

| Requirement                                     | Current Implementation                                        | Status              | Problem                                                                                                                            | Required Action                                                  |
| ----------------------------------------------- | ------------------------------------------------------------- | ------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| React + TypeScript frontend                     | Vite, React 19, Tailwind 4                                    | Completed           | None                                                                                                                               | Keep                                                             |
| Search form (city, dates, button)               | `SearchForm.tsx` with labels and ARIA errors                  | Completed           | None                                                                                                                               | Keep                                                             |
| Form validation                                 | `validateSearchQuery`                                         | Completed           | Past check-in dates are accepted (not listed as a requirement)                                                                     | Keep; record as a limitation                                     |
| Loading state, no duplicate submit              | `LoadingState`, disabled submit button                        | Partially Completed | Destination-card and quick-city searches can start a second search while one runs; a slow older response can overwrite a newer one | Guard in a search hook; disable while loading                    |
| Result display                                  | Multi-hotel cards from `mockHotels.ts`                        | Incorrect           | Data is hardcoded in the browser; no hotel ID, no supplier result from a backend                                                   | Show the workflow result: name, ID, city, price, supplier, dates |
| Frontend error handling                         | `ErrorState`, "Simulate Error" button                         | Partially Completed | No handling for backend down, both suppliers failing, workflow errors                                                              | Typed API client and error mapping                               |
| Search cancellation (UI)                        | None                                                          | Missing             |                                                                                                                                    | Cancel button calling the cancel endpoint                        |
| `POST /api/search-hotels`                       | None                                                          | Missing             |                                                                                                                                    | Add route, validation, Temporal client                           |
| `POST /api/search-hotels/:workflowId/cancel`    | None                                                          | Missing             |                                                                                                                                    | Add route                                                        |
| `GET /health`                                   | `GET /api/health` only                                        | Partially Completed | Required path returns 404                                                                                                          | Serve both paths                                                 |
| Input validation (backend)                      | `validateSupplierQuery`                                       | Completed           | Tied to supplier-only parameters                                                                                                   | Extract the city/date part and reuse                             |
| Centralized error handling                      | Error middleware in `app.ts`                                  | Partially Completed | A malformed JSON body would return 500 instead of 400                                                                              | Handle body-parser errors; rename error base class               |
| `GET /supplierA/hotels`, `/supplierB/hotels`    | Working mock routers                                          | Completed           |                                                                                                                                    | Keep structure                                                   |
| Supplier response format                        | Envelope with `hotelName`, `pricePerNight`, `HorizonStay`     | Incorrect           | Differs from the required example (`name`, `price`, `"Supplier A"`, plain array)                                                   | Match the required shape                                         |
| Example request (`Delhi`)                       | Catalogs have no Delhi                                        | Incorrect           | The example request returns nothing                                                                                                | Add Indian cities; prices in INR                                 |
| Delay, empty, HTTP 500                          | Supported                                                     | Completed           |                                                                                                                                    | Keep                                                             |
| Delay over five seconds, timeouts               | `delayMs` up to 30 s; `timeout` mode answers 504 after 150 ms | Needs Improvement   | The default "timeout" never exceeds five seconds                                                                                   | Default the timeout mode to 8 s                                  |
| Temporary failure then recovery                 | None                                                          | Missing             | Cannot demonstrate retries                                                                                                         | Add `flaky` mode                                                 |
| `hotelComparisonWorkflow`                       | Folder holds only `.gitkeep`                                  | Missing             |                                                                                                                                    | Implement                                                        |
| Supplier activities                             | `.gitkeep`                                                    | Missing             |                                                                                                                                    | Two activities, HTTP only inside them                            |
| Worker                                          | `.gitkeep`                                                    | Missing             |                                                                                                                                    | Implement                                                        |
| Temporal client                                 | `.gitkeep`                                                    | Missing             |                                                                                                                                    | Implement                                                        |
| Parallel calls, retries, timeouts, cancellation | None                                                          | Missing             |                                                                                                                                    | Implement in workflow                                            |
| Cheapest-price rules, tie goes to A             | Browser-side sort over mock data                              | Missing             | Not the required logic, not on the backend                                                                                         | Pure comparison module used by the workflow                      |
| Tests                                           | 32 tests for UI, supplier mocks, health                       | Partially Completed | None of the 13 required scenarios is tested end to end                                                                             | Add comparison, activity, API and workflow tests                 |
| README                                          | Setup for UI and API                                          | Partially Completed | No Temporal, worker, API, architecture, limitations                                                                                | Rewrite around the finished system                               |

## Preserve / refactor

**Preserve:** monorepo layout, shared types package, strict TypeScript config, ESLint/Prettier setup,
supplier engine with abort support, supplier routers, date validation, `SearchForm`, `Navbar`,
`Footer`, `ErrorState`, `LoadingState`, icons and visual design, existing test style.

**Refactor:** error class names (one base class for the whole API), validation (shared date/city
parsing), shared types (spec response shape).

**Remove:** `apps/web/src/data/mockHotels.ts`, `HotelCard.tsx`, `ResultsList.tsx` and the savings
calculations in `utils/pricing.ts`. They exist only to display invented data, which the real
workflow result replaces.

## Architecture review (Phase 2)

```text
React ──POST /api/search-hotels──▶ Express ──start/await──▶ Temporal server
                                                               │ task queue
                                                               ▼
                                                             Worker
                                              hotelComparisonWorkflow
                                              ├─ fetchSupplierAHotels ──HTTP──▶ /supplierA/hotels
                                              └─ fetchSupplierBHotels ──HTTP──▶ /supplierB/hotels
```

Decisions taken before implementation:

1. **Five-second rule:** a `CancellationScope.withTimeout('5s')` around each supplier. It covers all
   retry attempts and really cancels the activity, which aborts its HTTP request.
2. **Cancellation from the UI:** the search request is synchronous, so the browser chooses the
   workflow ID up front and can cancel while the request is still pending.
3. **Testability:** the Express app receives its search service as a parameter, so API status codes
   are testable without a Temporal server.
