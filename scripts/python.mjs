// Runs Python from the reader's own environment. Windows and Linux keep it in different places.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const reader = join(import.meta.dirname, '..', 'apps', 'reader');
const python =
  process.platform === 'win32'
    ? join(reader, '.venv', 'Scripts', 'python.exe')
    : join(reader, '.venv', 'bin', 'python');

if (!existsSync(python)) {
  console.error('The Python reader is not set up yet. Run: npm run setup');
  process.exit(1);
}

const child = spawn(python, process.argv.slice(2), { cwd: reader, stdio: 'inherit' });
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill(signal));
child.on('exit', (code) => process.exit(code ?? 0));
