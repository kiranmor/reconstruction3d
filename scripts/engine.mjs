import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const installed = join(homedir(), '.cargo', 'bin', process.platform === 'win32' ? 'cargo.exe' : 'cargo');
const manifest = fileURLToPath(new URL('../engine/Cargo.toml', import.meta.url));
const [command, ...options] = process.argv.slice(2);
const result = spawnSync(existsSync(installed) ? installed : 'cargo',
  [command, '--manifest-path', manifest, ...options], { stdio: 'inherit' });
if (result.error) console.error(result.error.message);
process.exitCode = result.status ?? 1;
