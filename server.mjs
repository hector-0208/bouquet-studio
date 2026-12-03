import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const PORT = Number(process.env.PORT || 8175);
const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)));
const DATA_DIR = path.join(ROOT_DIR, 'data');
const BOUQUETS_DIR = path.join(DATA_DIR, 'bouquets');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');

const MAX_JSON_BYTES = 2 * 1024 * 1024;
const MAX_IMAGE_BYTES = 1.5 * 1024 * 1024;

const ID_REGEX = /^[A-Za-z0-9_-]{6,24}$/;
const UPLOAD_FILENAME_REGEX = /^[A-Za-z0-9_-]{6,32}\.(jpg|jpeg|png|webp)$/i;
const SAFE_UPLOAD_URL_REGEX = /^\/uploads\/([A-Za-z0-9_-]{6,32}\.(jpg|jpeg|png|webp))$/i;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.json': 'application/json; charset=utf-8',
  '.ico': 'image/x-icon',
};

const DATA_URL_EXT_MAP = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

async function ensureDataDirectories() {
  await fs.mkdir(BOUQUETS_DIR, { recursive: true });
  await fs.mkdir(UPLOADS_DIR, { recursive: true });
}

function sendJson(res, statusCode, payload, extraHeaders = {}) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...extraHeaders,
  });
  res.end(body);
}

function sendText(res, statusCode, message) {
  res.writeHead(statusCode, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(message);
}

async function readJsonBody(req, maxBytes = MAX_JSON_BYTES) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let totalBytes = 0;

    req.on('data', (chunk) => {
      totalBytes += chunk.length;
      if (totalBytes > maxBytes) {
        reject(Object.assign(new Error('Payload too large'), { statusCode: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        const parsed = JSON.parse(raw || '{}');
        resolve(parsed);
      } catch {
        reject(Object.assign(new Error('Invalid JSON body'), { statusCode: 400 }));
      }
    });

    req.on('error', (err) => {
      reject(Object.assign(err, { statusCode: 400 }));
    });
  });
}

async function generateUniqueId() {
  for (let attempt = 0; attempt < 8; attempt++) {
    const candidate = crypto.randomBytes(6).toString('base64url').slice(0, 8);
    if (!ID_REGEX.test(candidate)) continue;
    try {
      await fs.access(path.join(BOUQUETS_DIR, `${candidate}.json`));
    } catch {
      return candidate;
    }
  }
  return crypto.randomBytes(8).toString('base64url').slice(0, 10);
}

function parseImageDataUrl(dataUrl) {
  if (typeof dataUrl !== 'string') return null;
  const match = dataUrl.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/i);
  if (!match) {
    throw Object.assign(new Error('Unsupported photo format'), { statusCode: 400 });
  }
  const mime = match[1].toLowerCase();
  const ext = DATA_URL_EXT_MAP[mime];
  if (!ext) {
    throw Object.assign(new Error('Unsupported photo MIME type'), { statusCode: 400 });
  }
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length === 0 || buffer.length > MAX_IMAGE_BYTES) {
    throw Object.assign(new Error('Photo exceeds size limit'), { statusCode: 413 });
  }
  return { ext, buffer };
}

function sanitizeBouquetState(rawState) {
  if (!rawState || typeof rawState !== 'object' || Array.isArray(rawState)) {
    throw Object.assign(new Error('Invalid bouquet state'), { statusCode: 400 });
  }
  const cloned = structuredClone(rawState);
  if (cloned.polaroid && typeof cloned.polaroid === 'object') {
    delete cloned.polaroid.photoDataUrl;
  }
  return cloned;
}

async function handleCreateBouquet(req, res) {
  let body;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    return sendJson(res, err.statusCode || 400, { error: err.message });
  }

  const rawState = body.state || body.bouquet || null;
  let cleanState;
  try {
    cleanState = sanitizeBouquetState(rawState);
  } catch (err) {
    return sendJson(res, err.statusCode || 400, { error: err.message });
  }

  const id = await generateUniqueId();
  let photoUrl = null;

  if (body.photoDataUrl) {
    let decoded;
    try {
      decoded = parseImageDataUrl(body.photoDataUrl);
    } catch (err) {
      return sendJson(res, err.statusCode || 400, { error: err.message });
    }
    const filename = `${id}.${decoded.ext}`;
    await fs.writeFile(path.join(UPLOADS_DIR, filename), decoded.buffer);
    photoUrl = `/uploads/${filename}`;
  } else if (typeof body.photoUrl === 'string' && SAFE_UPLOAD_URL_REGEX.test(body.photoUrl)) {
    const existingMatch = body.photoUrl.match(SAFE_UPLOAD_URL_REGEX);
    if (existingMatch) {
      const existingPath = path.join(UPLOADS_DIR, existingMatch[1]);
      try {
        await fs.access(existingPath);
        photoUrl = `/uploads/${existingMatch[1]}`;
      } catch {
        photoUrl = null;
      }
    }
  }

  if (cleanState.polaroid && typeof cleanState.polaroid === 'object') {
    cleanState.polaroid.photoUrl = photoUrl || null;
  }

  const record = {
    id,
    createdAt: new Date().toISOString(),
    photoUrl,
    state: cleanState,
  };

  await fs.writeFile(
    path.join(BOUQUETS_DIR, `${id}.json`),
    JSON.stringify(record, null, 2),
    'utf8'
  );

  return sendJson(res, 201, {
    id,
    photoUrl,
    createdAt: record.createdAt,
  });
}

async function handleGetBouquet(res, rawId) {
  if (!ID_REGEX.test(rawId)) {
    return sendJson(res, 400, { error: 'Invalid bouquet ID' });
  }
  const filePath = path.join(BOUQUETS_DIR, `${rawId}.json`);
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    return sendJson(res, 200, parsed);
  } catch (err) {
    if (err.code === 'ENOENT') {
      return sendJson(res, 404, { error: 'Bouquet not found' });
    }
    return sendJson(res, 500, { error: 'Failed to load bouquet' });
  }
}

async function handleGetUpload(res, rawFilename) {
  if (!UPLOAD_FILENAME_REGEX.test(rawFilename)) {
    return sendText(res, 400, 'Invalid filename');
  }
  const filePath = path.join(UPLOADS_DIR, rawFilename);
  try {
    const data = await fs.readFile(filePath);
    const ext = path.extname(rawFilename).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    });
    return res.end(data);
  } catch (err) {
    if (err.code === 'ENOENT') {
      return sendText(res, 404, 'Not found');
    }
    return sendText(res, 500, 'Server error');
  }
}

async function handleStaticFile(req, res, pathname) {
  const normalizedRel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  if (!normalizedRel) {
    return sendText(res, 404, 'Not found');
  }

  // Block hidden dotfiles (.git, .env, .agents) and direct raw access to data/ or server.mjs
  const firstSegment = normalizedRel.split('/')[0];
  if (
    normalizedRel.startsWith('.') ||
    firstSegment === 'data' ||
    firstSegment.startsWith('.') ||
    normalizedRel === 'server.mjs'
  ) {
    return sendText(res, 403, 'Forbidden');
  }

  const resolvedPath = path.resolve(ROOT_DIR, normalizedRel);
  if (!resolvedPath.startsWith(ROOT_DIR + path.sep) && resolvedPath !== ROOT_DIR) {
    return sendText(res, 403, 'Forbidden');
  }

  try {
    const stat = await fs.stat(resolvedPath);
    if (!stat.isFile()) {
      return sendText(res, 404, 'Not found');
    }
    const ext = path.extname(resolvedPath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    });
    if (req.method === 'HEAD') {
      return res.end();
    }
    const data = await fs.readFile(resolvedPath);
    return res.end(data);
  } catch {
    return sendText(res, 404, 'Not found');
  }
}

await ensureDataDirectories();

const server = http.createServer(async (req, res) => {
  try {
    const reqUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = decodeURIComponent(reqUrl.pathname);

    if (req.method === 'POST' && pathname === '/api/bouquets') {
      return await handleCreateBouquet(req, res);
    }

    if (req.method === 'GET' && pathname.startsWith('/api/bouquets/')) {
      const id = pathname.slice('/api/bouquets/'.length);
      return await handleGetBouquet(res, id);
    }

    if ((req.method === 'GET' || req.method === 'HEAD') && pathname.startsWith('/uploads/')) {
      const filename = pathname.slice('/uploads/'.length);
      return await handleGetUpload(res, filename);
    }

    if (req.method === 'GET' || req.method === 'HEAD') {
      return await handleStaticFile(req, res, pathname);
    }

    return sendText(res, 405, 'Method not allowed');
  } catch (err) {
    console.error('[server.mjs] Request error:', err);
    if (!res.headersSent) {
      return sendText(res, 500, 'Internal server error');
    }
    res.end();
  }
});

server.listen(PORT, () => {
  console.log(`Atelier Flora studio & keepsake backend listening on http://localhost:${PORT}/`);
});
