import test from 'node:test';
import assert from 'node:assert/strict';
import { adminRegistrationSchema } from './auth.js';

test('admin registration requires a valid email and 12-character password', () => {
  const valid = {
    email: '  ADMIN@example.com ',
    password: 'a-private-password',
  };
  const parsed = adminRegistrationSchema.safeParse(valid);
  assert.equal(parsed.success, true);
  if (parsed.success) assert.equal(parsed.data.email, 'ADMIN@example.com');

  assert.equal(adminRegistrationSchema.safeParse({ ...valid, password: 'short' }).success, false);
  assert.equal(adminRegistrationSchema.safeParse({ ...valid, extra: true }).success, false);
});
