import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const { rewrites } = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));

test('Vercel forwards the complete API namespace before serving SPA routes', () => {
  const api = rewrites.findIndex(rule => rule.source === '/api/:path*');
  const spa = rewrites.findIndex(rule => rule.destination === '/index.html');
  assert.ok(api >= 0 && api < spa, 'The API proxy must precede the SPA fallback');
  const upstream = new URL(rewrites[api].destination);
  assert.equal(upstream.origin, 'https://careerquest-backend-docker.onrender.com');
  assert.equal(upstream.pathname, '/api/:path*');
});
