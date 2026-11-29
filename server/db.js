import fs from 'node:fs';
import path from 'node:path';

const DATA_DIR = process.env.DATA_DIR || path.join(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'novaplay.json');

const blank = () => ({
  users: [],
  resets: {},
  states: {},
});

let cache = null;

export function getDb() {
  if (cache) return cache;
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    cache = { ...blank(), ...JSON.parse(fs.readFileSync(DB_FILE, 'utf8')) };
  } catch {
    cache = blank();
  }
  return cache;
}

/** Persist the in-memory database atomically (tmp file + rename). */
export function commit() {
  const data = JSON.stringify(getDb(), null, 2);
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = `${DB_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, data);
  fs.renameSync(tmp, DB_FILE);
}

export function blankState() {
  return {
    history: [],
    continueWatching: [],
    watchlist: [],
    playlists: [],
    settings: {},
    notifications: [],
    privateFolders: [],
    downloads: [],
  };
}

export function stateFor(userId) {
  const db = getDb();
  if (!db.states[userId]) db.states[userId] = blankState();
  const s = db.states[userId];
  for (const key of Object.keys(blankState())) {
    if (s[key] === undefined) s[key] = blankState()[key];
  }
  return s;
}

export function publicUser(user) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    hue: user.hue,
    kids: !!user.kids,
    hasPin: !!user.pin,
    createdAt: user.createdAt,
  };
}
