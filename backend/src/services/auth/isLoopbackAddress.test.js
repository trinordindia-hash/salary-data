import test from 'node:test';
import assert from 'node:assert/strict';
import { isLoopbackAddress } from './isLoopbackAddress.js';

test('allows IPv4 and IPv6 loopback addresses only', () => {
  for (const address of ['127.0.0.1', '127.0.0.2', '::1', '::ffff:127.0.0.1']) {
    assert.equal(isLoopbackAddress(address), true);
  }
  for (const address of ['192.168.1.10', '::ffff:192.168.1.10', 'localhost', '']) {
    assert.equal(isLoopbackAddress(address), false);
  }
});
