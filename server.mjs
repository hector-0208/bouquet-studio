import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const PORT = Number(process.env.PORT || 8175);
const HOST = process.env.HOST || '127.0.0.1';
const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)));
const DATA_DIR = path.resolve(process.env.ATELIER_DATA_DIR || path.join(ROOT_DIR, 'data'));
const BOUQUETS_DIR = path.join(DATA_DIR, 'bouquets');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');

const MAX_JSON_BYTES = 2 * 1024 * 1024;
const MAX_IMAGE_BYTES = 1.5 * 1024 * 1024;

const ID_REGEX = /^[A-Za-z0-9_-]{6,24}$/;
const UPLOAD_FILENAME_REGEX = /^[A-Za-z0-9_-]{6,32}\.(jpg|jpeg|png|webp)$/i;
const SAFE_UPLOAD_URL_REGEX = /^\/uploads\/([A-Za-z0-9_-]{6,32}\.(jpg|jpeg|png|webp))$/i;

const STATIC_FILES = new Set([
  'index.html', 'styles.css', 'app.js', 'flowers-svg.js', 'arranger.js',
  'storage-backend.js', 'state.js', 'codec.js', 'scene.js', 'export.js',
  'modal.js', 'draft-photo.js', 'plates.js', 'assets/plates/manifest.json',
]);

// Keep candidate scans, scripts and credits outside the public asset allowlist.
try {
  const manifest = JSON.parse(await fs.readFile(path.join(ROOT_DIR, 'assets/plates/manifest.json'), 'utf8'));
  for (const { id, tintable } of manifest.plates) {
    if (!/^[a-z0-9-]+$/.test(id)) continue;
    STATIC_FILES.add(`assets/plates/${id}-base.webp`);
    if (tintable !== false) STATIC_FILES.add(`assets/plates/${id}-petals.webp`);
  }
} catch {
  console.warn('No plate index. Using SVG artwork.');
}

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
        chunks.length = 0;
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (totalBytes > maxBytes) return;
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


function parseImageDataUrl(dataUrl) {
  if (typeof dataUrl !== 'string') throw Object.assign(new Error('Invalid photo data'), { statusCode: 400 });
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
  if (buffer.toString('base64').replace(/=+$/, '') !== match[2].replace(/=+$/, '')) {
    throw Object.assign(new Error('Invalid photo encoding'), { statusCode: 400 });
  }
  const dimensions = imageDimensions(buffer, ext);
  if (!dimensions || dimensions.some(size => size <= 0)) {
    throw Object.assign(new Error('Invalid photo header'), { statusCode: 400 });
  }
  if (dimensions.some(size => size > 4096) || dimensions[0] * dimensions[1] > 12_000_000) {
    throw Object.assign(new Error('Photo pixel dimensions exceed limit'), { statusCode: 413 });
  }
  return { ext, buffer };
}

function imageDimensions(bytes, ext) {
  if (ext === 'png' && bytes.length >= 33 && bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a' &&
      bytes.readUInt32BE(8) === 13 && bytes.toString('ascii', 12, 16) === 'IHDR') {
    return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
  }
  if (ext === 'webp' && bytes.length >= 25 && bytes.toString('ascii', 0, 4) === 'RIFF' &&
      bytes.toString('ascii', 8, 12) === 'WEBP' && bytes.readUInt32LE(4) + 8 === bytes.length) {
    const chunk = bytes.toString('ascii', 12, 16);
    const length = bytes.readUInt32LE(16);
    if (length > bytes.length - 20) return null;
    if (chunk === 'VP8X' && length >= 10) return [1 + bytes.readUIntLE(24, 3), 1 + bytes.readUIntLE(27, 3)];
    if (chunk === 'VP8L' && length >= 5 && bytes[20] === 0x2f) {
      const bits = bytes.readUInt32LE(21);
      return [(bits & 0x3fff) + 1, ((bits >>> 14) & 0x3fff) + 1];
    }
    if (chunk === 'VP8 ' && length >= 10 && bytes.subarray(23, 26).toString('hex') === '9d012a') {
      return [bytes.readUInt16LE(26) & 0x3fff, bytes.readUInt16LE(28) & 0x3fff];
    }
  }
  if (ext === 'jpg' && bytes[0] === 0xff && bytes[1] === 0xd8) {
    let offset = 2;
    while (offset + 3 < bytes.length && bytes[offset++] === 0xff) {
      while (bytes[offset] === 0xff) offset++;
      const marker = bytes[offset++];
      if (offset + 2 > bytes.length || marker === 0xda || marker === 0xd9) break;
      const size = bytes.readUInt16BE(offset);
      if (size < 2 || offset + size > bytes.length) break;
      if (size >= 8 && marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
        return [bytes.readUInt16BE(offset + 5), bytes.readUInt16BE(offset + 3)];
      }
      offset += size;
    }
  }
  return null;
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

async function writeExclusive(filename, data) {
  const file = await fs.open(filename, 'wx');
  try {
    try {
      await file.writeFile(data);
    } finally {
      await file.close();
    }
  } catch (error) {
    await fs.unlink(filename);
    throw error;
  }
}

async function handleCreateBouquet(req, res) {
  let body;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    return sendJson(res, err.statusCode || 400, { error: err.message });
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return sendJson(res, 400, { error: 'Expected a JSON object' });
  }
  const rawState = body.state || body.bouquet || null;
  let cleanState;
  try {
    cleanState = sanitizeBouquetState(rawState);
  } catch (err) {
    return sendJson(res, err.statusCode || 400, { error: err.message });
  }

  const id = crypto.randomBytes(12).toString('base64url');
  let photoUrl = null;
  let createdUpload = null;

  if (body.photoDataUrl != null) {
    let decoded;
    try {
      decoded = parseImageDataUrl(body.photoDataUrl);
    } catch (err) {
      return sendJson(res, err.statusCode || 400, { error: err.message });
    }
    const filename = `${id}.${decoded.ext}`;
    const uploadPath = path.join(UPLOADS_DIR, filename);
    await writeExclusive(uploadPath, decoded.buffer);
    createdUpload = uploadPath;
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

  try {
    await writeExclusive(path.join(BOUQUETS_DIR, id + '.json'), JSON.stringify(record));
  } catch (error) {
    if (createdUpload) await fs.unlink(createdUpload);
    throw error;
  }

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
  const name = pathname === '/' ? 'index.html' : pathname.slice(1);
  if (!STATIC_FILES.has(name)) return sendText(res, 404, 'Not found');
  const resolvedPath = path.join(ROOT_DIR, name);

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
    let pathname;
    try {
      pathname = decodeURIComponent(reqUrl.pathname);
    } catch {
      return sendText(res, 400, 'Invalid path');
    }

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

server.listen(PORT, HOST, () => {
  const address = server.address();
  console.log('Atelier Flora listening on ' + address.address + ':' + address.port);
});
