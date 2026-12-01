import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
export async function launch(options = {}) {
  const dir = options.dir || (await mkdtemp(path.join(tmpdir(), 'aulae-test-')));
  let pgAdmin = null,
    pgSchema = '',
    connection = process.env.TEST_DATABASE_URL || '';
  if (connection) {
    const {
      Client
    } = await import('pg');
    pgAdmin = new Client({
      connectionString: connection
    });
    await pgAdmin.connect();
    pgSchema = 'aulae_test_' + path.basename(dir).replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
    await pgAdmin.query('CREATE SCHEMA IF NOT EXISTS "' + pgSchema + '"');
    const scoped = new URL(connection);
    scoped.searchParams.set('options', '-c search_path=' + pgSchema);
    connection = scoped.href;
  }
  const child = spawn(process.execPath, ['server.js'], {
    cwd: new URL('../', import.meta.url),
    env: {
      ...process.env,
      DATA_DIR: dir,
      DEMO_MODE: 'true',
      NODE_ENV: 'test',
      HOST: '127.0.0.1',
      PORT: '0',
      COOKIE_SECURE: 'false',
      DB_ENGINE: '',
      DATABASE_URL: connection,
      OPENAI_API_KEY: '',
      SMTP_URL: '',
      JITSI_HOST: '',
      ...options.env
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  let log = '';
  child.stderr.on('data', d => log += d);
  const base = await new Promise((ok, no) => {
    const t = setTimeout(() => {
      child.kill();
      no(Error('Timeout ' + log));
    }, 12000);
    child.stdout.on('data', d => {
      const match = d.toString().match(/http:\/\/127\.0\.0\.1:\d+/);
      if (match) {
        clearTimeout(t);
        ok(match[0]);
      }
    });
    child.once('exit', () => {
      clearTimeout(t);
      no(Error('Servidor encerrado ' + log));
    });
  });
  async function call(op, b, auth = {}) {
    const response = await fetch(base + '/api/' + op, {
      method: b === undefined ? 'GET' : 'POST',
      headers: {
        'Content-Type': 'application/json',
        cookie: auth.cookie || '',
        'X-CSRF-Token': auth.csrf || ''
      },
      body: b === undefined ? undefined : JSON.stringify(b)
    });
    return {
      status: response.status,
      data: await response.json(),
      cookie: response.headers.get('set-cookie')?.split(';')[0]
    };
  }
  async function login(profile) {
    const r = await call('login', {
      email: profile.includes('@') ? profile : profile + '@aulae.dev',
      password: 'Aulae2026!'
    });
    if (r.status !== 200) throw Error(JSON.stringify(r.data));
    return {
      cookie: r.cookie,
      csrf: r.data.csrf
    };
  }
  return {
    base,
    dir,
    call,
    login,
    async stop(remove = true) {
      const killed = once(child, 'exit');
      child.kill();
      await killed;
      if (pgAdmin) {
        if (remove) await pgAdmin.query('DROP SCHEMA "' + pgSchema + '" CASCADE');
        await pgAdmin.end();
      }
      if (remove) await rm(dir, {
        recursive: true,
        force: true
      });
    }
  };
}
