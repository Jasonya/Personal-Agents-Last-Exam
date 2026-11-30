'use strict';
// Measures the full poster set with PALE's own asset inspector, and the
// generated showtime corpus against the 2 MiB JSON-RPC line limit.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const assets = require('../../../runtime/core/assets.cjs');
const plugin = require('../plugin.cjs');
const declaration = require('../contribution/contribution.json');
const seed = require('../fixtures/minimal.json');
const catalogue = require('../src/catalogue.cjs');
const appDir = path.join(__dirname, '..');
const posterRoot = path.join(appDir, 'media', 'posters');

function walk(dir, out = []) {
  for (const name of fs.readdirSync(dir, {withFileTypes: true})) {
    const full = path.join(dir, name.name);
    if (name.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}
function jpegSize(buf) {
  let i = 2;
  while (i + 9 < buf.length) {
    if (buf[i] !== 0xff) {i += 1; continue;}
    const marker = buf[i + 1];
    if (marker === 0xd8 || marker === 0xd9) {i += 2; continue;}
    const len = buf.readUInt16BE(i + 2);
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return {height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7)};
    }
    i += 2 + len;
  }
  throw Error('JPEG has no size marker');
}
function assetId(file, index) {
  const base = path.basename(file).replace(/\.[^.]+$/, '').replace(/[^A-Za-z0-9_.:-]/g, '-');
  const id = (base || 'poster') + '-' + index;
  return id.slice(0, 150);
}
const files = walk(posterRoot);
const jpegs = files.filter(file => file.toLowerCase().endsWith('.jpg'));
const svgs = files.filter(file => file.toLowerCase().endsWith('.svg'));
const dataset = structuredClone(require('../contribution/dataset.json'));
dataset.dataset_id = 'reelvane-poster-measure';
dataset.expected_counts = {records: seed.orders.length, assets: jpegs.length};
dataset.quality_policy.duplicate_assets = 'allow';
const catalog = {schema_version: 'pale.asset-catalog.v1', catalog_id: 'reelvane-poster-measure', app_id: 'reelvane', dataset_ref: 'dataset.json', assets: [], extensions: []};
const blobs = {};
jpegs.forEach((file, index) => {
  const bytes = fs.readFileSync(file);
  const id = assetId(file, index);
  const size = jpegSize(bytes);
  const sha = crypto.createHash('sha256').update(bytes).digest('hex');
  blobs[id] = bytes.toString('base64');
  catalog.assets.push({
    schema_version: 'pale.asset-descriptor.v1',
    asset_id: id,
    scope: {level: 'package', app_id: 'reelvane'},
    roles: ['gui.poster'],
    subjects: [],
    mime_type: 'image/jpeg',
    availability: {status: 'ready'},
    storage: {adapter: 'storage.file', path: path.relative(appDir, file).split(path.sep).join('/'), packaging: 'bundled'},
    provenance: {dataset_id: dataset.dataset_id, source_ids: ['authored']},
    publication: 'public',
    access: {audience: ['reviewer'], rule: 'app_surface'},
    media: {image: size},
    extensions: [],
    integrity: {bytes: bytes.length, sha256: sha},
  });
});
const pkg = {
  manifest: {app_id: 'reelvane', capabilities: {resources: true}},
  plugin,
  contribution: {declaration},
};
const report = assets.inspect(pkg, seed, {dataset, catalog, blobs});
const failed = report.checks.filter(check => check.status === 'fail');
const sizeNames = new Set(['asset_count_limit', 'bundle_size']);
const sizeFailed = failed.filter(check => sizeNames.has(check.name));
const otherFailed = failed.filter(check => !sizeNames.has(check.name));
const now = new Date('2026-11-18T09:00:00-08:00');
const day = catalogue.parseYmd('2026-12-01');
let dayCount = 0;
const sample = [];
for (const theatre of catalogue.theatres) {
  const rows = catalogue.rawShowtimes(theatre, day, now);
  dayCount += rows.length;
  if (sample.length < 20) sample.push(...rows.slice(0, 20 - sample.length));
}
const one = Buffer.byteLength(JSON.stringify(sample[0] || {}));
const estimated = one * dayCount;
const limit = 2 * 1024 * 1024;
const out = {
  poster_files: files.length,
  jpeg_assets_measured: jpegs.length,
  svg_posters_served_not_in_bundle: svgs.length,
  bundle_bytes: report.counts.total_bytes,
  asset_count: report.counts.assets,
  limits: {max_assets: 64, max_bundle_bytes: assets.MAX_BYTES, json_rpc_bytes: limit},
  size_checks_failed: sizeFailed.map(check => check.name),
  other_checks_failed: otherFailed.map(check => check.name),
  checks_passed: report.checks.filter(check => check.status === 'pass').length,
  checks_total: report.checks.length,
  showtime_day: '2026-12-01',
  showtime_day_count: dayCount,
  estimated_day_json_bytes: estimated,
  day_json_exceeds_rpc_limit: estimated > limit,
};
console.log(JSON.stringify(out, null, 2));
if (!sizeFailed.length || otherFailed.length || !out.day_json_exceeds_rpc_limit) process.exitCode = 1;
