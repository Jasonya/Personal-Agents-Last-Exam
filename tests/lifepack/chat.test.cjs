'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const readline = require('node:readline');
const { spawn } = require('node:child_process');

const image = path.resolve(__dirname, '../../scripts/lifepack/image');

function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-chat-test-'));
  const state = path.join(dir, 'state');
  const task = path.join(dir, 'task');
  fs.mkdirSync(state);
  fs.mkdirSync(path.join(task, 'private/steps'), { recursive: true });
  const conversation = path.join(state, 'conversation.json');
  fs.writeFileSync(conversation, JSON.stringify({
    session: { id: 's1', at: '2026-11-16T09:00:00-08:00', opened: ['s1'], used: {}, replies: [{ id: 'once', match: { question: true }, text: 'Yes.', max_uses: 1 }] },
    chat: { messages: [] },
  }));
  fs.writeFileSync(path.join(task, 'private/task.json'), JSON.stringify({ task_id: 'test', apps: [] }));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return { dir, state, task, conversation, env: { ...process.env, PALE_STATE_DIR: state, PALE_TASK_DIR: task } };
}

function client(t, f) {
  const child = spawn(process.execPath, [path.join(image, 'chat-server.cjs')], { env: f.env, stdio: ['pipe', 'pipe', 'pipe'] });
  let id = 0;
  const pending = new Map();
  let stderr = '';
  child.stderr.on('data', (chunk) => { stderr += chunk; });
  readline.createInterface({ input: child.stdout }).on('line', (line) => {
    const message = JSON.parse(line);
    const waiter = pending.get(message.id);
    if (waiter) { pending.delete(message.id); waiter.resolve(message.result.structuredContent); }
  });
  const closed = new Promise((resolve) => child.on('close', (code) => {
    for (const waiter of pending.values()) waiter.reject(new Error(`chat exited ${code}: ${stderr}`));
    resolve(code);
  }));
  t.after(async () => { if (child.exitCode === null) child.kill(); await closed; });
  return {
    call(name, args = {}) {
      return new Promise((resolve, reject) => {
        const requestId = ++id;
        pending.set(requestId, { resolve, reject });
        child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: requestId, method: 'tools/call', params: { name, arguments: args } }) + '\n');
      });
    },
    async close() { child.stdin.end(); assert.equal(await closed, 0, stderr); },
  };
}

function management(f, command, args = []) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [path.join(image, 'pale-task.cjs'), command, ...args], { env: f.env, stdio: ['ignore', 'pipe', 'pipe'] });
    let output = '';
    child.stdout.on('data', (chunk) => { output += chunk; });
    child.stderr.on('data', (chunk) => { output += chunk; });
    child.on('error', reject);
    child.on('close', (code) => code === 0 ? resolve(output) : reject(new Error(output)));
  });
}

test('multiple chat connections retain every delivered message and consume one reply once', { timeout: 15000 }, async (t) => {
  const f = fixture(t);
  const clients = Array.from({ length: 8 }, () => client(t, f));
  const replies = await Promise.all(clients.flatMap((c, connection) => Array.from({ length: 30 }, (_, n) => c.call('chat.send', { text: `${connection}/${n}?` }))));
  assert.equal(replies.filter((reply) => reply.status === 'delivered').length, 240);
  assert.equal(replies.filter((reply) => reply.reply !== null).length, 1);
  const history = await clients[0].call('chat.history');
  assert.equal(history.messages.filter((message) => message.role === 'assistant').length, 240);
  const saved = JSON.parse(fs.readFileSync(f.conversation, 'utf8'));
  assert.equal(saved.session.used.once, 1);
  assert.equal(saved.chat.messages.length, 241);
  assert.equal(new Set(saved.chat.messages.map((message) => message.id)).size, 241);
  assert.equal(new Set(saved.chat.messages.filter((message) => message.role === 'assistant').map((message) => message.text)).size, 240);
  await Promise.all(clients.map((c) => c.close()));
  const reconnected = client(t, f);
  assert.equal((await reconnected.call('chat.send', { text: 'Reconnected?' })).reply, null);
  assert.equal((await reconnected.call('chat.history')).messages.length, 242);
});

test('session transition and snapshot share the chat lock and preserve delivered messages', { timeout: 15000 }, async (t) => {
  const f = fixture(t);
  const step = { id: 's2', at: '2026-11-17T09:00:00-08:00', opening: 'New session.', events: [], replies: [] };
  const raw = JSON.stringify(step);
  const digest = crypto.createHash('sha256').update(raw).digest('hex');
  const stepFile = path.join(f.dir, 'step.json');
  fs.writeFileSync(stepFile, raw);
  fs.writeFileSync(path.join(f.task, 'private/steps/00-prior'), '');
  fs.writeFileSync(path.join(f.task, `private/steps/01-${digest}`), '');
  const clients = [client(t, f), client(t, f)];
  const snapshot = path.join(f.dir, 'snapshot.json');
  const sends = clients.flatMap((c, connection) => Array.from({ length: 30 }, (_, n) => c.call('chat.send', { text: `transition ${connection}/${n}?` })));
  await Promise.all([management(f, 'session', [stepFile]), management(f, 'snapshot', [snapshot]), ...sends]);
  const current = JSON.parse(fs.readFileSync(f.conversation, 'utf8'));
  assert.equal(current.session.id, 's2');
  assert.equal(current.chat.messages.filter((message) => message.role === 'assistant').length, 60);
  assert.equal(current.chat.messages.filter((message) => message.id === 's2-open').length, 1);
  assert.equal(new Set(current.chat.messages.map((message) => message.id)).size, current.chat.messages.length);
  const captured = JSON.parse(fs.readFileSync(snapshot, 'utf8'));
  assert.equal(captured.chat.messages.some((message) => message.id === 's2-open'), captured.session.id === 's2');
  assert.equal(captured.session.used.once || 0, captured.chat.messages.filter((message) => message.session === captured.session.id && message.rule === 'once').length);
  for (const message of captured.chat.messages) assert.ok(captured.session.opened.includes(message.session));
});

test('a failed send commits neither reply usage nor messages and releases its lock', { timeout: 5000 }, async (t) => {
  const f = fixture(t);
  const initial = JSON.parse(fs.readFileSync(f.conversation, 'utf8'));
  initial.session.replies[0].match = { pattern: '(' };
  fs.writeFileSync(f.conversation, JSON.stringify(initial));
  const c = client(t, f);
  assert.equal((await c.call('chat.send', { text: 'A question?' })).status, 'error');
  assert.deepEqual(JSON.parse(fs.readFileSync(f.conversation, 'utf8')), initial);
  assert.equal((await c.call('chat.history')).messages.length, 0);
  assert.equal(fs.existsSync(path.join(f.state, 'conversation.lock')), false);
});

test('an abandoned writer lock returns an explicit error without changing the conversation', { timeout: 10000 }, async (t) => {
  const f = fixture(t);
  const before = fs.readFileSync(f.conversation, 'utf8');
  fs.mkdirSync(path.join(f.state, 'conversation.lock'));
  const c = client(t, f);
  const result = await c.call('chat.send', { text: 'Cannot commit this.' });
  assert.equal(result.status, 'error');
  assert.match(result.message, /reset the rollout/);
  assert.equal(fs.readFileSync(f.conversation, 'utf8'), before);
  assert.equal(fs.existsSync(path.join(f.state, 'conversation.lock')), true);
});
