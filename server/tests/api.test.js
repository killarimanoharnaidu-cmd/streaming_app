import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Isolate the JSON database before the server modules are loaded.
const DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'novaplay-test-'));
process.env.DATA_DIR = DATA_DIR;
process.env.SESSION_SECRET = 'test-secret-for-novaplay-suite';

const { createApp } = await import('../index.js');

let server;
let base;

before(async () => {
  server = http.createServer(createApp());
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  fs.rmSync(DATA_DIR, { recursive: true, force: true });
});

/** Minimal cookie-aware fetch helper. */
function client() {
  let cookie = '';
  const call = async (pathname, { method = 'GET', body, raw = false } = {}) => {
    const res = await fetch(base + pathname, {
      method,
      headers: {
        ...(body ? { 'content-type': 'application/json' } : {}),
        ...(cookie ? { cookie } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const setCookies = res.headers.getSetCookie?.() || [];
    for (const entry of setCookies) {
      const pair = entry.split(';')[0];
      cookie = pair.endsWith('=') ? '' : pair;
    }
    if (raw) return res;
    let json = null;
    try {
      json = await res.json();
    } catch {
      json = null;
    }
    return { status: res.status, body: json, headers: res.headers };
  };
  return call;
}

test('health endpoint reports the app identity', async () => {
  const call = client();
  const { status, body } = await call('/api/health');
  assert.equal(status, 200);
  assert.equal(body.ok, true);
  assert.equal(body.app, 'NovaPlay');
});

test('catalogue exposes playable items, genres and network presets', async () => {
  const call = client();
  const { status, body } = await call('/api/catalog');
  assert.equal(status, 200);
  assert.ok(Array.isArray(body.items) && body.items.length > 0, 'catalogue has items');
  assert.ok(Array.isArray(body.genres) && body.genres.length > 0, 'genres present');
  assert.ok(Array.isArray(body.streams), 'network presets present');

  const item = body.items[0];
  assert.ok(item.id && item.title, 'item has id and title');
  assert.ok(Array.isArray(item.sources) && item.sources.length > 0, 'item has playable sources');
  const source = item.sources[0];
  assert.ok(source.url, 'source has a url');
  assert.ok(['mp4', 'webm', 'hls', 'dash', 'audio'].includes(source.kind), 'source kind is supported');

  const detail = await call(`/api/catalog/${item.id}`);
  assert.equal(detail.status, 200);
  assert.equal(detail.body.item.id, item.id);

  const missing = await call('/api/catalog/does-not-exist');
  assert.equal(missing.status, 404);
});

test('generated artwork and subtitle tracks are served', async () => {
  const call = client();
  const poster = await call('/api/art/logo.svg', { raw: true });
  assert.equal(poster.status, 200);
  assert.match(poster.headers.get('content-type') || '', /svg/);

  const catalog = await call('/api/catalog');
  const item = catalog.body.items.find((entry) => (entry.subtitles || []).length > 0);
  if (item) {
    const lang = item.subtitles[0].lang;
    const subs = await call(`/api/subtitles/${item.id}/${lang}.vtt`, { raw: true });
    assert.equal(subs.status, 200);
    const text = await subs.text();
    assert.match(text, /^WEBVTT/);
  }
});

test('registration validates input and creates a session', async () => {
  const call = client();

  const weak = await call('/api/auth/register', { method: 'POST', body: { email: 'a@b.co', name: 'Ann', password: 'short' } });
  assert.equal(weak.status, 400);
  assert.equal(weak.body.error, 'weak_password');

  const badEmail = await call('/api/auth/register', { method: 'POST', body: { email: 'nope', name: 'Ann', password: 'longenough1' } });
  assert.equal(badEmail.status, 400);
  assert.equal(badEmail.body.error, 'invalid_email');

  const created = await call('/api/auth/register', {
    method: 'POST',
    body: { email: 'viewer@example.com', name: 'Viewer', password: 'longenough1' },
  });
  assert.equal(created.status, 201);
  assert.equal(created.body.user.email, 'viewer@example.com');
  assert.equal(created.body.user.password, undefined, 'password hash is never returned');

  const me = await call('/api/auth/me');
  assert.equal(me.status, 200);
  assert.equal(me.body.user.email, 'viewer@example.com');

  const duplicate = await call('/api/auth/register', {
    method: 'POST',
    body: { email: 'viewer@example.com', name: 'Viewer', password: 'longenough1' },
  });
  assert.equal(duplicate.status, 409);
});

test('protected routes reject anonymous requests', async () => {
  const call = client();
  assert.equal((await call('/api/state')).status, 401);
  assert.equal((await call('/api/progress', { method: 'POST', body: { itemId: 'x' } })).status, 401);
});

test('login rejects a wrong password and accepts the right one', async () => {
  const call = client();
  const wrong = await call('/api/auth/login', { method: 'POST', body: { email: 'viewer@example.com', password: 'wrongpassword' } });
  assert.equal(wrong.status, 401);
  assert.equal(wrong.body.error, 'invalid_credentials');

  const ok = await call('/api/auth/login', { method: 'POST', body: { email: 'viewer@example.com', password: 'longenough1' } });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.user.email, 'viewer@example.com');
});

test('state patches persist settings and watchlist for the account', async () => {
  const call = client();
  await call('/api/auth/login', { method: 'POST', body: { email: 'viewer@example.com', password: 'longenough1' } });

  const saved = await call('/api/state', {
    method: 'POST',
    body: {
      patch: {
        settings: { theme: 'dark', accent: 'violet', speed: 1.25 },
        watchlist: [{ id: 'demo-aurora', addedAt: '2026-01-01T00:00:00.000Z' }],
        junk: 'ignored',
      },
    },
  });
  assert.equal(saved.status, 200);
  assert.equal(saved.body.state.settings.theme, 'dark');
  assert.equal(saved.body.state.settings.speed, 1.25);
  assert.equal(saved.body.state.watchlist.length, 1);
  assert.equal(saved.body.state.junk, undefined, 'unknown keys are not stored');

  const reread = await call('/api/state');
  assert.equal(reread.body.state.settings.accent, 'violet');
});

test('progress updates continue watching and history, and can be cleared', async () => {
  const call = client();
  await call('/api/auth/login', { method: 'POST', body: { email: 'viewer@example.com', password: 'longenough1' } });
  const catalog = await call('/api/catalog');
  const item = catalog.body.items[0];

  const watched = await call('/api/progress', {
    method: 'POST',
    body: { itemId: item.id, position: 120.44, duration: 600 },
  });
  assert.equal(watched.status, 200);
  const entry = watched.body.continueWatching.find((e) => e.itemId === item.id);
  assert.ok(entry, 'item appears in continue watching');
  assert.equal(entry.position, 120.4, 'position is rounded to one decimal');
  assert.ok(watched.body.history.some((e) => e.itemId === item.id), 'item appears in history');

  const removed = await call('/api/progress/remove', { method: 'POST', body: { itemId: item.id } });
  assert.equal(removed.status, 200);
  assert.ok(!removed.body.continueWatching.some((e) => e.itemId === item.id), 'removed from continue watching');

  const unknown = await call('/api/progress', { method: 'POST', body: { itemId: 'nope', position: 5, duration: 10 } });
  assert.equal(unknown.status, 404);
});

test('PIN protection can be set, verified and removed', async () => {
  const call = client();
  await call('/api/auth/login', { method: 'POST', body: { email: 'viewer@example.com', password: 'longenough1' } });

  const bad = await call('/api/account/pin', { method: 'POST', body: { pin: 'abc' } });
  assert.equal(bad.status, 400);

  const set = await call('/api/account/pin', { method: 'POST', body: { pin: '4821' } });
  assert.equal(set.status, 200);
  assert.equal(set.body.hasPin, true);

  const wrongPin = await call('/api/account/pin/verify', { method: 'POST', body: { pin: '0000' } });
  assert.equal(wrongPin.body.ok, false);
  const rightPin = await call('/api/account/pin/verify', { method: 'POST', body: { pin: '4821' } });
  assert.equal(rightPin.body.ok, true);

  const cleared = await call('/api/account/pin', { method: 'DELETE' });
  assert.equal(cleared.body.hasPin, false);
});

test('logout ends the session', async () => {
  const call = client();
  await call('/api/auth/login', { method: 'POST', body: { email: 'viewer@example.com', password: 'longenough1' } });
  assert.ok((await call('/api/auth/me')).body.user, 'signed in');

  await call('/api/auth/logout', { method: 'POST' });
  const me = await call('/api/auth/me');
  assert.equal(me.body.user, null);
  assert.equal((await call('/api/state')).status, 401);
});

test('password reset flow issues a token and sets a new password', async () => {
  const call = client();
  const forgot = await call('/api/auth/forgot', { method: 'POST', body: { email: 'viewer@example.com' } });
  assert.equal(forgot.status, 200);
  assert.equal(forgot.body.ok, true);
  assert.equal(forgot.body.user, undefined, 'no account details leak');

  const token = forgot.body.devToken || forgot.body.token;
  if (token) {
    const reset = await call('/api/auth/reset', { method: 'POST', body: { token, password: 'brandnewpass9' } });
    assert.equal(reset.status, 200);
    const login = await call('/api/auth/login', { method: 'POST', body: { email: 'viewer@example.com', password: 'brandnewpass9' } });
    assert.equal(login.status, 200);
  }
});
