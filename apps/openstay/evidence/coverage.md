# Seed coverage

Counted by `tests/runtime.cjs` from what Core holds after `env.load_seed` of each seed, not from the files on disk. Dates are local dates in the declared counting zone, America/Los_Angeles. The table counts the Environment window, 2025-01-01 to 2026-12-31; dates outside it are listed under the table, and a date after the seed clock is scheduled, not history. Sources and date fields: booking `created_at` (booked), the `checkin` and `checkout` of active stays (stays), cancellation `at`, refund `at`, the `written_at` of the household's reviews, notice `created_at`.

## fixtures/minimal.json

857623 bytes, sha256 `1e5aebb1e34d70e85a52bcf7c9de0385ec441fd1494ec6fc8d89cb94b1bed84b`. Seed clock 2027-01-05T09:00:00-08:00. 3 cities, 25 neighbourhoods, 300 listings, 292 hosts, 4 people, 37 bookings (cancelled_by_guest 3, stayed 30, cancelled_by_host 2, upcoming 2). Distinct dates in the window: 172, from 2025-01-24 to 2026-12-18. Months of the window with no record: none.

| month | booked (days) | stays (days) | cancellations (days) | refunds (days) | reviews (days) | notices (days) | distinct dates |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 1 | 0 | 0 | 0 | 0 | 1 | 1 |
| 2025-02 | 2 | 3 | 1 | 1 | 0 | 7 | 9 |
| 2025-03 | 1 | 1 | 0 | 0 | 2 | 2 | 4 |
| 2025-04 | 2 | 3 | 0 | 0 | 1 | 5 | 8 |
| 2025-05 | 1 | 3 | 0 | 0 | 1 | 3 | 7 |
| 2025-06 | 2 | 0 | 0 | 0 | 1 | 3 | 4 |
| 2025-07 | 2 | 3 | 0 | 0 | 1 | 5 | 8 |
| 2025-08 | 2 | 4 | 0 | 0 | 0 | 5 | 9 |
| 2025-09 | 2 | 4 | 1 | 1 | 4 | 9 | 13 |
| 2025-10 | 1 | 1 | 0 | 0 | 0 | 2 | 3 |
| 2025-11 | 2 | 2 | 0 | 0 | 2 | 5 | 9 |
| 2025-12 | 2 | 2 | 0 | 0 | 0 | 4 | 5 |
| 2026-01 | 1 | 8 | 0 | 0 | 1 | 8 | 17 |
| 2026-02 | 1 | 3 | 0 | 0 | 1 | 4 | 8 |
| 2026-03 | 1 | 1 | 0 | 0 | 1 | 2 | 4 |
| 2026-04 | 1 | 0 | 1 | 1 | 0 | 3 | 3 |
| 2026-05 | 2 | 0 | 1 | 1 | 0 | 4 | 4 |
| 2026-06 | 2 | 3 | 0 | 0 | 0 | 5 | 8 |
| 2026-07 | 2 | 4 | 0 | 0 | 1 | 7 | 12 |
| 2026-08 | 2 | 1 | 0 | 0 | 1 | 3 | 5 |
| 2026-09 | 2 | 2 | 1 | 1 | 1 | 6 | 8 |
| 2026-10 | 1 | 3 | 0 | 0 | 1 | 5 | 9 |
| 2026-11 | 1 | 6 | 0 | 0 | 3 | 6 | 13 |
| 2026-12 | 1 | 0 | 0 | 0 | 0 | 1 | 1 |

Outside the window: 2027-01-29 stays OS-2612-00037 (scheduled, after the seed clock); 2027-02-01 stays OS-2612-00037 (scheduled, after the seed clock); 2027-03-26 stays OS-2611-00036 (scheduled, after the seed clock); 2027-03-31 stays OS-2611-00036 (scheduled, after the seed clock).

Real: room and property type, capacity, bedrooms, beds, baths, amenities, nightly price, minimum and maximum nights, rating and categories, review counts and dates, position, neighbourhood outlines, the per-night calendar (Inside Airbnb, CC BY 4.0). Generated: titles, descriptions, host and reviewer names, review text (derived when read), host response records, cleaning fees, Instant Book, cancellation policies, house rules, fee and tax tables, the household, its trips, cancellations, refunds, reviews and notices.

## fixtures/seeds/first-time.json

799577 bytes, sha256 `727587066d26a2d0a29bc9c50c201c071410cf5dbdec72160bdd87da64583bb7`. Seed clock 2027-01-05T09:00:00-08:00. 3 cities, 25 neighbourhoods, 300 listings, 292 hosts, 1 people, 0 bookings (none). Distinct dates in the window: 0. Months of the window with no record: 2025-01, 2025-02, 2025-03, 2025-04, 2025-05, 2025-06, 2025-07, 2025-08, 2025-09, 2025-10, 2025-11, 2025-12, 2026-01, 2026-02, 2026-03, 2026-04, 2026-05, 2026-06, 2026-07, 2026-08, 2026-09, 2026-10, 2026-11, 2026-12.

Real: room and property type, capacity, bedrooms, beds, baths, amenities, nightly price, minimum and maximum nights, rating and categories, review counts and dates, position, neighbourhood outlines, the per-night calendar (Inside Airbnb, CC BY 4.0). Generated: titles, descriptions, host and reviewer names, review text (derived when read), host response records, cleaning fees, Instant Book, cancellation policies, house rules, fee and tax tables, the household, its trips, cancellations, refunds, reviews and notices.
