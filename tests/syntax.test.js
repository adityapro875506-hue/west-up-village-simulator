import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const source = fileURLToPath(new URL('../src', import.meta.url));

// The other tests only import pure modules, so parse every file here as well.
test('every source module parses', () => {
  const files = readdirSync(source, { recursive: true }).filter((name) => name.endsWith('.js'));
  assert.ok(files.length > 0, 'no source files found');
  for (const name of files) {
    execFileSync(process.execPath, ['--check', join(source, name)], { stdio: 'pipe' });
  }
});
