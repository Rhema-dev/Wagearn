import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import { setTimeout as delay } from 'node:timers/promises';
import nextEnv from '@next/env';

nextEnv.loadEnvConfig(process.cwd());
const require = createRequire(import.meta.url);
const args = process.argv.slice(2);
const cli = require.resolve('@playwright/test/cli');

function exitCode(child) {
  return new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('exit', (code) => resolve(code ?? 1));
  });
}

async function localPort() {
  const socket = createServer();
  await new Promise((resolve, reject) => {
    socket.once('error', reject);
    socket.listen(0, '127.0.0.1', resolve);
  });
  const { port } = socket.address();
  await new Promise((resolve) => socket.close(resolve));
  return port;
}

async function ready(origin, server) {
  for (let attempt = 0; attempt < 100 && server.exitCode === null; attempt++) {
    const response = await fetch(origin).catch(() => null);
    if (response?.ok) return;
    await delay(150);
  }
  throw new Error(
    'The local Next.js server for the browser tests did not start. Run npm run build first.',
  );
}

let server;
let runner;
const stop = () => {
  runner?.kill();
  server?.kill();
};
process.once('SIGINT', stop);
process.once('SIGTERM', stop);

try {
  let origin = process.env.WAGEARN_E2E_ORIGIN;
  if (!origin) {
    const port = await localPort();
    origin = `http://127.0.0.1:${port}`;
    server = spawn(
      process.execPath,
      [
        require.resolve('next/dist/bin/next'),
        'start',
        '--hostname',
        '127.0.0.1',
        '--port',
        String(port),
      ],
      { stdio: 'inherit' },
    );
    await ready(origin, server);
  }
  runner = spawn(process.execPath, [cli, 'test', ...args], {
    stdio: 'inherit',
    env: { ...process.env, WAGEARN_E2E_ORIGIN: origin },
  });
  process.exitCode = await exitCode(runner);
} finally {
  stop();
}
