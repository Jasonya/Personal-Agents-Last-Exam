---
name: env-real-data
description: Plan, build and check the real data in an Environment's dataset. Decide record kind by record kind what must come from real public pages and what may stay synthetic, collect what the product shows now, fill earlier months from it, anonymise businesses and people, and produce a real-share report by record kind and month that a reviewer can rerun. Use it when writing a proposal's data rows, before submitting an implementation, and when reviewing either.
---

# Real data in an Environment dataset

An Environment reads as real only if its records are real where the product makes them public. This skill turns
that into rules a contributor can follow and a reviewer can rerun: one table of record kinds, one manifest of what
was collected, one label per record, and one check that prints the real share by record kind and month.

The rule is per record kind, not per product. A weather service is almost all public data; a password manager is
almost all private. Both pass when every public kind is real and every private kind says why it is synthetic.

## Sources of truth

Read these from the repository the PR targets, at its revision. They ask for real source data from around
November 2026 as the anchor, with synthetic completion; this skill makes that concrete and checkable, and its
thresholds are the check's defaults. Where the documents ask for something else, follow the documents.

- `docs/submission-evidence.md` (dataset coverage and its report), `docs/app-contribution.md` (the evaluation
  dataset), `docs/review/app-implementation.md` (what the reviewer reproduces), `docs/gui-standard.md` (raw
  material stays local; the delivered GUI carries its data and pictures).
- `proposals/templates/environment-proposal.md`: the "Data and image collection" and "Synthetic data and
  assets" rows, where a proposal plans all of this.

## The rules

1. **List every record kind.** One row per kind the App holds (`references/record-kinds-template.md`): is it published by
   the product or another public source (pages visible without signing in, open government data, published
   price lists or plan terms, public directories), or does it exist only inside one account?
2. **Public kinds are real, as the bulk.** Every public kind comes from real pages. Private kinds (an account's
   own bookings, messages, charts, files, logs, payments) stay synthetic, each with its reason. Public reference
   data that private records name is a public kind too: drug labels, nutrition tables, vaccine schedules, test
   reference ranges, weather and tide archives.
3. **Time points.** What the public pages show now must be collected; there is no exception for that. Months
   before the collection may be **filled in**: built on the real records collected now (the same businesses,
   items, price steps and schedules, carried back) and labelled `filled`. Archived pages or old price lists are
   real records where they exist, a plus rather than a condition. Records after the clock (upcoming slots,
   released windows) extend from the real schedules collected now.
4. **Thresholds.** For each public kind: in the months the collection covers, at least 80% of records are `real`
   or `mixed`; in earlier months, at least 80% are `real`, `mixed` or `filled`. Plain `synthetic` records in a
   public kind need a reason each. A `mixed` record names the fields that were changed and why.
5. **Seed versus local collection, with statistics.** The seed may carry only part of what was collected, because
   one `env.load_seed` request is capped at 2 MiB. The manifest states, per record kind, how much was collected on
   the contributor's machine: records by source and by month, pages, raw files and their total size, collection
   dates, a SHA-256 over the sorted raw file list, and how the seed's records were chosen. `scripts/collect_stats.py`
   writes all of it from the raw folder and one parsed file, so nobody counts by hand.
6. **Enough of each catalogue.** A catalogue of a handful of items is too few for search, filters, sorting and
   maps to mean anything. Every declared filter value has at least five records in the seed, and the manifest
   gives the product's own count for the same query beside the App's.
7. **Anonymised, with two scans to show it.** Invented names for every business and person, addresses moved off
   real buildings, coordinates rounded, no links, IDs or slugs that map back to a real listing, no text that names a
   real place or person. `collect_stats.py` searches the seed for every real name, phone number, URL and ID in the
   contributor's parsed records (`identifying_fields`) and records the result (zero hits) in the manifest; the check also runs its own scan over
   every string in the seed (phone numbers outside 555-0100 to 555-0199, emails and links outside example and test
   domains, and the product's own domains). A brand that is still recognisable from its footprint (its locations,
   its title pattern, its counts) is not anonymous.
8. **Lawful collection.** Respect `robots.txt` and the site's terms; a bot check is not a sign-in, so save pages
   from your own browser session (MHTML) instead of scripting past it. No lived-in signed-in account. Pictures
   ship only under a licence that allows it, and the manifest says which. A plan line such as "no crawling" is
   recorded as changed work against the approval baseline.
9. **The pages show the real records.** The layout pairs and the ordered screenshots run on a seed that holds
   the real records, not only on a hand-made demo fixture.
10. **Facts are copied; expression is not.** Prices, times, capacities, ratings, counts, dates and terms are
    facts and are kept as published. Descriptions, review text and other prose are someone's expression: rewrite
    them, or ship them only under a licence that allows it, and say which per record kind (`text_policy`:
    `rewritten`, `licensed` or `facts-only`). Reviewers and other people named in the records are invented
    (`people: invented`). Pictures ship under a stated licence (`pictures` in the manifest).
11. **The seed's clock is when the records were read.** Each seed states its `virtual_now` (`clocks` in the
    manifest), and it lies within 31 days of a collection date, so what the pages call "now" is when the real
    records were collected; earlier months are history, later ones the released window.
12. **Three examples the reviewer can look at.** The check draws three `real` records in all, across the public
    kinds, with a seed taken from the labels file's hash, so nobody chooses them. For each, the contributor commits
    one picture in `evidence/data/examples/<record id>.png`: the original page as saved, with businesses' and
    people's names masked, beside the record as the seed stores it. The reviewer only looks; nothing is asked for.
    Where the seed holds under a tenth of what was collected for a kind, the manifest also gives the local
    distribution of that kind's key fields (`collect_stats.py` writes it), and the check prints it beside the
    seed's, so a skewed pick shows.

## What the contributor commits

- `evidence/data/record-kinds.md`: the table from `references/record-kinds-template.md`, filled in.
- `contribution/dataset.json`: every source once, with `kind: collected` (or `reused`), its URI, licence and
  `collection.collected_at`. The manifest refers to these by `source_id`; nothing is declared twice.
- `evidence/data/real-data.json`: the manifest (`references/real-data.example.json`): record kinds with their
  seed path, date field, public or private, filters, text, people and picture fields; the local collection
  statistics and the selection rule; the local distributions; the seed clocks; the contributor's leak scan; the
  product's own counts and domains.
- `evidence/data/labels.json`: one label per record ID: `real`, `mixed`, `filled` or `synthetic`, with
  `source_id`, `collected_at` and `page_sha256` for `real` and `mixed`, `fields` and `reason` for `mixed`,
  `based_on` for `filled`, and `reason` for `synthetic` records in a public kind.
- `evidence/data/examples/<record id>.png`: one side-by-side picture for each record the check draws (rule 12).
- `evidence/data/real-data-report.md` and `real-data-report.html`: the check's output at the submitted commit.
- The raw pages stay on the contributor's machine (`docs/gui-standard.md:23`); their hashes are in the labels.

## Run the check

On the contributor's machine first, to fill the local statistics, the distributions and the leak scan:

```sh
python3 scripts/collect_stats.py --app apps/<app> --raw <raw folder> --parsed <raw folder>/parsed.jsonl --write
```

Then the check, which anyone can rerun from the repository:

```sh
python3 scripts/check_real_data.py --app apps/<app> --html apps/<app>/evidence/data/real-data-report.html
```

It loads the seed files the manifest names and the sources in `contribution/dataset.json`, counts labels by
record kind and month, sets the local collection beside the seed, compares distributions, checks the seed clocks,
runs its own leak scan, and prints the tables and a list of failures; it exits non-zero when any rule fails.
`--html` also writes a one-page visual report: the pass or fail with every problem listed, the real share of
each public kind month by month, the local collection beside the seed and the product, the distributions, the
seed clocks on a timeline, and the drawn examples. Commit both (`real-data-report.md` and `.html`) and link the
HTML report from the evidence index.

## For the reviewer

1. Rerun the check at the submitted commit; the tables must match the committed report.
2. Read the record-kinds table against the product: is any kind marked private that the product publishes?
3. Look at the drawn examples: each stored record must carry the facts its saved page shows.
4. Open the pages beside the product's: the records a person sees there must read as real.
5. Read `references/what-does-not-work.md` before accepting a reason for synthetic records.

Examples across products are in `references/examples.md`. To see the check work, run it on the two examples:

```sh
python3 scripts/check_real_data.py --app scripts/examples/passing-example --html passing.html   # PASS
python3 scripts/check_real_data.py --app scripts/examples/failing-example --html failing.html   # FAIL
```

`scripts/examples/passing-example-local/` stands for the contributor's own raw folder and parsed file, the input of
`collect_stats.py`; a real one stays on the contributor's machine.
