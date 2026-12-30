import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { buildShareURL, loadStateFromURL } from '../codec.js';
import { createInitialState, escapeHTML, normalizeCalendarDate, normalizeRemoteBouquet } from '../state.js';
import { TINT_LIMIT, choosePlate, createLRU, tintRamp } from '../plates.js';
import { seatStem, sceneArtists } from '../scene.js';
import { STAGE_TIE_POINT } from '../arranger.js';
import { FLOWER_CATALOG, getFlowerSVG } from '../flowers-svg.js';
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

const assets = new URL('../assets/plates/', import.meta.url);
const manifest = JSON.parse(await readFile(new URL('manifest.json', assets), 'utf8'));
assert.equal(manifest.version, 2);
assert.deepEqual(manifest.activeViews, {
  classicRose: ['rose-classic-14953049', 'rose-garden-8672049'],
  gardenRose: ['rose-garden-8670071', 'rose-garden-8676079'],
  tulip: ['tulip-21346665', 'tulip-21346664', 'tulip-21346661'],
  babysBreath: ['babys-breath-paniculata'],
  eucalyptus: ['eucalyptus-4333']
});
const foliage = {
  babysBreath: ['Otto Wilhelm Thomé', '1885', '3c813bc898a2c6cd98493eb9a4300f8f9883a89e7aa0b0fb01376ef1a7df36cc'],
  eucalyptus: ['Walter Hood Fitch', '1847', 'e8fca1be390f5adecb1ffb4a482e522ecee9a0bdc32faeb89a9b32c4217e5ef4']
};
const credits = await readFile(new URL('CREDITS.md', assets), 'utf8');
assert.equal(manifest.plates.length, 11);
const unique = new Set();
for (const plate of manifest.plates) {
  assert.ok(!unique.has(plate.id));
  unique.add(plate.id);
  for (const key of ['artist', 'botanical', 'work', 'year']) assert.ok(plate[key]?.trim(), key);
  assert.match(plate.license, /^(Public domain|CC0)$/);
  assert.match(plate.page, /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
  const single = plate.tintable === false;
  assert.equal(single, Object.hasOwn(foliage, plate.species));
  for (const layer of single ? ['base'] : ['base', 'petals']) {
    assert.equal(plate[layer], `${plate.id}-${layer}.webp`);
    const bytes = await readFile(new URL(plate[layer], assets));
    assert.equal(bytes.toString('ascii', 0, 4), 'RIFF');
    assert.equal(bytes.readUInt32LE(4) + 8, bytes.length);
    assert.equal(bytes.toString('ascii', 8, 16), 'WEBPVP8X');
    assert.ok(bytes[20] & 16, 'missing WebP alpha flag');
    assert.equal(bytes.readUIntLE(24, 3) + 1, plate.width);
    assert.equal(bytes.readUIntLE(27, 3) + 1, plate.height);
  }
  assert.ok(plate.anchor.x > 0 && plate.anchor.x < plate.width);
  assert.ok(plate.anchor.y > 0.8*plate.height && plate.anchor.y < plate.height);
  assert.ok(plate.bloom.y > 0 && plate.bloom.y < plate.anchor.y);
  if (single) {
    assert.deepEqual([plate.artist, plate.year, plate.sourceSha256], foliage[plate.species]);
    assert.equal(plate.botanical, FLOWER_CATALOG[plate.species].latin);
    assert.equal(plate.license, 'Public domain');
    assert.equal(plate.listedInSources, true);
    assert.ok(credits.includes(plate.page) && credits.includes(plate.artist));
    assert.ok(!('petals' in plate) && !('luminance' in plate));
    assert.ok(getFlowerSVG(plate.species).includes('<svg'));
    continue;
  }
  assert.equal(plate.luminance.length, 9);
  assert.ok(plate.luminance.every((v,i,a) => v >= 0 && v <= 255 && (!i || v > a[i-1])));
  for (const hex of ['#E89EB0', '#9E1F28', '#FAF7F0', '#F7F4EB', '#F0DCA8']) {
    const ramp = tintRamp(hex, plate.luminance);
    const mid = Math.round(plate.luminance[4])*3;
    assert.deepEqual([...ramp.slice(mid, mid+3)], [...Buffer.from(hex.slice(1), 'hex')]);
    if (hex.startsWith('#F')) assert.ok(ramp[0] > ramp[1] && ramp[1] > ramp[2], 'warm ivory shadows');
  }
}
for (const plate of [...manifest.plates, null]) {
  for (const angle of [-44, -12.3, 0, 31.5, 44]) for (const flipX of [false, true]) {
    for (const scale of [0.84, 1.16]) {
      const role = FLOWER_CATALOG[plate?.species]?.role ?? 'focal';
      const [a,b,c,d,e,f] = seatStem({ role, angle, scale, flipX, yOffset: -11 }, plate, [[0,0],[1,0]]);
      const { x, y } = plate?.anchor ?? { x: 120, y: 405 };
      assert.ok(Math.abs(a*x+c*y+e - STAGE_TIE_POINT.x) < 1e-8);
      assert.ok(Math.abs(b*x+d*y+f - STAGE_TIE_POINT.y) < 1e-8);
      assert.equal(a*d-b*c < 0, flipX);
    }
  }
}
for (const [role, views] of Object.entries(manifest.activeViews)) {
  for (let seed = 1; seed <= views.length*2; seed++) {
    const stem = { type: role.endsWith('Rose') ? 'rose' : role, shape: role === 'gardenRose' ? 'garden' : 'classic', seed };
    const expected = views[(seed-1)%views.length];
    assert.equal(choosePlate(manifest, stem).id, expected);
    assert.equal(choosePlate(manifest, { ...stem, uid: 'other', layerOrder: 14, flipX: true, variant: '#111111' }).id, expected);
  }
}
assert.equal(choosePlate(manifest, { type: 'unknown' }), null);
const greenery = new Map(Object.keys(foliage).map(type => [type, { plate: choosePlate(manifest, { type }) }]));
assert.deepEqual(sceneArtists({ art: greenery }), ['Otto Wilhelm Thomé', 'Walter Hood Fitch']);
assert.equal(choosePlate(null, draft.stems[0]), null);
assert.deepEqual(loaded.stems.map(s => choosePlate(manifest,s).id), draft.stems.map(s => choosePlate(manifest,s).id));
const art = new Map([['a', { plate: choosePlate(manifest, { type: 'rose', seed: 1 }) }], ['b', {}]]);
assert.deepEqual(sceneArtists({ art }), ['Pierre-Joseph Redouté']);
art.delete('a');
assert.deepEqual(sceneArtists({ art }), []);

const cache = createLRU(TINT_LIMIT);
const item = key => cache.get(key, () => ({ key }));
const hot = item(0), evicted = item(1);
for (let i=2; i<100; i++) {
  assert.equal(item(0), hot);
  item(i);
  assert.ok(cache.size <= TINT_LIMIT);
}
assert.equal(cache.size, TINT_LIMIT);
assert.notEqual(item(1), evicted);

const modules = ['plates.js', 'app.js', 'arranger.js', 'codec.js', 'draft-photo.js', 'export.js', 'flowers-svg.js',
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
  const index = await request('/assets/plates/manifest.json');
  assert.deepEqual(await index.json(), manifest);
  for (const plate of manifest.plates) {
    if (plate.tintable === false) {
      assert.equal((await request('/assets/plates/' + plate.id + '-petals.webp')).status, 404);
    }
    for (const layer of [plate.base, plate.petals].filter(Boolean)) {
      const file = await request('/assets/plates/' + layer, { method: 'HEAD' });
      assert.equal(file.headers.get('content-type'), 'image/webp');
    }
  }
  for (const path of ['/assets/plates-candidates/sources.txt', '/assets/plates/CREDITS.md', '/assets/plates/other-base.webp', '/server.mjs', '/README.md', '/.git/config', '/data/state.json', '/supabase/migrations/20261214000100_harden_bouquet_sharing.sql']) {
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

console.log('Passed plates, tint ramps, LRU bounds, anchors, seeded views, codec, untrusted data, module imports and local API checks.');
