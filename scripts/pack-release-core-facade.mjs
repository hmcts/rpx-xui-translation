import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, copyFileSync, writeFileSync, lstatSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const version = '1.2.21-core-alpha.1';
export const coreVersion = '0.1.0-alpha.1';
const root = fileURLToPath(new URL('../', import.meta.url));
const source = join(root, 'projects/rpx-xui-translation-core-facade');
const files = ['LICENCE', 'index.d.ts', 'index.mjs', 'package.json'];
const forwarding = "export * from '@hmcts/rpx-xui-core-lib/i18n';\n";
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

function run(command, args, cwd) {
  const result = spawnSync(command, args, { cwd, encoding: 'utf8', timeout: 60_000 });
  assert.equal(result.status, 0, `${command} ${args.join(' ')}: ${result.stderr || result.error?.message}`);
  return result.stdout.trim();
}

export function packReleaseFacade(output = join(root, 'dist/core-facade-release')) {
  assert.deepEqual(readdirSync(source).sort(), files, 'Unexpected facade source file');
  for (const file of files) assert.ok(lstatSync(join(source, file)).isFile(), `${file} must be a regular file`);
  const sourceHashes = Object.fromEntries(files.map(file => [file, sha256(readFileSync(join(source, file)))]));
  const preview = JSON.parse(readFileSync(join(source, 'package.json'), 'utf8'));
  assert.deepEqual(preview, {
    name: 'rpx-xui-translation', version: '0.0.0-core-preview.0', private: true,
    type: 'module', license: 'MIT',
    exports: { '.': { types: './index.d.ts', default: './index.mjs' } },
    files: ['index.mjs', 'index.d.ts', 'LICENCE'],
    peerDependencies: { '@hmcts/rpx-xui-core-lib': '0.0.0 || ^0.1.0-alpha.1' },
  }, 'Private preview manifest changed');
  for (const file of ['index.mjs', 'index.d.ts']) {
    assert.equal(readFileSync(join(source, file), 'utf8'), forwarding, `${file} must be a pure Core reexport`);
  }
  assert.equal(sha256(readFileSync(join(source, 'LICENCE'))), sha256(readFileSync(join(root, 'LICENCE'))));

  const manifest = {
    ...preview, version, private: false,
    repository: { type: 'git', url: 'git+https://github.com/hmcts/rpx-xui-translation.git' },
    peerDependencies: { '@hmcts/rpx-xui-core-lib': `^${coreVersion}` },
  };
  const stage = mkdtempSync(join(tmpdir(), 'xui-translation-facade-'));
  for (const file of files.filter(file => file !== 'package.json')) copyFileSync(join(source, file), join(stage, file));
  writeFileSync(join(stage, 'package.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  output = resolve(output);
  mkdirSync(output, { recursive: true });
  const packed = JSON.parse(run('npm', ['pack', stage, '--offline', '--ignore-scripts', '--json', '--pack-destination', output, '--cache', join(output, 'npm-cache')], root));
  assert.equal(packed.length, 1);
  assert.equal(packed[0].filename, `rpx-xui-translation-${version}.tgz`);
  const tarball = join(output, packed[0].filename);
  assert.deepEqual(run('tar', ['-tzf', tarball], root).split('\n').sort(), files.map(file => `package/${file}`));
  for (const file of files) {
    const expected = readFileSync(join(stage, file));
    const actual = spawnSync('tar', ['-xOf', tarball, `package/${file}`], { cwd: root });
    assert.equal(actual.status, 0);
    assert.equal(sha256(actual.stdout), sha256(expected), `Packed ${file} differs`);
  }
  for (const file of files) assert.equal(sha256(readFileSync(join(source, file))), sourceHashes[file], `${file} changed while packing`);
  return { tarball, sha256: sha256(readFileSync(tarball)), name: manifest.name, version, peer: manifest.peerDependencies['@hmcts/rpx-xui-core-lib'] };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.stdout.write(`${JSON.stringify(packReleaseFacade(process.argv[2]))}\n`);
}
