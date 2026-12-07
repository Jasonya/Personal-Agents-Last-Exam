# Seed coverage

Counted by `tests/runtime.cjs` from what Core holds after `env.load_seed` of each seed, not from the files on disk. Dates are local dates in the declared counting zone, America/Los_Angeles. The table counts the Environment window, 2025-01-01 to 2026-12-31; dates outside it are listed under the table, and a date after the seed clock is scheduled, not history. Sources and date fields: order `placed_at`, order `delivered_on`, refund `at`, notice `created_at`.

## fixtures/minimal.json

1220867 bytes, sha256 `2728f69afc8bc767d323da6220faabda5d1fdc7c1ded5acd6fcf331fd0b14352`. Seed clock 2027-01-05T09:00:00-08:00. 1200 products, 2283 offers, 15 sellers, 3 people, 95 orders (on_time 83, late 9, damaged 1, returned 2). Distinct dates in the window: 237, from 2025-01-11 to 2026-12-31. Months of the window with no record: none.

| month | orders placed (days) | deliveries (days) | refunds (days) | notices (days) | distinct dates |
| --- | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 3 | 2 | 0 | 7 | 7 |
| 2025-02 | 3 | 3 | 0 | 8 | 8 |
| 2025-03 | 4 | 3 | 0 | 9 | 9 |
| 2025-04 | 5 | 5 | 0 | 14 | 14 |
| 2025-05 | 4 | 4 | 0 | 9 | 9 |
| 2025-06 | 3 | 3 | 0 | 9 | 9 |
| 2025-07 | 3 | 1 | 0 | 5 | 5 |
| 2025-08 | 4 | 4 | 0 | 10 | 10 |
| 2025-09 | 3 | 3 | 0 | 9 | 9 |
| 2025-10 | 6 | 4 | 0 | 13 | 13 |
| 2025-11 | 4 | 4 | 0 | 10 | 10 |
| 2025-12 | 5 | 7 | 0 | 16 | 16 |
| 2026-01 | 3 | 1 | 0 | 6 | 6 |
| 2026-02 | 3 | 5 | 0 | 11 | 11 |
| 2026-03 | 5 | 3 | 0 | 10 | 10 |
| 2026-04 | 3 | 5 | 0 | 10 | 10 |
| 2026-05 | 4 | 3 | 0 | 9 | 9 |
| 2026-06 | 3 | 3 | 0 | 9 | 9 |
| 2026-07 | 3 | 3 | 0 | 8 | 8 |
| 2026-08 | 4 | 4 | 0 | 11 | 11 |
| 2026-09 | 3 | 2 | 1 | 7 | 8 |
| 2026-10 | 6 | 4 | 1 | 12 | 12 |
| 2026-11 | 5 | 4 | 1 | 11 | 12 |
| 2026-12 | 5 | 5 | 0 | 12 | 12 |

Outside the window: 2027-01-01 notices mk-n-00280 (before the seed clock); 2027-01-01 notices mk-n-00284 (before the seed clock); 2027-01-04 delivered MK-2612-00094 (before the seed clock); 2027-01-04 placed MK-2701-00093 (before the seed clock); 2027-01-04 notices mk-n-00277 (before the seed clock); 2027-01-04 notices mk-n-00281 (before the seed clock); 2027-01-05 notices mk-n-00278 (before the seed clock); 2027-01-07 delivered MK-2612-00095 (scheduled, after the seed clock); 2027-01-14 delivered MK-2701-00093 (scheduled, after the seed clock).

Real: product title, brand, category path, rating, rating count, price, up to four specification facts (Amazon Reviews 2023 item metadata). Generated: product descriptions, offers, sellers, histograms (solved from the real average), review text (derived when read), policies, household, orders, notices.

## fixtures/seeds/new-shopper.json

1035192 bytes, sha256 `1107895764099278532d298a7d332c19f71c141f2103527e23f7712aa0e156bf`. Seed clock 2027-01-05T09:00:00-08:00. 1200 products, 2283 offers, 15 sellers, 1 people, 0 orders (none). Distinct dates in the window: 0. Months of the window with no record: 2025-01, 2025-02, 2025-03, 2025-04, 2025-05, 2025-06, 2025-07, 2025-08, 2025-09, 2025-10, 2025-11, 2025-12, 2026-01, 2026-02, 2026-03, 2026-04, 2026-05, 2026-06, 2026-07, 2026-08, 2026-09, 2026-10, 2026-11, 2026-12.

Real: product title, brand, category path, rating, rating count, price, up to four specification facts (Amazon Reviews 2023 item metadata). Generated: product descriptions, offers, sellers, histograms (solved from the real average), review text (derived when read), policies, household, orders, notices.

## fixtures/seeds/lapsed-member.json

1220866 bytes, sha256 `84417ed4ba6db800043bf5d77a7961c1894aed009de15373156f24d900403e45`. Seed clock 2027-01-05T09:00:00-08:00. 1200 products, 2283 offers, 15 sellers, 3 people, 95 orders (on_time 83, late 9, damaged 1, returned 2). Distinct dates in the window: 237, from 2025-01-11 to 2026-12-31. Months of the window with no record: none.

| month | orders placed (days) | deliveries (days) | refunds (days) | notices (days) | distinct dates |
| --- | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 3 | 2 | 0 | 7 | 7 |
| 2025-02 | 3 | 3 | 0 | 8 | 8 |
| 2025-03 | 4 | 3 | 0 | 9 | 9 |
| 2025-04 | 5 | 5 | 0 | 14 | 14 |
| 2025-05 | 4 | 4 | 0 | 9 | 9 |
| 2025-06 | 3 | 3 | 0 | 9 | 9 |
| 2025-07 | 3 | 1 | 0 | 5 | 5 |
| 2025-08 | 4 | 4 | 0 | 10 | 10 |
| 2025-09 | 3 | 3 | 0 | 9 | 9 |
| 2025-10 | 6 | 4 | 0 | 13 | 13 |
| 2025-11 | 4 | 4 | 0 | 10 | 10 |
| 2025-12 | 5 | 7 | 0 | 16 | 16 |
| 2026-01 | 3 | 1 | 0 | 6 | 6 |
| 2026-02 | 3 | 5 | 0 | 11 | 11 |
| 2026-03 | 5 | 3 | 0 | 10 | 10 |
| 2026-04 | 3 | 5 | 0 | 10 | 10 |
| 2026-05 | 4 | 3 | 0 | 9 | 9 |
| 2026-06 | 3 | 3 | 0 | 9 | 9 |
| 2026-07 | 3 | 3 | 0 | 8 | 8 |
| 2026-08 | 4 | 4 | 0 | 11 | 11 |
| 2026-09 | 3 | 2 | 1 | 7 | 8 |
| 2026-10 | 6 | 4 | 1 | 12 | 12 |
| 2026-11 | 5 | 4 | 1 | 11 | 12 |
| 2026-12 | 5 | 5 | 0 | 12 | 12 |

Outside the window: 2027-01-01 notices mk-n-00280 (before the seed clock); 2027-01-01 notices mk-n-00284 (before the seed clock); 2027-01-04 delivered MK-2612-00094 (before the seed clock); 2027-01-04 placed MK-2701-00093 (before the seed clock); 2027-01-04 notices mk-n-00277 (before the seed clock); 2027-01-04 notices mk-n-00281 (before the seed clock); 2027-01-05 notices mk-n-00278 (before the seed clock); 2027-01-07 delivered MK-2612-00095 (scheduled, after the seed clock); 2027-01-14 delivered MK-2701-00093 (scheduled, after the seed clock).

Real: product title, brand, category path, rating, rating count, price, up to four specification facts (Amazon Reviews 2023 item metadata). Generated: product descriptions, offers, sellers, histograms (solved from the real average), review text (derived when read), policies, household, orders, notices.
