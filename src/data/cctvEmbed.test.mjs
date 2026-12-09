import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  normalizeCctvEmbedUrl,
  normalizeCctvSourcePageUrl,
  resolveCctvCapabilities,
} from './cctvEmbed.js';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

test('only approved HTTPS provider player paths are accepted', () => {
  assert.equal(
    normalizeCctvEmbedUrl('https://vkvideo.ru/video_ext.php?id=1&oid=2'),
    'https://vkvideo.ru/video_ext.php?id=1&oid=2',
  );
  assert.equal(
    normalizeCctvEmbedUrl('https://cameras.inetcom.ru/embed/8'),
    'https://cameras.inetcom.ru/embed/8',
  );
  assert.equal(
    normalizeCctvEmbedUrl('https://g0.ipcamlive.com/player/player.php?alias=marinalimassol'),
    'https://g0.ipcamlive.com/player/player.php?alias=marinalimassol',
  );
});

test('rejects insecure, unapproved, credentialed, and unexpected player URLs', () => {
  for (const value of [
    'http://vkvideo.ru/video_ext.php?id=1&oid=2',
    'https://evil.example/video_ext.php',
    'https://vkvideo.ru/watch/123',
    'https://user:pass@vkvideo.ru/video_ext.php?id=1&oid=2',
    'https://vkvideo.ru:8443/video_ext.php?id=1&oid=2',
    'javascript:alert(1)',
    'data:text/html,<h1>bad</h1>',
    '',
    null,
  ]) {
    assert.equal(normalizeCctvEmbedUrl(value), '', String(value));
  }
});

test('source page links require HTTPS and reject credentials', () => {
  assert.equal(
    normalizeCctvSourcePageUrl('https://www.geocam.ru/online/turistskaya-32/'),
    'https://www.geocam.ru/online/turistskaya-32/',
  );
  assert.equal(normalizeCctvSourcePageUrl('http://example.com/camera'), '');
  assert.equal(normalizeCctvSourcePageUrl('https://user:pass@example.com/'), '');
});

test('embedded-only sources use an external player without false 3D capabilities', () => {
  assert.deepEqual(
    resolveCctvCapabilities({
      embedUrl: 'https://vkvideo.ru/video_ext.php?id=1&oid=2',
      hasNativeFeed: false,
    }),
    {
      presentationType: 'embedded',
      feedConfigured: true,
      supportsProjection: false,
      supportsCoverage: false,
    },
  );
});

test('embedded sources can project a separate native snapshot when explicitly supplied', () => {
  assert.deepEqual(
    resolveCctvCapabilities({
      embedUrl: 'https://cameras.inetcom.ru/embed/8',
      hasNativeFeed: true,
      supportsProjection: true,
    }),
    {
      presentationType: 'embedded',
      feedConfigured: true,
      supportsProjection: true,
      supportsCoverage: false,
    },
  );
});

test('embedded coverage requires an explicit opt-in and a complete curated pose', () => {
  const embedUrl = 'https://vkvideo.ru/video_ext.php?id=1&oid=2';
  assert.equal(
    resolveCctvCapabilities({
      embedUrl,
      supportsCoverage: true,
      hasCuratedPose: false,
    }).supportsCoverage,
    false,
  );
  assert.equal(
    resolveCctvCapabilities({
      embedUrl,
      supportsCoverage: true,
      hasCuratedPose: true,
    }).supportsCoverage,
    true,
  );
});

test('native sources keep existing projection and coverage defaults', () => {
  assert.deepEqual(
    resolveCctvCapabilities({ hasNativeFeed: true }),
    {
      presentationType: 'native',
      feedConfigured: true,
      supportsProjection: true,
      supportsCoverage: true,
    },
  );
});

test('curated embedded webcam catalog contains valid, unique, external-only records', () => {
  const filename = path.join(REPO_ROOT, 'config', 'cctv_sources.embedded.json');
  const sources = JSON.parse(fs.readFileSync(filename, 'utf8'));
  assert.ok(Array.isArray(sources) && sources.length > 0);

  const ids = new Set();
  for (const source of sources) {
    assert.ok(source.id && !ids.has(source.id), `camera id must be unique: ${source.id}`);
    ids.add(source.id);
    assert.ok(Number.isFinite(source.lat) && source.lat >= -90 && source.lat <= 90);
    assert.ok(Number.isFinite(source.lon) && source.lon >= -180 && source.lon <= 180);
    assert.ok(normalizeCctvEmbedUrl(source.embedUrl), `unsafe embed URL for ${source.id}`);
    assert.ok(normalizeCctvSourcePageUrl(source.sourcePageUrl), `invalid source page for ${source.id}`);
    assert.equal(source.supportsProjection, false, 'external-only player must not be projected');
    assert.equal(source.supportsCoverage, false, 'unverified external pose must not create a coverage cone');
    assert.ok(String(source.license || '').trim(), 'every source must carry its own reuse note');
  }
});
