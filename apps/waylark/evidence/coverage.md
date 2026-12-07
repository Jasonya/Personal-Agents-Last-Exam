# Seed coverage

Counted by `tests/runtime.cjs` from what Core holds after `env.load_seed` of each seed, not from the files on disk. Dates are local dates in the declared counting zone, America/Los_Angeles. The table counts the Environment window, 2025-01-01 to 2026-12-31; dates outside it are listed under the table, and a date after the seed clock is scheduled, not history. Sources and date fields: booking `created_at` (booked), the first departure and last arrival of each journey of active bookings (travel), cancellation `at`, refund `at`, airline credit `at`, notice `created_at`.

## fixtures/minimal.json

147475 bytes, sha256 `fd30651113a38f43f1e36a77c084cf4e6853913e304a36f75811de5e5295e5de`. Seed clock 2027-01-05T09:00:00-08:00. 18 airports, 6 carriers, 206 scheduled flights, 4 people, 39 bookings (flown 34, cancelled_by_traveller 2, cancelled_by_carrier 1, upcoming 2). Distinct dates in the window: 145, from 2025-01-24 to 2026-12-28. Months of the window with no record: none.

| month | booked (days) | travel (days) | cancellations (days) | refunds (days) | credits (days) | notices (days) | distinct dates |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 1 | 0 | 0 | 0 | 0 | 1 | 1 |
| 2025-02 | 2 | 2 | 0 | 0 | 0 | 3 | 4 |
| 2025-03 | 1 | 4 | 0 | 0 | 0 | 3 | 7 |
| 2025-04 | 1 | 2 | 0 | 0 | 0 | 2 | 3 |
| 2025-05 | 1 | 2 | 1 | 0 | 1 | 3 | 5 |
| 2025-06 | 2 | 0 | 0 | 0 | 0 | 2 | 2 |
| 2025-07 | 2 | 3 | 1 | 0 | 0 | 5 | 8 |
| 2025-08 | 2 | 4 | 0 | 1 | 0 | 5 | 9 |
| 2025-09 | 2 | 2 | 0 | 0 | 0 | 3 | 5 |
| 2025-10 | 2 | 4 | 0 | 0 | 0 | 4 | 7 |
| 2025-11 | 1 | 3 | 0 | 0 | 0 | 2 | 5 |
| 2025-12 | 2 | 5 | 0 | 0 | 0 | 5 | 9 |
| 2026-01 | 1 | 4 | 0 | 0 | 0 | 2 | 6 |
| 2026-02 | 2 | 4 | 0 | 0 | 0 | 4 | 8 |
| 2026-03 | 1 | 4 | 0 | 0 | 0 | 3 | 7 |
| 2026-04 | 1 | 0 | 0 | 0 | 0 | 1 | 1 |
| 2026-05 | 1 | 3 | 0 | 0 | 0 | 3 | 6 |
| 2026-06 | 2 | 2 | 0 | 0 | 0 | 3 | 5 |
| 2026-07 | 2 | 3 | 0 | 0 | 0 | 5 | 7 |
| 2026-08 | 2 | 5 | 0 | 0 | 0 | 5 | 10 |
| 2026-09 | 1 | 6 | 0 | 0 | 0 | 4 | 10 |
| 2026-10 | 1 | 1 | 1 | 0 | 0 | 2 | 3 |
| 2026-11 | 3 | 1 | 0 | 0 | 0 | 4 | 5 |
| 2026-12 | 3 | 7 | 0 | 0 | 0 | 7 | 12 |

Outside the window: 2027-02-10 travel WL-2612-00039 (scheduled, after the seed clock); 2027-02-10 travel WL-2612-00039 (scheduled, after the seed clock); 2027-02-14 travel WL-2612-00039 (scheduled, after the seed clock); 2027-02-14 travel WL-2612-00039 (scheduled, after the seed clock); 2027-03-20 travel WL-2611-00035 (scheduled, after the seed clock); 2027-03-20 travel WL-2611-00035 (scheduled, after the seed clock); 2027-03-29 travel WL-2611-00035 (scheduled, after the seed clock); 2027-03-30 travel WL-2611-00035 (scheduled, after the seed clock).

Real: airport names, IATA and ICAO codes, countries, municipalities and positions (OurAirports, public domain). Generated: carriers, routes, schedules, fare families, seats, fares, taxes and fees, Waylark terms, the household, its documents, trips, cancellations, refunds, credits, schedule changes and notices.

## fixtures/seeds/first-time.json

53346 bytes, sha256 `11ea88367aa0aed74685a5609228b942f66ec288c0d6cdde45607288c5a40a83`. Seed clock 2027-01-05T09:00:00-08:00. 18 airports, 6 carriers, 206 scheduled flights, 1 people, 0 bookings (none). Distinct dates in the window: 0. Months of the window with no record: 2025-01, 2025-02, 2025-03, 2025-04, 2025-05, 2025-06, 2025-07, 2025-08, 2025-09, 2025-10, 2025-11, 2025-12, 2026-01, 2026-02, 2026-03, 2026-04, 2026-05, 2026-06, 2026-07, 2026-08, 2026-09, 2026-10, 2026-11, 2026-12.

Real: airport names, IATA and ICAO codes, countries, municipalities and positions (OurAirports, public domain). Generated: carriers, routes, schedules, fare families, seats, fares, taxes and fees, Waylark terms, the household, its documents, trips, cancellations, refunds, credits, schedule changes and notices.
