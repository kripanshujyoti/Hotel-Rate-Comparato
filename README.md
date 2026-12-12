# StaySmart: Hotel Rate Comparator

A full-stack TypeScript hotel search. Enter a city and dates; a Temporal workflow asks two
independent supplier APIs in parallel and returns the cheapest hotel.

## Features

- Parallel calls to Supplier A and Supplier B
- Automatic retries for temporary failures
- A five-second limit per supplier, with real cancellation of the slow call
- One supplier failing or returning nothing does not lose the other's result
- User cancellation from the UI, which cancels the workflow and its activities
- Cheapest hotel wins; Supplier A wins a tie
- Mock suppliers with configurable delay, timeout, empty, error and flaky behaviour

## Technology stack

| Layer         | Technology                                                      |
| ------------- | --------------------------------------------------------------- |
| Frontend      | React 19, TypeScript, Vite, Tailwind CSS 4                      |
| Backend       | Node.js, Express 4, TypeScript                                  |
| Orchestration | Temporal TypeScript SDK                                         |
| Testing       | Jest, Supertest, `@temporalio/testing`, Vitest, Testing Library |

## Architecture

```mermaid
flowchart LR
  UI[React app] -->|POST /api/search-hotels| API[Express API]
  UI -.->|POST .../cancel| API
  API -->|start, cancel, await result| T[(Temporal server)]
  T <-->|task queue| W[Worker]
  subgraph W_[inside the worker]
    WF[hotelComparisonWorkflow] --> A1[fetchSupplierAHotels]
    WF --> A2[fetchSupplierBHotels]
  end
  W --- WF
  A1 -->|HTTP GET| SA[/supplierA/hotels/]
  A2 -->|HTTP GET| SB[/supplierB/hotels/]
```

The two mock supplier endpoints are served by the same Express process as the API, but the worker
reaches them only over HTTP, so they can be replaced with real URLs.

## Folder structure

```text
apps/
  api/src/
    activities/     Supplier HTTP calls (the only network I/O in a search)
    workflows/      hotelComparisonWorkflow and the pure comparison rules
    workers/        Temporal worker entry point
    temporal/       Temporal client, error mapping, end-to-end tests
    routes/         health, search, cancel, mock supplier routers
    suppliers/      Mock supplier catalogs and behaviour simulation
    validation/     City and date validation
    config/         Environment configuration
    test/           Test helper that runs the mock suppliers on a random port
  web/src/
    api/            Typed API client
    hooks/          useHotelSearch: loading, cancel and stale-response handling
    components/     Form, result, loading and error states
    data/ utils/ types/
packages/shared/    Types shared by the API and the web app
docs/               Interview preparation
```

## Prerequisites

- Node.js 20 or newer and npm 10 or newer
- [Temporal CLI](https://docs.temporal.io/cli) (macOS: `brew install temporal`)

## Installation

```bash
npm install
cp .env.example .env
npm run build
```

## Running the project

Four terminals, all from the repository root:

| #   | Command                     | What it runs                                                    |
| --- | --------------------------- | --------------------------------------------------------------- |
| 1   | `temporal server start-dev` | Temporal on `localhost:7233`, Web UI on `http://localhost:8233` |
| 2   | `npm run dev:api`           | API and mock suppliers on `http://localhost:4000`               |
| 3   | `npm run dev:worker`        | Temporal worker                                                 |
| 4   | `npm run dev:web`           | Frontend on `http://localhost:5173`                             |

The worker calls the mock suppliers on the API, so terminals 2 and 3 are both needed.

## Environment variables

Read from `.env` in the repository root. See `.env.example`.

| Variable                                         | Default                 | Meaning                                        |
| ------------------------------------------------ | ----------------------- | ---------------------------------------------- |
| `PORT`                                           | `4000`                  | API port (the Vite dev proxy expects 4000)     |
| `CORS_ORIGIN`                                    | `http://localhost:5173` | Allowed browser origin                         |
| `TEMPORAL_ADDRESS`                               | `localhost:7233`        | Temporal server                                |
| `TEMPORAL_NAMESPACE`                             | `default`               | Temporal namespace                             |
| `TEMPORAL_TASK_QUEUE`                            | `staysmart-hotel-rates` | Queue shared by API and worker                 |
| `SUPPLIER_A_MODE`, `SUPPLIER_B_MODE`             | `normal`                | `normal`, `empty`, `error`, `timeout`, `flaky` |
| `SUPPLIER_A_DELAY_MS`, `SUPPLIER_B_DELAY_MS`     | `0`                     | Wait before answering                          |
| `SUPPLIER_A_TIMEOUT_MS`, `SUPPLIER_B_TIMEOUT_MS` | `8000`                  | How long `timeout` mode hangs before a 504     |
| `SUPPLIER_A_FAIL_COUNT`, `SUPPLIER_B_FAIL_COUNT` | `2`                     | Failures per search in `flaky` mode            |
| `SUPPLIER_A_URL`, `SUPPLIER_B_URL`               | local mocks             | Where the worker calls                         |

The web app calls `/api` on its own origin. To point it elsewhere, set `VITE_API_BASE_URL` in
`apps/web/.env`.

## Demonstrating each behaviour

Sample cities: **Delhi** (A cheaper), **Mumbai** (B cheaper), **Jaipur** (tie), **Goa** (only B),
**Shimla** (only A), any other name (no hotels).

For failure cases, restart terminal 2 with one of these (macOS/Linux syntax):

```bash
SUPPLIER_A_MODE=flaky npm run dev:api        # fails twice, succeeds on the third attempt
SUPPLIER_A_MODE=error npm run dev:api        # B's result is used
SUPPLIER_A_DELAY_MS=9000 npm run dev:api     # A is cancelled after 5 s
SUPPLIER_A_MODE=error SUPPLIER_B_MODE=error npm run dev:api   # both fail
SUPPLIER_A_DELAY_MS=4000 SUPPLIER_B_DELAY_MS=4000 npm run dev:api   # time to press Cancel
```

Open the workflow in the Temporal Web UI to see the attempts, timers and cancellations.

## API

Errors always have the shape `{ "error": { "code", "message", "details?" } }`.

### `POST /api/search-hotels`

```json
{ "city": "Delhi", "checkIn": "2026-12-20", "checkOut": "2026-12-25" }
```

An optional `workflowId` (`hotel-search-<8 to 64 letters, digits or dashes>`) lets the caller cancel
while the request is still pending. The server generates one if it is omitted.

`200`:

```json
{
  "workflowId": "hotel-search-…",
  "city": "Delhi",
  "checkIn": "2026-12-20",
  "checkOut": "2026-12-25",
  "status": "FOUND",
  "message": "Cheapest hotel found",
  "hotel": {
    "hotelId": "H101",
    "name": "Grand Palace Hotel",
    "city": "Delhi",
    "price": 4500,
    "supplier": "Supplier A"
  },
  "suppliers": [
    { "supplier": "Supplier A", "status": "ok", "cheapestPrice": 4500 },
    { "supplier": "Supplier B", "status": "ok", "cheapestPrice": 4800 }
  ]
}
```

With no hotels, `status` is `NO_HOTELS`, `message` is `No hotels found` and `hotel` is `null`.

| Status | Code                                       | When                                                   |
| ------ | ------------------------------------------ | ------------------------------------------------------ |
| 400    | `VALIDATION_ERROR`, `INVALID_REQUEST_BODY` | Bad input                                              |
| 409    | `SEARCH_CANCELLED`, `DUPLICATE_SEARCH`     | Cancelled, or ID already used                          |
| 502    | `ALL_SUPPLIERS_FAILED`                     | Both suppliers failed or timed out                     |
| 503    | `TEMPORAL_UNAVAILABLE`                     | Temporal server unreachable                            |
| 504    | `SEARCH_TIMEOUT`                           | No result within 30 s (for example, no worker running) |
| 500    | `WORKFLOW_FAILED`                          | Unexpected workflow error                              |

### `POST /api/search-hotels/:workflowId/cancel`

`202 { "workflowId": "…", "status": "CANCELLATION_REQUESTED" }`, `404 SEARCH_NOT_FOUND`, or
`409 SEARCH_ALREADY_FINISHED`.

### `GET /health` (also `/api/health`)

Reports that the API process is up. It does not check Temporal.

### `GET /supplierA/hotels`, `GET /supplierB/hotels`

Query: `city`, `checkIn`, `checkOut`. Returns an array of
`{ hotelId, name, city, price, supplier }`. For testing, `mode`, `delayMs`, `timeoutMs`,
`failCount` and `requestId` override the environment settings.

## Workflow

1. Both supplier activities are scheduled before either is awaited, so they run concurrently.
2. Each supplier gets at most **five seconds in total**.
3. Each outcome is recorded as `ok`, `empty`, `failed` or `timed_out`.
4. If both are `failed` or `timed_out`, the workflow fails with `AllSuppliersFailed`.
5. Otherwise the cheapest hotel of each supplier is compared; B wins only if strictly cheaper.

### Retry policy

| Setting             | Value  |
| ------------------- | ------ |
| Initial interval    | 500 ms |
| Backoff coefficient | 2      |
| Maximum interval    | 2 s    |
| Maximum attempts    | 3      |

HTTP 500, 429 and network errors are retried. Other 4xx and malformed responses are not. An empty
list is a success, not an error.

### Timeouts

| Setting                         | Value | Purpose                                              |
| ------------------------------- | ----- | ---------------------------------------------------- |
| `CancellationScope.withTimeout` | 5 s   | The assessment's limit, across all attempts          |
| `startToCloseTimeout`           | 6 s   | Safety net for one attempt                           |
| `scheduleToCloseTimeout`        | 10 s  | Safety net for all attempts                          |
| `heartbeatTimeout`              | 2 s   | Detects a dead worker; heartbeats carry cancellation |
| Workflow execution timeout      | 30 s  | The API request never hangs forever                  |

### Cancellation

The Cancel button calls the cancel endpoint, which calls `handle.cancel()`. Temporal cancels the
workflow's root scope, which requests cancellation of both activities. Each activity learns of it on
its next heartbeat, and its `AbortSignal` aborts the HTTP request. The workflow waits for both to
acknowledge, then closes as `Cancelled`. If the browser simply disconnects, the API cancels too.

## Testing

```bash
npm run test:unit       # everything below except the end-to-end suite. No Temporal server needed
npm run test:temporal   # the 13 assessment scenarios end to end
npm test                # everything
npm run typecheck && npm run lint && npm run format:check
```

| Suite                                     | What it proves                                                                                                                                  |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `workflows/__tests__/comparePrices`       | Price, tie and empty-result rules                                                                                                               |
| `workflows/__tests__/workflow.replay`     | The real workflow in Temporal's sandbox against hand-written histories: parallel scheduling, failure isolation, five-second cancel, user cancel |
| `activities/__tests__`                    | HTTP error classification, heartbeats, real request abort                                                                                       |
| `routes/__tests__`, `suppliers/__tests__` | Status codes, validation, mock behaviour                                                                                                        |
| `temporal/__tests__`                      | The 13 scenarios through API, Temporal server, worker and suppliers                                                                             |
| `apps/web/src/__tests__`                  | Form, loading, result, errors, cancel                                                                                                           |

The Jest scripts pass `--experimental-vm-modules` because the Temporal SDK loads its workflow bundler
with a dynamic `import()`.

`test:temporal` downloads a local Temporal server on first run. To use one you already have:

```bash
TEMPORAL_TEST_ADDRESS=localhost:7233 npm run test:temporal          # a running server
TEMPORAL_TEST_SERVER_PATH="$(which temporal)" npm run test:temporal # an installed CLI
```

## Assumptions

- `price` is per night, in INR.
- "Takes more than five seconds" applies to a supplier's total time, including retries.
- If one supplier fails and the other is empty, the answer is "No hotels found", and the response
  still marks which supplier failed.
- Check-in dates in the past are not rejected.
- The hotels compared may be different hotels: the task asks for the cheapest result.

## Known limitations

- No authentication or rate limiting. The mock supplier override parameters are open by design and
  should not exist in a production API.
- The `flaky` counter is in memory and resets when the API restarts.
- The search request stays open while the workflow runs. A larger system would return the workflow
  ID immediately and poll or stream the result.
- No Docker setup or deployment configuration.
