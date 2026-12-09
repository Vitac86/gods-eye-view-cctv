import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeCctvEmbedUrl,
  normalizeCctvSourcePageUrl,
  resolveCctvCapabilities,
} from './cctvEmbed.js';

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
    }),
    {
      presentationType: 'embedded',
      feedConfigured: true,
      supportsProjection: true,
      supportsCoverage: false,
    },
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
