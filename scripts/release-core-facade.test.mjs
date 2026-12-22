import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { packReleaseFacade, version, coreVersion } from './pack-release-core-facade.mjs';

test('packs the publishable old-name facade with the exact Core alpha peer', () => {
  const result = packReleaseFacade();
  assert.equal(result.name, 'rpx-xui-translation');
  assert.equal(result.version, version);
  assert.equal(result.peer, `^${coreVersion}`);
  assert.match(result.sha256, /^[a-f0-9]{64}$/);
  assert.ok(readFileSync(result.tarball).length > 0);
});
