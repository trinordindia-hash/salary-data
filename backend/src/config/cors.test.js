import test from 'node:test';
import assert from 'node:assert/strict';
import { getAllowedOrigins, getResetOrigin } from './cors.js';

test('accepts comma-separated company and admin URLs as separate exact origins', () => {
  const origins = getAllowedOrigins({
    CLIENT_APP_URL: 'http://localhost:5173,https://company.vercel.app/',
    ADMIN_APP_URL: ' https://admin.example.com, https://admin.example.com:444/ , ',
  });
  for (const origin of [
    'http://localhost:5173',
    'https://company.vercel.app',
    'https://admin.example.com',
    'https://admin.example.com:444',
  ]) {
    assert.ok(origins.has(origin), origin);
  }
  assert.equal(origins.has('https://company.vercel.app.evil.test'), false);
  assert.equal(origins.has('https://other.vercel.app'), false);
});

test('malformed entries cannot interrupt startup or grant access to untrusted origins', () => {
  const origins = getAllowedOrigins({
    CLIENT_APP_URL: 'https://bad:port, file:///tmp, https://*.example.com, https://example.com@evil.test, https://valid.test',
  });
  assert.ok(origins.has('https://valid.test'));
  for (const origin of ['null', 'https://*.example.com', 'https://evil.test']) {
    assert.equal(origins.has(origin), false, origin);
  }
});

test('reset links use one configured app origin and prefer the deployed app in production', () => {
  const urls = 'http://localhost:5173, https://company.vercel.app/';
  assert.equal(getResetOrigin(urls, {}), 'http://localhost:5173');
  assert.equal(getResetOrigin(urls, { NODE_ENV: 'production' }), 'https://company.vercel.app');
  assert.equal(getResetOrigin(urls, { RENDER_EXTERNAL_URL: 'https://api.onrender.com' }), 'https://company.vercel.app');
  assert.equal(getResetOrigin('http://localhost:5174', {}), 'http://localhost:5174');
  assert.equal(getResetOrigin('https://bad:port, ,', {}), undefined);
});

test('keeps Render and local app origins available alongside configured web apps', () => {
  const origins = getAllowedOrigins({
    CLIENT_APP_URL: 'https://company.example.com/',
    ADMIN_APP_URL: 'https://admin.example.com',
  });
  for (const origin of [
    'https://exel-pays-sallary-data-extraction-1.onrender.com',
    'https://company.example.com',
    'https://admin.example.com',
    'http://localhost:5000',
    'http://localhost:5173',
    'http://localhost:5174',
    'http://127.0.0.1:5173',
    'http://localhost:4173',
    'http://localhost:4174',
  ]) {
    assert.ok(origins.has(origin), origin);
  }
});

test('only trusts exact origins and uses the configured Render service when supplied', () => {
  const origins = getAllowedOrigins({ RENDER_EXTERNAL_URL: 'https://payroll.example.com/' });
  assert.ok(origins.has('https://payroll.example.com'));
  for (const origin of [
    'https://exel-pays-sallary-data-extraction-1.onrender.com',
    'https://other.onrender.com',
    'https://payroll.example.com.evil.test',
    'http://localhost:9000',
    'null',
  ]) {
    assert.equal(origins.has(origin), false, origin);
  }
});
