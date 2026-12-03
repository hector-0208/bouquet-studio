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
  const bytes = new Uint8Array(8);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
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
  }
  return clean;
}

async function saveViaLocalApi(cfg, { state, photoDataUrl, photoUrl }) {
  const endpoint = `${cfg.localApiPrefix}/api/bouquets`;
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      state: stripTransientPhotoData(state),
      photoDataUrl: photoDataUrl || null,
      photoUrl: photoUrl || null,
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    const err = new Error(errText || `Backend responded with HTTP ${response.status}`);
    err.code = response.status === 404 || response.status === 405 ? 'NO_BACKEND' : 'HTTP_ERROR';
    err.status = response.status;
    throw err;
  }

  const data = await response.json();
  return {
    id: data.id,
    photoUrl: data.photoUrl || null,
    createdAt: data.createdAt || new Date().toISOString(),
    mode: 'localApi',
  };
}

async function loadViaLocalApi(cfg, id) {
  const endpoint = `${cfg.localApiPrefix}/api/bouquets/${encodeURIComponent(id)}`;
  const response = await fetch(endpoint, { headers: { Accept: 'application/json' } });
  if (response.status === 404) return null;
  if (!response.ok) {
    throw new Error(`Failed to fetch bouquet (${response.status})`);
  }
  const data = await response.json();
  if (!data || !data.state) return null;
  return {
    id: data.id || id,
    state: data.state,
    photoUrl: data.photoUrl || (data.state.polaroid && data.state.polaroid.photoUrl) || null,
    createdAt: data.createdAt || null,
  };
}

async function saveViaSupabase(cfg, { state, photoDataUrl, photoUrl }) {
  const baseUrl = cfg.supabaseUrl.replace(/\/+$/, '');
  const id = generateClientId();
  let resolvedPhotoUrl = photoUrl || null;

  if (photoDataUrl) {
    const { blob, mime, ext } = dataUrlToBlob(photoDataUrl);
    const objectPath = `${id}.${ext}`;
    const uploadRes = await fetch(
      `${baseUrl}/storage/v1/object/${cfg.supabaseBucket}/${objectPath}`,
      {
        method: 'POST',
        headers: {
          apikey: cfg.supabaseAnonKey,
          Authorization: `Bearer ${cfg.supabaseAnonKey}`,
          'Content-Type': mime,
        },
        body: blob,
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
      Authorization: `Bearer ${cfg.supabaseAnonKey}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
    },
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
  const endpoint = `${baseUrl}/rest/v1/${cfg.supabaseTable}?id=eq.${encodeURIComponent(id)}&select=id,state,photo_url,created_at`;
  const res = await fetch(endpoint, {
    headers: {
      apikey: cfg.supabaseAnonKey,
      Authorization: `Bearer ${cfg.supabaseAnonKey}`,
      Accept: 'application/json',
    },
  });
  if (!res.ok) {
    throw new Error(`Supabase fetch failed (${res.status})`);
  }
  const rows = await res.json();
  if (!Array.isArray(rows) || rows.length === 0) return null;
  const row = rows[0];
  return {
    id: row.id || id,
    state: row.state,
    photoUrl: row.photo_url || (row.state?.polaroid?.photoUrl) || null,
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
    return saveViaLocalApi(cfg, payload);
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
  // Even on non-local custom origins running server.mjs behind a reverse proxy, try same-origin API cleanly
  try {
    return await loadViaLocalApi(cfg, id);
  } catch {
    return null;
  }
}
