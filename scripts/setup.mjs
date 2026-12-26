// Prepares everything after "npm install". Safe to run again at any time.
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import pg from 'pg';

const root = join(import.meta.dirname, '..');
const reader = join(root, 'apps', 'reader');
const envFile = join(root, '.env');
const isWindows = process.platform === 'win32';
const venvPython = isWindows
  ? join(reader, '.venv', 'Scripts', 'python.exe')
  : join(reader, '.venv', 'bin', 'python');

function stop(message) {
  console.error(`\n${message}\n`);
  process.exit(1);
}

function run(command, args) {
  const result = spawnSync(command, args, { cwd: reader, stdio: 'inherit' });
  if (result.status !== 0) stop(`This step failed: ${command} ${args.join(' ')}`);
}

function findPython() {
  const check = ['-c', 'import sys; sys.exit(sys.version_info < (3, 11))'];
  // On Windows, "python" can be a shortcut that only opens the Microsoft Store, so test each one.
  const choices = isWindows ? [['py', '-3'], ['python']] : [['python3'], ['python']];
  const found = choices.find(
    ([command, ...args]) => spawnSync(command, [...args, ...check]).status === 0,
  );
  if (!found)
    stop('Python 3.11 or newer was not found. Get it from https://www.python.org/downloads/');
  return found;
}

function setUpReader() {
  console.log('1/3 Python reader');
  if (!existsSync(venvPython)) {
    const [command, ...args] = findPython();
    run(command, [...args, '-m', 'venv', '.venv']);
  }
  run(venvPython, [
    ...['-m', 'pip', 'install', '--quiet', '--disable-pip-version-check'],
    ...['-r', 'requirements-dev.txt'],
  ]);
}

function setUpEnvFile() {
  console.log('2/3 Settings file');
  if (!existsSync(envFile)) {
    copyFileSync(join(root, '.env.example'), envFile);
    console.log('    Created .env');
  }
  process.loadEnvFile(envFile);
}

async function setUpDatabase() {
  console.log('3/3 Database');
  const url = new URL(process.env.DATABASE_URL);
  const name = decodeURIComponent(url.pathname.slice(1));
  url.pathname = '/postgres';
  const client = new pg.Client({ connectionString: url.href });
  try {
    await client.connect();
    // The tests empty their database every time, so they get a separate one.
    for (const database of [name, `${name}_test`]) {
      const { rowCount } = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [
        database,
      ]);
      if (!rowCount) await client.query(`CREATE DATABASE ${client.escapeIdentifier(database)}`);
      console.log(`    Database "${database}" is ready`);
    }
  } catch (error) {
    if (error.code === '28P01') {
      stop(
        'PostgreSQL refused the password. Correct DATABASE_URL in .env, then run npm run setup again.',
      );
    }
    if (error.code === 'ECONNREFUSED') {
      stop('PostgreSQL is not running. Start it, then run npm run setup again.');
    }
    stop(`PostgreSQL said: ${error.message}`);
  } finally {
    await client.end().catch(() => {});
  }
}

setUpReader();
setUpEnvFile();
await setUpDatabase();
console.log('\nReady. Start the app with: npm run dev\nThen open http://localhost:3000');
