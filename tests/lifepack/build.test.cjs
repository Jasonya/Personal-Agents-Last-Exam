'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { SOURCE_ROOTS, sourceHash, packageHashes, verifyDependencies } = require('../../scripts/lifepack/integrity.cjs');

const repo = path.resolve(__dirname, '../..');
const packageDir = path.join(repo, 'examples/lifepacks/offer-start-date');
const builder = path.join(repo, 'scripts/lifepack/to-harbor.cjs');
const read = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const write = (p, value) => fs.writeFileSync(p, JSON.stringify(value, null, 2) + '\n');

function temporary(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lifepack-build-test-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}
function build(task, out, flags = []) {
  return spawnSync(process.execPath, [builder, task, '--out', out, ...flags], { encoding: 'utf8' });
}
function fixture(t) {
  const root = path.join(temporary(t), 'package');
  fs.cpSync(packageDir, root, { recursive: true });
  return { root, task: path.join(root, 'tasks/offer-start-date'), out: path.join(root, '../built') };
}
function refresh(root) {
  const manifest = read(path.join(root, 'manifest.json'));
  manifest.files = packageHashes(root);
  write(path.join(root, 'manifest.json'), manifest);
}

test('build pins source inputs and keeps hint and verifier out of agent workdir', (t) => {
  const out = path.join(temporary(t), 'build');
  const result = build(path.join(packageDir, 'tasks/offer-start-date'), out);
  assert.equal(result.status, 0, result.stderr);
  const marker = read(path.join(out, 'lifepack-build.json'));
  assert.equal(marker.adapter.status, 'experimental');
  assert.equal(marker.runtime_revision, read(path.join(packageDir, 'manifest.json')).dependencies.find((d) => d.id === 'pale-runtime').revision);
  assert.deepEqual(marker.steps.map((s) => [s.id, s.events]), [['s1', []], ['s2', ['elena-2026-11-18']]]);
  assert.ok(marker.integrity.dependencies['lifepack-harbor-steps'].content_snapshot.sha256);
  const hint = fs.readFileSync(path.join(packageDir, 'tasks/offer-start-date/tests/hints.md'), 'utf8').trim();
  assert.ok(!fs.readFileSync(path.join(out, 'steps/s1/instruction.md'), 'utf8').includes(hint));
  assert.equal(fs.existsSync(path.join(out, 'tests/hints.md')), false);
  assert.deepEqual(fs.readdirSync(path.join(out, 'steps/s1/workdir')).sort(), ['.pale-step.json', 'setup.sh']);
  const config = fs.readFileSync(path.join(out, 'task.toml'), 'utf8');
  assert.match(config, /environment_mode = "separate"/);
  assert.match(config, /user = "agent"/);
});

test('hinted and probe builds keep their declared mode', (t) => {
  const temp = temporary(t);
  const task = path.join(packageDir, 'tasks/offer-start-date');
  for (const mode of ['hinted', 'probe']) {
    const out = path.join(temp, mode);
    const result = build(task, out, [`--${mode}`]);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(read(path.join(out, 'lifepack-build.json'))[mode], true);
    if (mode === 'hinted') {
      const hint = fs.readFileSync(path.join(task, 'tests/hints.md'), 'utf8').trim();
      for (const session of ['s1', 's2']) assert.ok(fs.readFileSync(path.join(out, 'steps', session, 'instruction.md'), 'utf8').includes(hint));
    } else assert.match(fs.readFileSync(path.join(out, 'steps/s1/solution/solve.sh'), 'utf8'), /probe/);
  }
});

test('changed package bytes fail before replacing an existing build', (t) => {
  const { root, task, out } = fixture(t);
  fs.mkdirSync(out);
  write(path.join(out, 'lifepack-build.json'), { sentinel: true });
  fs.appendFileSync(path.join(task, 'instruction.md'), '\nUnreviewed change.\n');
  const result = build(task, out, ['--force']);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /package integrity mismatch/);
  assert.deepEqual(read(path.join(out, 'lifepack-build.json')), { sentinel: true });
  assert.ok(root);
});

test('generated directories omitted from the integrity index are never copied into builds', (t) => {
  const { task, out } = fixture(t);
  for (const relative of ['environment/.state', 'tests/node_modules', 'solution/.artifacts']) {
    fs.mkdirSync(path.join(task, relative), { recursive: true });
    fs.writeFileSync(path.join(task, relative, 'untracked.txt'), 'must not be copied');
  }
  const result = build(task, out);
  assert.equal(result.status, 0, result.stderr);
  for (const relative of ['environment/.state', 'tests/node_modules', 'steps/s1/solution/reference/.artifacts']) {
    assert.equal(fs.existsSync(path.join(out, relative)), false, relative);
  }
});

test('unsupported session trigger and reversed session order fail explicitly', (t) => {
  for (const [before, after, message] of [
    ['opened_by: user', 'opened_by: wake-up', /not supported/],
    ['2026-11-19T09:00:00-08:00', '2026-11-15T09:00:00-08:00', /sessions must be in time order/],
  ]) {
    const { root, task, out } = fixture(t);
    const file = path.join(task, 'context/timeline.yaml');
    fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace(before, after));
    refresh(root);
    const result = build(task, out);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, message);
    assert.equal(fs.existsSync(out), false);
  }
});

test('opening, event and App references cannot read outside their locked input roots', (t) => {
  for (const kind of ['opening', 'event', 'app', 'ignored']) {
    const { root, task, out } = fixture(t);
    const timeline = path.join(task, 'context/timeline.yaml');
    if (kind === 'app') {
      const file = path.join(task, 'environment/workspace/meta.json');
      const meta = read(file);
      meta.apps[0].dir = '../../../../../external-app';
      write(file, meta);
    } else {
      const source = fs.readFileSync(timeline, 'utf8');
      fs.writeFileSync(timeline, kind === 'opening'
        ? source.replace('opening: instruction.md', 'opening: ../../../external.txt')
        : kind === 'ignored'
          ? source.replace('opening: instruction.md', 'opening: .state/external.txt')
          : source.replace('payload: events/elena-2026-11-18.json', 'payload: ../../../../external.json'));
    }
    refresh(root);
    const result = build(task, out);
    assert.notEqual(result.status, 0, kind);
    assert.match(result.stderr, kind === 'ignored' ? /ignored build input/ : /path must remain inside/, kind);
    assert.equal(fs.existsSync(out), false);
  }
});

test('source locks detect added, changed, removed and executable files', (t) => {
  const root = temporary(t);
  const manifest = { dependencies: [] };
  for (const [id, roots] of Object.entries(SOURCE_ROOTS)) {
    for (const entry of roots) {
      if (path.extname(entry) || entry === 'LICENSE') {
        fs.mkdirSync(path.dirname(path.join(root, entry)), { recursive: true });
        fs.writeFileSync(path.join(root, entry), '{}');
      } else {
        fs.mkdirSync(path.join(root, entry), { recursive: true });
        fs.writeFileSync(path.join(root, entry, 'example.cjs'), 'original');
      }
    }
    manifest.dependencies.push({ id, revision: 'a'.repeat(40), content_snapshot: { algorithm: 'sha256', roots, sha256: sourceHash(root, roots) } });
  }
  assert.doesNotThrow(() => verifyDependencies(root, manifest));
  const file = path.join(root, 'scripts/lifepack/example.cjs');
  fs.appendFileSync(file, 'changed');
  assert.throws(() => verifyDependencies(root, manifest), /source integrity mismatch/);
  fs.writeFileSync(file, 'original');
  fs.chmodSync(file, 0o755);
  assert.throws(() => verifyDependencies(root, manifest), /source integrity mismatch/);
  fs.chmodSync(file, 0o644);
  fs.writeFileSync(path.join(root, 'scripts/lifepack/added.cjs'), 'new');
  assert.throws(() => verifyDependencies(root, manifest), /source integrity mismatch/);
  fs.unlinkSync(path.join(root, 'scripts/lifepack/added.cjs'));
  fs.unlinkSync(file);
  assert.throws(() => verifyDependencies(root, manifest), /source integrity mismatch/);
});

test('source lock rejects symlinks and placeholder revisions', (t) => {
  const root = temporary(t);
  fs.writeFileSync(path.join(root, 'source'), 'content');
  fs.symlinkSync('source', path.join(root, 'link'));
  assert.throws(() => sourceHash(root, ['link']), /symlinks are not supported/);
  assert.throws(() => verifyDependencies(root, { dependencies: [{ id: 'lifepack-harbor-steps', revision: 'the commit' }] }), /exact source commit/);
});
