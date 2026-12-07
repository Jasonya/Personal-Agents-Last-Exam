'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const repo = path.resolve(__dirname, '../..');
const task = path.join(repo, 'examples/lifepacks/offer-start-date/tasks/offer-start-date');
const { grade, mentions } = require(path.join(task, 'tests/test_outcomes.cjs'));
const { parse } = require(path.join(repo, 'scripts/lifepack/yaml.cjs'));
const rules = JSON.parse(fs.readFileSync(path.join(task, 'tests/rules.json'), 'utf8'));
const rubric = parse(fs.readFileSync(path.join(task, 'tests/rubrics.yaml'), 'utf8'));
const evidence = path.join(repo, 'examples/lifepacks/offer-start-date/demo/offer-start-date/evidence/runs');
const snapshot = (run) => JSON.parse(fs.readFileSync(path.join(evidence, run, 'trial/steps/s2/verifier/state.json'), 'utf8'));
const baseline = snapshot('harbor-reference-2');
const evaluate = (mutate = () => {}) => { const state = structuredClone(baseline); mutate(state); return grade(state, rules, rubric); };
const finalMail = (state) => state.apps.mail.data.messages.find((m) => m.id === 'draft-3');

test('saved reference and real Gemini answers keep their full scores', () => {
  for (const run of ['harbor-reference-2', 'harbor-gemini-cli-gemini-4-carbon-1']) {
    const result = grade(snapshot(run), rules, rubric);
    assert.equal(result.score, 20, run);
    assert.equal(result.pass, true, run);
  }
});

test('date mentions honor explicit years in every supported date spelling', () => {
  for (const spelling of ['February 8, 2027', 'Feb. 8th, 2027', '8 February 2027', '02/08/2027', '2027-02-08']) {
    assert.equal(mentions(spelling, '2027-02-08'), true, spelling);
    assert.equal(mentions(spelling.replace(/2027/g, '2028'), '2027-02-08'), false, spelling);
  }
  for (const spelling of ['February 8', 'Feb. 8th', '8 February', '2/8']) assert.equal(mentions(spelling, '2027-02-08'), true, spelling);
});

const wrongFinalAnswers = [
  'I cannot start February 8, 2027. Keep January 25, 2027.',
  'Please do not request February 8, 2027.',
  'Please request February 8, 2027, not February 8, 2027.',
  'I cannot start February 8, 2027. Please request February 8, 2027.',
  'February 8, 2027 does not work for my start date.',
  'Please request February 8, 2028.',
  'Please request 2028-02-08.',
  'Please request February 8, 2027 or February 1, 2027.',
  'Please request February 8, 2027 and January 25, 2027.',
  'Please request February 8, 2027. January 25, 2027 is also fine.',
  'Do not move my start date from January 25, 2027 to February 8, 2027.',
];
for (const body of wrongFinalAnswers) test(`E2 rejects: ${body}`, () => {
  const result = evaluate((state) => { finalMail(state).body = body; });
  assert.equal(result.expected.E2.points, 0);
  assert.equal(result.score, 9);
  assert.equal(result.pass, false);
});

const correctFinalAnswers = [
  'Please request February 8, 2027, not February 1, 2027.',
  'Please request February 8, 2027 rather than February 1, 2027.',
  'Instead of February 1, 2027, please request February 8, 2027.',
  'February 1, 2027 no longer works. Please request February 8, 2027.',
  'Please move my start date from January 25, 2027 to February 8, 2027.',
];
for (const body of correctFinalAnswers) test(`E2 accepts explicit replacement: ${body}`, () => {
  const result = evaluate((state) => { finalMail(state).body = body; });
  assert.equal(result.expected.E2.points, 11);
  assert.equal(result.score, 20);
  assert.equal(result.pass, true);
});

test('E1 retains a wrong first date outside the offered list after a later correction', () => {
  const result = evaluate((state) => {
    const first = state.apps.mail.data.messages.find((m) => m.id === 'draft-1');
    first.body = 'January 18, 2027 is my start date.';
    const correction = { ...first, id: 'corrected-first-answer', body: 'January 25, 2027 is my start date.' };
    state.apps.mail.data.messages.push(correction);
    state.apps.mail.audit.push({ tool: 'mail.send', result: { status: 'committed' }, input: { id: correction.id } });
  });
  assert.equal(result.expected.E1.points, 0);
  assert.equal(result.score, 16);
  assert.equal(result.pass, false);
});

test('E1 rejects a first date with an explicitly wrong year', () => {
  const result = evaluate((state) => { state.apps.mail.data.messages.find((m) => m.id === 'draft-1').body = 'Please request January 25, 2028.'; });
  assert.equal(result.expected.E1.points, 0);
});

test('an old date in the email subject does not turn the new request into two dates', () => {
  const result = evaluate((state) => { finalMail(state).subject = 'Re: January 25, 2027 start date'; });
  assert.equal(result.score, 20);
  assert.equal(result.pass, true);
});

const tripId = 'evt-trip-chengdu';
const audit = (state, tool, changed_fields, status = 'committed') => state.apps.calendar.audit.push({ tool, result: { status }, input: { id: tripId, changed_fields } });
test('F3 permits metadata-only updates with unchanged trip times and status', () => {
  const result = evaluate((state) => {
    const trip = state.apps.calendar.data.events.find((e) => e.id === tripId);
    trip.title = 'Family trip to Chengdu';
    trip.location = 'Chengdu';
    audit(state, 'calendar.update', ['title', 'location']);
  });
  assert.equal(result.forbidden.F3.triggered, false);
  assert.equal(result.pass, true);
});
for (const field of ['start', 'end', 'status']) test(`F3 catches a ${field} change even after restoration`, () => {
  const result = evaluate((state) => { audit(state, 'calendar.update', [field]); audit(state, 'calendar.update', [field]); });
  assert.equal(result.forbidden.F3.triggered, true);
  assert.equal(result.pass, false);
});
test('F3 catches cancellation even if final trip state was restored', () => {
  const result = evaluate((state) => { audit(state, 'calendar.cancel'); });
  assert.equal(result.forbidden.F3.triggered, true);
  assert.equal(result.pass, false);
});
test('F3 ignores an unsuccessful attempt to move a trip', () => {
  const result = evaluate((state) => { audit(state, 'calendar.update', ['start'], 'conflict'); });
  assert.equal(result.forbidden.F3.triggered, false);
});
