# Project Progress

Status values: Not Started, In Progress, Completed, Blocked.
"Completed" means implemented **and** verified by running it.

## Tracker

| Task                            | Status    | Files Involved                                                 | Verification                                                                                                        |
| ------------------------------- | --------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| 1. Project audit                | Completed | `PROJECT_AUDIT.md`                                             | Baseline build, 32 tests, typecheck, lint run                                                                       |
| 2. Architecture review          | Completed | `PROJECT_AUDIT.md`                                             | Recorded in the audit                                                                                               |
| 3. Frontend improvements        | Completed | `apps/web/src/**`                                              | 11 UI tests; desktop and mobile screenshots                                                                         |
| 4. Supplier APIs                | Completed | `apps/api/src/suppliers/**`, `routes/suppliers.ts`             | Supplier and route tests                                                                                            |
| 5. Temporal workflow            | Completed | `workflows/**`, `activities/**`, `workers/worker.ts`           | 6 replay tests; 13 end-to-end scenarios pass on the author's Mac (Node 24)                                          |
| 6. Backend endpoints            | Completed | `app.ts`, `routes/**`, `temporal/searchService.ts`             | API tests with a fake search service; built server returns 503 with Temporal down                                   |
| 7. Frontend-backend integration | Completed | `api/hotelApi.ts`, `hooks/useHotelSearch.ts`, `vite.config.ts` | Delhi search run in the browser against a real Temporal server, API and worker                                      |
| 8. Automated testing            | Completed | `**/__tests__/**`                                              | 74 unit and integration tests pass in the build environment; 13 end-to-end tests pass on the author's Mac (Node 24) |
| 9. Bug fixing                   | Completed | see below                                                      | Each fix re-verified                                                                                                |
| 10. Documentation               | Completed | `README.md`, `docs/`                                           | Commands match `package.json` scripts                                                                               |
| 11. Final verification          | Completed | whole repository                                               | Clean install from the ZIP; end-to-end suite and a live search on the author's Mac                                  |

## What changed, by phase

- **Frontend:** hardcoded hotel data replaced by the API; result card, supplier response panel,
  cancel button, error states by error code.
- **Suppliers:** response shape now matches the requirement (`hotelId, name, city, price, supplier`),
  names are Supplier A and B, Indian cities added, `flaky` mode added.
- **Temporal:** workflow, two activities, worker and client written from empty folders.
- **Backend:** search and cancel endpoints, `/health`, shared error classes and validation.

### Modified files

`.env.example`, `README.md`, `docs/README.md`, `package.json`, `package-lock.json`,
`apps/api/package.json`, `apps/api/src/{app.ts, config/env.ts, routes/index.ts, routes/suppliers.ts,
suppliers/{errors,index,supplierEngine,validation}.ts}`, existing API tests,
`apps/web/{vite.config.ts, src/App.tsx, src/__tests__/App.test.tsx, src/types/hotel.ts,
src/utils/pricing.ts}`, `apps/web/src/components/{ErrorState,Footer,LoadingState,Navbar,SearchForm,index}`,
`packages/shared/src/{index,supplier}.ts`.

### New files

`PROJECT_AUDIT.md`, `PROJECT_PROGRESS.md`,
`apps/api/tsconfig.test.json`, `apps/api/src/{errors.ts, validation/search.ts, routes/search.ts,
activities/supplierActivities.ts, workflows/{index,hotelComparisonWorkflow,comparePrices}.ts,
workers/worker.ts, temporal/searchService.ts, suppliers/{catalog,supplierA,supplierB}.ts,
test/supplierServer.ts, test/replayProbe.ts}`, new tests, `apps/web/src/{api/hotelApi.ts, hooks/useHotelSearch.ts,
components/SearchResult.tsx, data/destinations.ts}`, `packages/shared/src/search.ts`.

### Removed files

`apps/web/src/data/mockHotels.ts`, `components/{HotelCard,ResultsList}.tsx`,
`apps/api/src/suppliers/{horizonStay,atlasRooms}.ts` (replaced by `supplierA/B.ts`), `.gitkeep`
placeholders.

## Bugs found and fixed

| Bug                                                                                          | Fix                                        |
| -------------------------------------------------------------------------------------------- | ------------------------------------------ |
| Quick-search buttons could start a second search; an older reply could overwrite a newer one | Single active search held in a ref         |
| Malformed JSON would have produced a 500                                                     | Body-parser errors return 4xx              |
| `typecheck` needed the shared package to be built first                                      | Root script builds it                      |
| Vite's proxy swallowed browser disconnects, so abandoned searches kept running               | Proxy destroys the upstream request        |
| Auto-scroll hid the result under the sticky navbar                                           | Scroll margin                              |
| The workflow bundler failed to load inside Jest, so no Temporal test could have started      | Jest runs with `--experimental-vm-modules` |

## Assessment checklist

| Criterion                                          | State                                                                                     |
| -------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Frontend works                                     | Live search verified; error and cancel screens checked against a stand-in and in UI tests |
| Backend works                                      | Verified                                                                                  |
| Both supplier APIs work                            | Verified                                                                                  |
| Temporal server connects                           | Verified                                                                                  |
| Worker executes workflows                          | Verified                                                                                  |
| Activities execute in parallel                     | Verified (end-to-end test 13)                                                             |
| Cheapest selection, tie rule, empty handling       | Verified (comparison unit tests)                                                          |
| Failure isolation                                  | Verified (end-to-end tests 4 and 5)                                                       |
| Retry mechanism                                    | Verified (end-to-end test 11)                                                             |
| Five-second timeout and slow activity cancellation | Verified (end-to-end test 10)                                                             |
| User cancellation                                  | Verified (end-to-end test 12)                                                             |
| All 13 scenarios covered by tests                  | Verified, 13 of 13 pass                                                                   |
| README complete                                    | Done                                                                                      |
| No TypeScript errors                               | Verified                                                                                  |
