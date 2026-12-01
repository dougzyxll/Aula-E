import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aulae-browser-'));
const child = spawn(process.execPath, ['server.js'], {
  cwd: new URL('../', import.meta.url),
  stdio: 'inherit',
  env: {
    ...process.env,
    DATA_DIR: dir,
    DEMO_MODE: 'true',
    AULAE_BROWSER_TESTS: 'true',
    NODE_ENV: 'test',
    DATABASE_URL: '',
    PORT: process.env.PORT || '3011',
    HOST: '127.0.0.1',
    COOKIE_SECURE: 'false',
    OPENAI_API_KEY: '',
    SMTP_URL: '',
    JITSI_HOST: ''
  }
});
console.log('Abra http://127.0.0.1:' + (process.env.PORT || 3011) + '/__qa e clique em Executar fluxos no navegador.');
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill());
child.on('exit', code => {
  fs.rmSync(dir, {
    recursive: true,
    force: true
  });
  process.exitCode = code || 0;
});
