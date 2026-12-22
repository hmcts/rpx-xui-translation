import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const workflow = readFileSync(new URL('../.github/workflows/publish-core-facade-next.yml', import.meta.url), 'utf8');
const gate = new URL('./verify-release-enable.mjs', import.meta.url);

test('missing and false release enablement fail closed; exact true permits the gate', () => {
  for (const [value, expected] of [[undefined, 1], ['false', 1], ['TRUE', 1], ['true', 0]]) {
    const env = { ...process.env };
    delete env.TRANSLATION_FACADE_PUBLISH_ENABLED;
    if (value !== undefined) env.TRANSLATION_FACADE_PUBLISH_ENABLED = value;
    assert.equal(spawnSync(process.execPath, [gate.pathname], { env }).status, expected, String(value));
  }
});

test('manual protected workflow checks enablement before npm publish', () => {
  assert.match(workflow, /^  workflow_dispatch:/m);
  assert.match(workflow, /^    environment: translation-core-facade-npm$/m);
  assert.match(workflow, /^          TRANSLATION_FACADE_PUBLISH_ENABLED: \$\{\{ vars\.TRANSLATION_FACADE_PUBLISH_ENABLED \}\}$/m);
  const gateAt = workflow.indexOf('run: node scripts/verify-release-enable.mjs');
  const publishAt = workflow.indexOf('npm publish "$RUNNER_TEMP/facade/');
  assert.ok(gateAt > 0 && publishAt > gateAt);
});
