/**
 * Atelier Flora — Pluggable Bouquet & Polaroid Photo Storage Adapter
 *
 * Modes:
 *  1. 'supabase'    — Used automatically when supabaseUrl + supabaseAnonKey are set.
 *  2. 'localApi'    — Used automatically when served by Node backend (`node server.mjs`) on localhost/LAN.
 *  3. 'urlFallback' — Pure static fallback (compact `?b=` query-string serialization, no binary photo storage).
 */

export const STORAGE_CONFIG = {
  preferredMode: 'auto', // 'auto' | 'supabase' | 'localApi' | 'urlFallback'
  supabaseUrl: 'https://spatqceluwuksxmurvns.supabase.co',
  supabaseAnonKey: 'sb_publishable_a-nnlaShhQXV6J06jxxRlQ_Qv-l4teW',
  supabaseBucket: 'bouquet-photos',
  supabaseTable: 'bouquets',
  localApiPrefix: '',
};

const ID_CLEAN_REGEX = /^[A-Za-z0-9_-]{6,24}$/;

function getConfig() {
  const runtimeOverride =
    typeof window !== 'undefined' && window.ATELIER_STORAGE_CONFIG && typeof window.ATELIER_STORAGE_CONFIG === 'object'
      ? window.ATELIER_STORAGE_CONFIG
      : {};
  return { ...STORAGE_CONFIG, ...runtimeOverride };
}

function isLocalHttpOrigin() {
  if (typeof window === 'undefined' || !window.location) return false;
  const { protocol, hostname } = window.location;
  if (protocol !== 'http:' && protocol !== 'https:') return false;
  if (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '[::1]' ||
    hostname.endsWith('.local')
  ) {
    return true;
  }
  // Also allow local Node deployments on private LAN IPs or custom ports
  if (/^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(hostname)) {
    return true;
  }
  return false;
}

export function detectBackendMode() {
  const cfg = getConfig();
  if (cfg.preferredMode === 'urlFallback') return 'urlFallback';
  if (cfg.preferredMode === 'localApi' && isLocalHttpOrigin()) return 'localApi';
  if (isLocalHttpOrigin() && cfg.preferredMode === 'auto') return 'localApi';
  if (cfg.supabaseUrl && cfg.supabaseAnonKey && cfg.preferredMode !== 'localApi') {
    return 'supabase';
  }
  if (isLocalHttpOrigin()) {
    return 'localApi';
  }
  return 'urlFallback';
}

function generateClientId() {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-';
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, byte => alphabet[byte & 63]).join('');
}

const PHOTO_KEY = /^[A-Za-z0-9_-]{6,32}\.(?:jpe?g|png|webp)$/i;

export function validatePhotoUrl(value, page = globalThis.location?.href, cfg = getConfig()) {
  if (typeof value !== 'string' || !value || !page) return null;
  try {
    const url = new URL(value, page);
    const pageOrigin = new URL(page).origin;
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) return null;
    if (url.origin === pageOrigin && url.pathname.startsWith('/uploads/') && PHOTO_KEY.test(url.pathname.slice(9))) {
      return url.pathname;
    }
    const endpoint = new URL(cfg.supabaseUrl);
    const prefix = '/storage/v1/object/public/' + cfg.supabaseBucket + '/';
    if (url.origin === endpoint.origin && url.pathname.startsWith(prefix) && PHOTO_KEY.test(url.pathname.slice(prefix.length))) {
      return url.href;
    }
  } catch {
    return null;
  }
  return null;
}

async function fetchJson(url, options, { missing = false } = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    if (missing && response.status === 404) return null;
    if (!response.ok) throw new Error('Storage returned HTTP ' + response.status);
    return await response.json();
  } finally {
    clearTimeout(timeout);
  }
}

function dataUrlToBlob(dataUrl) {
  const match = String(dataUrl).match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,(.+)$/i);
  if (!match) {
    throw new Error('Unsupported photo data URL');
  }
  const mime = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
  const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
  const binStr = atob(match[2]);
  const bytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i++) {
    bytes[i] = binStr.charCodeAt(i);
  }
  return {
    blob: new Blob([bytes], { type: mime }),
    mime,
    ext,
  };
}

function stripTransientPhotoData(state) {
  const clean = typeof structuredClone === 'function'
    ? structuredClone(state)
    : JSON.parse(JSON.stringify(state));
  if (clean && clean.polaroid && typeof clean.polaroid === 'object') {
    delete clean.polaroid.photoDataUrl;
    delete clean.polaroid.photoKey;
    delete clean.polaroid.photoRejected;
  }
  return clean;
}

async function saveViaLocalApi(cfg, { state, photoDataUrl, photoUrl }) {
  const endpoint = `${cfg.localApiPrefix}/api/bouquets`;
  const data = await fetchJson(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      state: stripTransientPhotoData(state),
      photoDataUrl: photoDataUrl || null,
      photoUrl: photoUrl || null,
    }),
  });

  return {
    id: data.id,
    photoUrl: data.photoUrl || null,
    createdAt: data.createdAt || new Date().toISOString(),
    mode: 'localApi',
  };
}

async function loadViaLocalApi(cfg, id) {
  const endpoint = `${cfg.localApiPrefix}/api/bouquets/${encodeURIComponent(id)}`;
  const data = await fetchJson(endpoint, { headers: { Accept: 'application/json' } }, { missing: true });
  if (!data || !data.state) return null;
  return {
    id: data.id || id,
    state: data.state,
    photoUrl: validatePhotoUrl(data.photoUrl || data.state.polaroid?.photoUrl),
    photoRejected: Boolean(data.photoUrl || data.state.polaroid?.photoUrl),
    createdAt: data.createdAt || null,
  };
}

async function saveViaSupabase(cfg, { state, photoDataUrl, photoUrl }) {
  const baseUrl = cfg.supabaseUrl.replace(/\/+$/, '');
  const id = generateClientId();
  let resolvedPhotoUrl = validatePhotoUrl(photoUrl);
  if (resolvedPhotoUrl?.startsWith('/')) resolvedPhotoUrl = null;
  if (photoUrl && !photoDataUrl && !resolvedPhotoUrl) throw new Error('Photo is unavailable from this backend');

  if (photoDataUrl) {
    const { blob, mime, ext } = dataUrlToBlob(photoDataUrl);
    const objectPath = `${id}.${ext}`;
    const uploadRes = await fetch(
      `${baseUrl}/storage/v1/object/${cfg.supabaseBucket}/${objectPath}`,
      {
        method: 'POST',
        headers: {
          apikey: cfg.supabaseAnonKey,
          'Content-Type': mime,
        },
        body: blob,
        signal: AbortSignal.timeout(10_000),
      }
    );
    if (!uploadRes.ok) {
      throw new Error(`Supabase photo upload failed (${uploadRes.status})`);
    }
    resolvedPhotoUrl = `${baseUrl}/storage/v1/object/public/${cfg.supabaseBucket}/${objectPath}`;
  }

  const cleanState = stripTransientPhotoData(state);
  if (cleanState.polaroid) {
    cleanState.polaroid.photoUrl = resolvedPhotoUrl;
  }

  const rowRes = await fetch(`${baseUrl}/rest/v1/${cfg.supabaseTable}`, {
    method: 'POST',
    headers: {
      apikey: cfg.supabaseAnonKey,
      'Content-Type': 'application/json',
      Prefer: 'return=minimal',
    },
    signal: AbortSignal.timeout(10_000),
    body: JSON.stringify({
      id,
      state: cleanState,
      photo_url: resolvedPhotoUrl,
    }),
  });

  if (!rowRes.ok) {
    throw new Error(`Supabase bouquet save failed (${rowRes.status})`);
  }

  return {
    id,
    photoUrl: resolvedPhotoUrl,
    createdAt: new Date().toISOString(),
    mode: 'supabase',
  };
}

async function loadViaSupabase(cfg, id) {
  const baseUrl = cfg.supabaseUrl.replace(/\/+$/, '');
  const rows = await fetchJson(baseUrl + '/rest/v1/rpc/get_bouquet', {
    method: 'POST',
    headers: { apikey: cfg.supabaseAnonKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_id: id }),
  });
  if (!Array.isArray(rows) || rows.length === 0) return null;
  const row = rows[0];
  return {
    id: row.id || id,
    state: row.state,
    photoUrl: validatePhotoUrl(row.photo_url || row.state?.polaroid?.photoUrl),
    photoRejected: Boolean(row.photo_url || row.state?.polaroid?.photoUrl),
    createdAt: row.created_at || null,
  };
}

/**
 * Save a bouquet + optional compressed photo to the active persistent backend.
 * Throws `{ code: 'NO_BACKEND' }` if running purely statically without an API.
 */
export async function saveBouquetToBackend(payload) {
  const cfg = getConfig();
  const mode = detectBackendMode();

  if (mode === 'supabase') {
    return saveViaSupabase(cfg, payload);
  }
  if (mode === 'localApi') {
    return saveViaLocalApi(cfg, payload).then(saved => {
      if ((payload.photoUrl || payload.photoDataUrl) && !saved.photoUrl) throw new Error('Photo is unavailable from this backend');
      return saved;
    });
  }

  const err = new Error('Persistent backend unavailable on static host');
  err.code = 'NO_BACKEND';
  throw err;
}

/**
 * Load a saved bouquet + photo URL by short ID.
 */
export async function loadBouquetFromBackend(id) {
  if (!id || !ID_CLEAN_REGEX.test(id)) return null;
  const cfg = getConfig();
  const mode = detectBackendMode();

  if (mode === 'supabase') {
    return loadViaSupabase(cfg, id);
  }
  if (mode === 'localApi') {
    return loadViaLocalApi(cfg, id);
  }
  return null;
}
