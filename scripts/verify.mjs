import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { buildShareURL, loadStateFromURL } from '../codec.js';
import { createInitialState, escapeHTML, normalizeCalendarDate, normalizeRemoteBouquet } from '../state.js';
import { getFlowerSVG } from '../flowers-svg.js';
import { validatePhotoUrl } from '../storage-backend.js';

const colors = { rose: [], tulip: [] };
const page = 'https://example.test/studio/';
const read = search => loadStateFromURL(colors, [], search);
const draft = createInitialState(colors, []);
draft.stems = [
  { type: 'rose', shape: 'garden', variant: '#867530', customLabel: 'Fern | Gold', seed: 72, angleOffset: -12.4, layerOrder: 0, scale: 1.06, flipX: true },
  { type: 'tulip', variant: '#867530', customLabel: 'Second name', seed: 8, angleOffset: 4.2, layerOrder: 1, scale: 1 }
];
draft.note.body = 'First line\n花 👩🏽‍🌾 + &';
draft.polaroid.caption = 'For you 💐';
const url = new URL(buildShareURL(draft, { forSharing: true, href: page }));
assert.equal(url.pathname, '/studio/');
const loaded = read(url.search);
assert.deepEqual(loaded.stems.map(({ seed, angleOffset, variant, customLabel }) => [seed, angleOffset, variant, customLabel]), [
  [72, -12.4, '#867530', 'Fern | Gold'],
  [8, 4.2, '#867530', 'Second name']
]);
assert.equal(loaded.note.body, draft.note.body);
assert.equal(loaded.polaroid.caption, draft.polaroid.caption);
assert.equal(read('?b=r3-wr2-t4').stems.length, 9);
assert.equal(read('?b=rc~a-12.4~s110~f~z0.t').stems[0].angleOffset, -12.4);
assert.equal(read('?b=rc~-12.4~3.t').stems[0].angleOffset, -12.4);
assert.equal(read('?b=rxg867530&cn=867530%3AFern').stems[0].customLabel, 'Fern');
assert.equal(read('?b=none').stems.length, 0);
assert.equal(normalizeCalendarDate('2026-02-29'), '');
assert.equal(normalizeCalendarDate('2028-02-29'), '2028-02-29');

const unsafe = '"><svg onload="alert(1)">';
const received = normalizeRemoteBouquet({ state: {
  stems: [{ uid: unsafe, type: 'rose' }, { uid: unsafe, type: 'rose' }, { uid: 'x', type: 'constructor' }],
  note: { body: unsafe },
  polaroid: { caption: unsafe },
  wrap: 'constructor'
}, photoUrl: 'https://other.test/uploads/123456.jpg' }, colors, []);
assert.deepEqual(received.stems.map(stem => stem.uid), ['s1', 's2']);
assert.equal(received.wrap, 'kraft');
assert.equal(received.note.body, unsafe);
assert.equal(received.polaroid.caption, unsafe);
assert.equal(received.polaroid.photoUrl, null);
assert.equal(received.polaroid.photoRejected, true);
assert.ok(!escapeHTML(unsafe).includes('<svg'));
for (const stem of received.stems) assert.ok(!getFlowerSVG(stem.type, { idSuffix: stem.uid }).includes('onload='));
assert.ok(!getFlowerSVG('rose', { idSuffix: unsafe }).includes('onload='));
assert.throws(() => getFlowerSVG('constructor'), /Unknown flower ID/);
const supabasePhoto = 'https://spatqceluwuksxmurvns.supabase.co/storage/v1/object/public/bouquet-photos/12345678.jpg';
assert.equal(validatePhotoUrl(supabasePhoto, page), supabasePhoto);
assert.equal(validatePhotoUrl('/uploads/12345678.jpg', page), '/uploads/12345678.jpg');
assert.equal(validatePhotoUrl('//other.test/uploads/12345678.jpg', page), null);
assert.equal(validatePhotoUrl('/uploads/12345678.jpg?x=1', page), null);

const modules = ['app.js', 'arranger.js', 'codec.js', 'draft-photo.js', 'export.js', 'flowers-svg.js',
  'modal.js', 'scene.js', 'state.js', 'storage-backend.js'];
await Promise.all(modules.map(name => import(new URL('../' + name, import.meta.url))));

const data = await mkdtemp(join(tmpdir(), 'atelier-flora-verify-'));
const server = spawn(process.execPath, [fileURLToPath(new URL('../server.mjs', import.meta.url))], {
  env: { ...process.env, HOST: '127.0.0.1', PORT: '0', ATELIER_DATA_DIR: data },
  stdio: ['ignore', 'pipe', 'inherit']
});
const stopped = once(server, 'exit');
const logs = createInterface({ input: server.stdout });
try {
  const [line] = await Promise.race([
    once(logs, 'line'),
    stopped.then(([code]) => { throw new Error('Server exited with code ' + code); }),
    once(AbortSignal.timeout(5000), 'abort').then(() => { throw new Error('Server did not start'); })
  ]);
  const origin = 'http://' + line.match(/127\.0\.0\.1:\d+$/)[0];
  const request = (path, options) => fetch(origin + path, { ...options, signal: AbortSignal.timeout(5000) });
  const post = body => request('/api/bouquets', { method: 'POST', headers: { 'content-type': 'application/json' }, body });
  for (const path of ['/', '/index.html', '/styles.css', ...modules.map(name => '/' + name)]) {
    assert.equal((await request(path)).status, 200, path);
  }
  for (const path of ['/server.mjs', '/README.md', '/.git/config', '/data/state.json', '/supabase/migrations/20261214000100_harden_bouquet_sharing.sql']) {
    assert.equal((await request(path)).status, 404, path);
  }
  assert.equal((await post('null')).status, 400);
  assert.equal((await post('{')).status, 400);
  assert.equal((await post(JSON.stringify('x'.repeat(2 * 1024 * 1024)))).status, 413);
  assert.equal((await post(JSON.stringify({ state: {}, photoDataUrl: 'data:image/png;base64,YWJj' }))).status, 400);
  const photo = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p1sAAAAASUVORK5CYII=';
  const response = await post(JSON.stringify({ state: draft, photoDataUrl: 'data:image/png;base64,' + photo }));
  assert.equal(response.status, 201);
  const { id, photoUrl } = await response.json();
  assert.match(id, /^[A-Za-z0-9_-]{16}$/);
  const record = await (await request('/api/bouquets/' + id)).json();
  assert.equal(record.state.note.body, draft.note.body);
  assert.equal(record.state.polaroid.photoDataUrl, undefined);
  assert.equal(record.photoUrl, photoUrl);
  const image = await request(photoUrl);
  assert.equal(image.headers.get('content-type'), 'image/png');
  assert.deepEqual(Buffer.from(await image.arrayBuffer()), Buffer.from(photo, 'base64'));
  const oversizedPixels = Buffer.from(photo, 'base64');
  oversizedPixels.writeUInt32BE(4097, 16);
  assert.equal((await post(JSON.stringify({
    state: {}, photoDataUrl: 'data:image/png;base64,' + oversizedPixels.toString('base64')
  }))).status, 413);
} finally {
  logs.close();
  if (server.exitCode === null) server.kill();
  await stopped;
  await rm(data, { recursive: true, force: true });
}

console.log('Passed codec, untrusted data, module imports, and local API checks.');
