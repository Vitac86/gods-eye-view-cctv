import { test } from 'node:test';
import assert from 'node:assert/strict';
import viteConfig from '../../vite.config.js';

test('CCTV proxy is installed in both Vite dev and production preview', async () => {
  const config = await viteConfig({ mode: 'test', command: 'serve' });
  const plugins = (config.plugins || []).flat(Infinity).filter(Boolean);
  const cctvProxy = plugins.find((plugin) => plugin?.name === 'cctv-proxy');

  assert.ok(cctvProxy, 'CCTV proxy plugin must be registered');
  assert.equal(typeof cctvProxy.configureServer, 'function');
  assert.equal(
    typeof cctvProxy.configurePreviewServer,
    'function',
    'production vite preview must expose the same /api/cctv middleware',
  );
});
