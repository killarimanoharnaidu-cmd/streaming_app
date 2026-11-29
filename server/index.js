import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

import { getDb, commit, stateFor, publicUser, blankState } from './db.js';
import {
  hashPassword,
  verifyPassword,
  setSessionCookie,
  clearSessionCookie,
  userIdFromRequest,
  rateLimit,
} from './auth.js';
import { CATALOG, findItem, genres, NETWORK_PRESETS } from './catalog.js';
import { artworkSvg, logoSvg } from './art.js';
import { subtitlesVtt } from './subtitles.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const MEDIA = path.join(__dirname, 'media');

const isEmail = (v) => typeof v === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
const str = (v, max = 200) => (typeof v === 'string' ? v.slice(0, max) : '');

const SECTION_LIMITS = {
  history: 200,
  continueWatching: 60,
  watchlist: 500,
  playlists: 100,
  notifications: 100,
  downloads: 100,
  privateFolders: 60,
};

function sanitizeState(patch) {
  const clean = {};
  if (!patch || typeof patch !== 'object') return clean;
  for (const [key, value] of Object.entries(patch)) {
    if (key === 'settings') {
      if (value && typeof value === 'object' && !Array.isArray(value)) {
        const settings = {};
        for (const [k, v] of Object.entries(value)) {
          if (['string', 'number', 'boolean'].includes(typeof v)) settings[str(k, 60)] = typeof v === 'string' ? v.slice(0, 400) : v;
        }
        clean.settings = settings;
      }
      continue;
    }
    const limit = SECTION_LIMITS[key];
    if (!limit || !Array.isArray(value)) continue;
    clean[key] = value
      .filter((entry) => entry && typeof entry === 'object' && !Array.isArray(entry))
      .slice(0, limit)
      .map((entry) => {
        const out = {};
        for (const [k, v] of Object.entries(entry)) {
          if (['string', 'number', 'boolean', 'object'].includes(typeof v) && v !== undefined) {
            out[str(k, 40)] = typeof v === 'string' ? v.slice(0, 600) : v;
          }
        }
        return out;
      });
  }
  return clean;
}

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'picture-in-picture=(self), fullscreen=(self), autoplay=(self)');
    res.setHeader(
      'Content-Security-Policy',
      [
        "default-src 'self'",
        "script-src 'self' 'wasm-unsafe-eval'",
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data: blob:",
        "media-src 'self' blob: data: https:",
        "connect-src 'self' https: blob: data:",
        "font-src 'self' data:",
        "worker-src 'self' blob:",
        "frame-ancestors 'self'",
        "base-uri 'self'",
      ].join('; '),
    );
    next();
  });

  const userFrom = (req) => {
    const uid = userIdFromRequest(req);
    if (!uid) return null;
    return getDb().users.find((u) => u.id === uid) || null;
  };
  const requireAuth = (req, res, next) => {
    const user = userFrom(req);
    if (!user) return res.status(401).json({ error: 'auth_required', message: 'Sign in to continue.' });
    req.user = user;
    return next();
  };

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, app: 'NovaPlay', version: '1.0.0', uptime: Math.round(process.uptime()) });
  });

  // ---------------------------------------------------------------- catalogue
  app.get('/api/catalog', (_req, res) => {
    res.json({
      items: CATALOG,
      genres: genres(),
      streams: NETWORK_PRESETS,
      licensing:
        'All titles are original NovaPlay demo clips or Creative Commons open movies from the Blender Foundation. No commercial copyrighted content is streamed.',
    });
  });

  app.get('/api/catalog/:id', (req, res) => {
    const item = findItem(req.params.id);
    if (!item) return res.status(404).json({ error: 'not_found', message: 'Title not found.' });
    return res.json({ item });
  });

  app.get('/api/art/logo.svg', (_req, res) => {
    res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=604800');
    res.send(logoSvg());
  });

  app.get('/api/art/:file', (req, res) => {
    const file = req.params.file.replace(/\.svg$/i, '');
    const kind = file.endsWith('-backdrop') ? 'backdrop' : 'poster';
    const id = kind === 'backdrop' ? file.slice(0, -'-backdrop'.length) : file;
    const item = findItem(id);
    if (!item) return res.status(404).json({ error: 'not_found' });
    res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=604800');
    return res.send(artworkSvg(item, kind));
  });

  app.get('/api/subtitles/:id/:lang.vtt', (req, res) => {
    const item = findItem(req.params.id);
    if (!item) return res.status(404).json({ error: 'not_found' });
    const duration = item.duration || 60;
    res.setHeader('Content-Type', 'text/vtt; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(subtitlesVtt(req.params.lang, duration, item.title));
  });

  // --------------------------------------------------------------------- auth
  app.post('/api/auth/register', (req, res) => {
    if (!rateLimit(`register:${req.ip}`, 10)) {
      return res.status(429).json({ error: 'rate_limited', message: 'Too many attempts. Try again shortly.' });
    }
    const email = str(req.body?.email, 200).trim().toLowerCase();
    const name = str(req.body?.name, 60).trim();
    const password = str(req.body?.password, 200);
    if (!isEmail(email)) return res.status(400).json({ error: 'invalid_email', message: 'Enter a valid email address.' });
    if (name.length < 2) return res.status(400).json({ error: 'invalid_name', message: 'Enter a display name.' });
    if (password.length < 8) {
      return res.status(400).json({ error: 'weak_password', message: 'Password must be at least 8 characters.' });
    }
    const db = getDb();
    if (db.users.some((u) => u.email === email)) {
      return res.status(409).json({ error: 'email_taken', message: 'An account with this email already exists.' });
    }
    const user = {
      id: crypto.randomUUID(),
      email,
      name,
      hue: Math.floor(Math.random() * 360),
      password: hashPassword(password),
      kids: false,
      createdAt: new Date().toISOString(),
    };
    db.users.push(user);
    db.states[user.id] = blankState();
    stateFor(user.id).notifications.unshift({
      id: crypto.randomUUID(),
      title: 'Welcome to NovaPlay',
      body: 'Your library, watchlist and settings sync to this account.',
      at: new Date().toISOString(),
      read: false,
    });
    commit();
    setSessionCookie(req, res, user.id);
    return res.status(201).json({ user: publicUser(user), state: stateFor(user.id) });
  });

  app.post('/api/auth/login', (req, res) => {
    if (!rateLimit(`login:${req.ip}`, 20)) {
      return res.status(429).json({ error: 'rate_limited', message: 'Too many attempts. Try again shortly.' });
    }
    const email = str(req.body?.email, 200).trim().toLowerCase();
    const password = str(req.body?.password, 200);
    const user = getDb().users.find((u) => u.email === email);
    if (!user || !verifyPassword(password, user.password)) {
      return res.status(401).json({ error: 'invalid_credentials', message: 'Email or password is incorrect.' });
    }
    setSessionCookie(req, res, user.id);
    return res.json({ user: publicUser(user), state: stateFor(user.id) });
  });

  app.post('/api/auth/logout', (req, res) => {
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  app.get('/api/auth/me', (req, res) => {
    const user = userFrom(req);
    if (!user) return res.json({ user: null, state: null });
    return res.json({ user: publicUser(user), state: stateFor(user.id) });
  });

  app.post('/api/auth/forgot', (req, res) => {
    if (!rateLimit(`forgot:${req.ip}`, 10)) {
      return res.status(429).json({ error: 'rate_limited', message: 'Too many attempts. Try again shortly.' });
    }
    const email = str(req.body?.email, 200).trim().toLowerCase();
    const db = getDb();
    const user = db.users.find((u) => u.email === email);
    const response = {
      ok: true,
      emailConfigured: false,
      message: 'If that email has an account, a one-time reset token was created.',
    };
    if (user) {
      const token = crypto.randomBytes(24).toString('hex');
      db.resets[crypto.createHash('sha256').update(token).digest('hex')] = {
        uid: user.id,
        exp: Date.now() + 30 * 60 * 1000,
      };
      commit();
      response.resetToken = token;
      response.expiresInMinutes = 30;
      response.note =
        'No email provider is connected to this deployment, so the one-time token is returned here. Connect an email/SMTP service to deliver reset links by mail.';
    }
    res.json(response);
  });

  app.post('/api/auth/reset', (req, res) => {
    const token = str(req.body?.token, 200);
    const password = str(req.body?.password, 200);
    if (password.length < 8) {
      return res.status(400).json({ error: 'weak_password', message: 'Password must be at least 8 characters.' });
    }
    const db = getDb();
    const key = crypto.createHash('sha256').update(token).digest('hex');
    const entry = db.resets[key];
    if (!entry || entry.exp < Date.now()) {
      return res.status(400).json({ error: 'invalid_token', message: 'This reset token is invalid or expired.' });
    }
    const user = db.users.find((u) => u.id === entry.uid);
    if (!user) return res.status(400).json({ error: 'invalid_token' });
    user.password = hashPassword(password);
    delete db.resets[key];
    commit();
    return res.json({ ok: true, message: 'Password updated. You can sign in now.' });
  });

  app.patch('/api/account', requireAuth, (req, res) => {
    const user = req.user;
    if (typeof req.body?.name === 'string') {
      const name = req.body.name.trim().slice(0, 60);
      if (name.length < 2) return res.status(400).json({ error: 'invalid_name', message: 'Enter a display name.' });
      user.name = name;
    }
    if (typeof req.body?.hue === 'number' && Number.isFinite(req.body.hue)) {
      user.hue = ((Math.round(req.body.hue) % 360) + 360) % 360;
    }
    if (typeof req.body?.kids === 'boolean') user.kids = req.body.kids;
    commit();
    return res.json({ user: publicUser(user) });
  });

  app.post('/api/account/pin', requireAuth, (req, res) => {
    const pin = str(req.body?.pin, 12);
    if (!/^\d{4,8}$/.test(pin)) return res.status(400).json({ error: 'invalid_pin', message: 'PIN must be 4 to 8 digits.' });
    req.user.pin = hashPassword(pin);
    commit();
    res.json({ ok: true, hasPin: true });
  });

  app.delete('/api/account/pin', requireAuth, (req, res) => {
    delete req.user.pin;
    commit();
    res.json({ ok: true, hasPin: false });
  });

  app.post('/api/account/pin/verify', requireAuth, (req, res) => {
    if (!rateLimit(`pin:${req.user.id}`, 15)) {
      return res.status(429).json({ error: 'rate_limited', message: 'Too many attempts. Try again shortly.' });
    }
    const pin = str(req.body?.pin, 12);
    const ok = !!req.user.pin && verifyPassword(pin, req.user.pin);
    res.json({ ok });
  });

  app.delete('/api/account', requireAuth, (req, res) => {
    const db = getDb();
    db.users = db.users.filter((u) => u.id !== req.user.id);
    delete db.states[req.user.id];
    commit();
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  // -------------------------------------------------------------------- state
  app.get('/api/state', requireAuth, (req, res) => {
    res.json({ state: stateFor(req.user.id) });
  });

  app.post('/api/state', requireAuth, (req, res) => {
    const patch = sanitizeState(req.body?.patch ?? req.body);
    const state = stateFor(req.user.id);
    Object.assign(state, patch);
    commit();
    res.json({ state });
  });

  app.post('/api/progress', requireAuth, (req, res) => {
    const itemId = str(req.body?.itemId, 80);
    const episodeId = str(req.body?.episodeId, 40) || null;
    const position = Number(req.body?.position) || 0;
    const duration = Number(req.body?.duration) || 0;
    const item = findItem(itemId);
    if (!item) return res.status(404).json({ error: 'not_found' });
    const state = stateFor(req.user.id);
    const at = new Date().toISOString();
    const key = `${itemId}:${episodeId || ''}`;
    const entry = {
      itemId,
      episodeId,
      position: Math.max(0, Math.round(position * 10) / 10),
      duration: Math.max(0, Math.round(duration)),
      at,
    };
    state.continueWatching = [entry, ...state.continueWatching.filter((e) => `${e.itemId}:${e.episodeId || ''}` !== key)].slice(0, 40);
    state.history = [entry, ...state.history.filter((e) => `${e.itemId}:${e.episodeId || ''}` !== key)].slice(0, 200);
    if (position < 5) {
      state.continueWatching = state.continueWatching.filter((e) => `${e.itemId}:${e.episodeId || ''}` !== key);
    }
    commit();
    res.json({ ok: true, continueWatching: state.continueWatching, history: state.history });
  });

  app.post('/api/progress/remove', requireAuth, (req, res) => {
    const itemId = str(req.body?.itemId, 80);
    const episodeId = str(req.body?.episodeId, 40) || null;
    const state = stateFor(req.user.id);
    const key = `${itemId}:${episodeId || ''}`;
    state.continueWatching = state.continueWatching.filter((e) => `${e.itemId}:${e.episodeId || ''}` !== key);
    commit();
    res.json({ continueWatching: state.continueWatching });
  });

  app.post('/api/notifications/read', requireAuth, (req, res) => {
    const state = stateFor(req.user.id);
    state.notifications = state.notifications.map((n) => ({ ...n, read: true }));
    commit();
    res.json({ notifications: state.notifications });
  });

  // ------------------------------------------------------------------- static
  if (fs.existsSync(MEDIA)) {
    app.use('/media', express.static(MEDIA, { maxAge: '7d', fallthrough: true }));
  }

  if (fs.existsSync(DIST)) {
    app.use(express.static(DIST, { maxAge: '1h', index: false }));
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api') || req.path.startsWith('/media')) return next();
      return res.sendFile(path.join(DIST, 'index.html'));
    });
  }

  app.use((req, res) => {
    res.status(404).json({ error: 'not_found', message: `No route for ${req.method} ${req.path}` });
  });

  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    console.error('[novaplay] request failed:', err?.message || err);
    if (res.headersSent) return;
    res.status(500).json({ error: 'server_error', message: 'Something went wrong on the server.' });
  });

  return app;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const port = Number(process.env.PORT) || 3000;
  createApp().listen(port, '0.0.0.0', () => {
    console.log(`[novaplay] listening on 0.0.0.0:${port}`);
  });
}
