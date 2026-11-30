This directory is the PALE asset-catalog root. The catalogue posters are not registered here.

PALE loads this catalog with `assets.check` before any other verification stage. Registering the 290 posters fails that load on `asset_count_limit` and `bundle_size`, and the process stops before the business checks run. The posters are therefore stored in `media/posters` and measured by `node scripts/size-checks.cjs`, which calls the same `assets.inspect` implementation.
