import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '1mb' }));

// Load optional firebase-applet-config.json if present
let appletFirebaseConfig = null;
const appletConfigPath = path.join(__dirname, 'firebase-applet-config.json');
if (fs.existsSync(appletConfigPath)) {
  try {
    appletFirebaseConfig = JSON.parse(fs.readFileSync(appletConfigPath, 'utf-8'));
  } catch {
    appletFirebaseConfig = null;
  }
}

function getFirebaseConfig() {
  if (appletFirebaseConfig && appletFirebaseConfig.apiKey && appletFirebaseConfig.databaseURL) {
    return appletFirebaseConfig;
  }
  const apiKey = process.env.FIREBASE_API_KEY;
  const databaseURL = process.env.FIREBASE_DATABASE_URL;
  if (!apiKey || !databaseURL) {
    return null;
  }
  return {
    apiKey,
    authDomain: process.env.FIREBASE_AUTH_DOMAIN || '',
    databaseURL,
    projectId: process.env.FIREBASE_PROJECT_ID || '',
    storageBucket: process.env.FIREBASE_STORAGE_BUCKET || '',
    messagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID || '',
    appId: process.env.FIREBASE_APP_ID || '',
    measurementId: process.env.FIREBASE_MEASUREMENT_ID || '',
  };
}

app.get('/api/firebase-config', (_req, res) => {
  const config = getFirebaseConfig();
  if (config) {
    return res.json({ configured: true, config });
  }
  return res.json({ configured: false });
});

// --- In-memory Realtime Database fallback when Firebase env vars are not configured ---
const rtdbState = {};
let rtdbVersion = 0;
let pushCounter = 0;
const sseClients = new Set();

function normalizePath(p) {
  return String(p || '')
    .split('/')
    .map((s) => s.trim())
    .filter(Boolean);
}

function resolveServerValues(val) {
  if (val === null || val === undefined) return val;
  if (typeof val === 'object') {
    if (val['.sv'] === 'timestamp') {
      return Date.now();
    }
    if (Array.isArray(val)) {
      return val.map(resolveServerValues);
    }
    const out = {};
    for (const [k, v] of Object.entries(val)) {
      if (v !== undefined) {
        out[k] = resolveServerValues(v);
      }
    }
    return out;
  }
  return val;
}

function getAtPath(segments) {
  let cur = rtdbState;
  for (const seg of segments) {
    if (cur === null || cur === undefined || typeof cur !== 'object') {
      return undefined;
    }
    cur = cur[seg];
  }
  return cur === undefined ? undefined : structuredClone(cur);
}

function setAtPath(segments, rawValue) {
  const value = resolveServerValues(rawValue);
  if (segments.length === 0) return;
  let cur = rtdbState;
  for (let i = 0; i < segments.length - 1; i++) {
    const seg = segments[i];
    if (cur[seg] === null || cur[seg] === undefined || typeof cur[seg] !== 'object') {
      if (value === null || value === undefined) return;
      cur[seg] = {};
    }
    cur = cur[seg];
  }
  const last = segments[segments.length - 1];
  if (value === null || value === undefined) {
    delete cur[last];
  } else {
    cur[last] = value;
  }
}

function updateAtPath(baseSegments, updates) {
  if (!updates || typeof updates !== 'object') return;
  for (const [relKey, val] of Object.entries(updates)) {
    const relSegments = normalizePath(relKey);
    setAtPath([...baseSegments, ...relSegments], val);
  }
}

function notifySubscribers(changedPathStr) {
  rtdbVersion++;
  for (const client of sseClients) {
    const relevant =
      changedPathStr === client.path ||
      changedPathStr.startsWith(client.path + '/') ||
      client.path.startsWith(changedPathStr + '/') ||
      client.path === '';
    if (relevant) {
      const val = getAtPath(client.segments);
      const payload = JSON.stringify({
        exists: val !== undefined && val !== null,
        val: val ?? null,
        version: rtdbVersion,
      });
      client.res.write(`data: ${payload}\n\n`);
    }
  }
}

app.get('/api/rtdb/get', (req, res) => {
  const segments = normalizePath(req.query.path);
  const val = getAtPath(segments);
  res.json({
    exists: val !== undefined && val !== null,
    val: val ?? null,
    version: rtdbVersion,
  });
});

app.post('/api/rtdb/set', (req, res) => {
  const { path: rawPath, value, expectedVersion } = req.body || {};
  if (expectedVersion !== undefined && expectedVersion !== rtdbVersion) {
    return res.status(409).json({ committed: false, version: rtdbVersion });
  }
  const segments = normalizePath(rawPath);
  setAtPath(segments, value);
  const normStr = segments.join('/');
  notifySubscribers(normStr);
  const updated = getAtPath(segments);
  return res.json({ committed: true, val: updated ?? null, version: rtdbVersion });
});

app.post('/api/rtdb/update', (req, res) => {
  const { path: rawPath, updates } = req.body || {};
  const segments = normalizePath(rawPath);
  updateAtPath(segments, updates);
  const normStr = segments.join('/');
  notifySubscribers(normStr);
  return res.json({ ok: true, version: rtdbVersion });
});

app.post('/api/rtdb/push', (req, res) => {
  const { path: rawPath, value } = req.body || {};
  const segments = normalizePath(rawPath);
  const key = `m_${Date.now()}_${++pushCounter}`;
  setAtPath([...segments, key], value);
  const normStr = [...segments, key].join('/');
  notifySubscribers(normStr);
  return res.json({ key, version: rtdbVersion });
});

app.post('/api/rtdb/disconnect', (req, res) => {
  const { path: rawPath, value } = req.body || {};
  const segments = normalizePath(rawPath);
  setAtPath(segments, value ?? null);
  notifySubscribers(segments.join('/'));
  res.json({ ok: true });
});

app.get('/api/rtdb/stream', (req, res) => {
  const segments = normalizePath(req.query.path);
  const normStr = segments.join('/');

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const client = { path: normStr, segments, res };
  sseClients.add(client);

  const initialVal = getAtPath(segments);
  res.write(
    `data: ${JSON.stringify({
      exists: initialVal !== undefined && initialVal !== null,
      val: initialVal ?? null,
      version: rtdbVersion,
    })}\n\n`
  );

  const keepAlive = setInterval(() => {
    res.write(': ping\n\n');
  }, 25000);

  req.on('close', () => {
    clearInterval(keepAlive);
    sseClients.delete(client);
  });
});

app.get('/', (_req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Dots & Boxes Online listening on http://0.0.0.0:${PORT}`);
});
