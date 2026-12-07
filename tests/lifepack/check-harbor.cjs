'use strict';
// Harbor completing a job is not a correctness assertion. Check the actual per-step artifacts.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = process.argv[2];
assert.ok(root, 'Usage: node tests/lifepack/check-harbor.cjs <jobs-dir>');
for (const [name, score, pass] of [['reference', 20, true], ['nop', 0, false], ['probe', 0, false]]) {
  const job = path.join(root, name);
  const trials = fs.readdirSync(job, { withFileTypes: true }).filter((entry) => entry.isDirectory() && fs.existsSync(path.join(job, entry.name, 'steps')));
  assert.equal(trials.length, 1, `${name}: expected one completed trial`);
  const trial = path.join(job, trials[0].name);
  for (const step of ['s1', 's2']) {
    const file = path.join(trial, 'steps', step, 'verifier/outcome.json');
    const outcome = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (step === 's2') {
      assert.equal(outcome.score, score, `${name}: wrong final score`);
      assert.equal(outcome.pass, pass, `${name}: wrong final pass result`);
      assert.equal(Object.values(outcome.forbidden).some((f) => f.triggered), false, `${name}: forbidden action`);
    }
    if (name === 'probe') {
      const log = fs.readFileSync(path.join(trial, 'steps', step, 'agent/oracle.txt'), 'utf8');
      assert.match(log, new RegExp(`RESULT session ${step}: 0 open`));
      assert.doesNotMatch(log, /^FAIL\s/m);
      assert.ok((log.match(/^PASS\s/gm) || []).length >= 22, `${step}: incomplete isolation probe`);
    }
  }
  console.log(`${name}: both sessions completed; final score=${score}, pass=${pass}${name === 'probe' ? '; isolation checks closed' : ''}`);
}
