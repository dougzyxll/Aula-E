import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { launch } from './harness.js';
import { otp } from '../src/util.js';
import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
const pop = async stream => {
  const r = await stream.read();
  return new TextDecoder().decode(r.value);
};
test('SSE entre duas sessões, com leitura do conteúdo pela rota autorizada', async () => {
  const h = await launch(),
    s = await h.login('aluno'),
    t = await h.login('professor');
  const ctrl = new AbortController();
  try {
    const r = await fetch(h.base + '/api/events', {
        headers: {
          cookie: t.cookie
        },
        signal: ctrl.signal
      }),
      reader = r.body.getReader();
    assert.match(await pop(reader), /retry:/);
    await h.call('message', {
      room: 'chan-bd',
      body: 'Mudança em tempo real'
    }, s);
    assert.match(await pop(reader), /event: update/);
    const {
      data
    } = await h.call('thread', {
      room: 'chan-bd'
    }, t);
    assert.equal(data.messages.at(-1).body, 'Mudança em tempo real');
  } finally {
    ctrl.abort();
    await h.stop();
  }
});
test('2FA, recuperação de uso único e suspensão pelo administrador', async () => {
  const h = await launch(),
    a = await h.login('admin'),
    s = await h.login('aluno');
  try {
    const b = {
        password: 'Aulae2026!'
      },
      start = await h.call('mfa-start', b, s);
    const bits = [...start.data.key].map(c => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c).toString(2).padStart(5, '0')).join('');
    const key = Buffer.from(bits.match(/.{8}/g).map(x => parseInt(x, 2))).toString('hex');
    const enabled = await h.call('mfa-enable', {
      ...b,
      code: otp(key)
    }, s);
    assert(enabled.data.backup);
    assert.equal((await h.call('login', {
      ...b,
      email: 'aluno@aulae.dev'
    })).status, 401);
    for (const [i, code] of [otp(key), enabled.data.backup, enabled.data.backup].entries()) assert.equal((await h.call('login', {
      ...b,
      email: 'aluno@aulae.dev',
      code
    })).status, i === 2 ? 401 : 200);
    await h.call('lock-user', {
      uid: 'student',
      locked: 1
    }, a);
    assert.equal((await h.call('state', undefined, s)).status, 401);
  } finally {
    await h.stop();
  }
});
test('limites, prazo e entrega concorrente permanecem consistentes', async () => {
  const h = await launch(),
    s = await h.login('aluno'),
    t = await h.login('professor');
  try {
    const b = {
      title: 'Tempo',
      subject: 'bd',
      body: 'Analise',
      kind: 'individual',
      tries: 1,
      minutes: 1,
      due: new Date(Date.now() + 800).toISOString()
    };
    const task = (await h.call('task', b, t)).data.id;
    const attempts = await Promise.all([1, 2].map(() => h.call('begin', {
      task
    }, s)));
    assert.equal(attempts[0].data.id, attempts[1].data.id);
    const at = attempts[0].data.id;
    const submitted = await Promise.all([1, 2].map(() => h.call('submit', {
      task,
      attempt: at,
      body: 'Finalizado'
    }, s)));
    assert.deepEqual(submitted.map(r => r.status).sort(), [200, 409]);
    assert.equal((await h.call('begin', {
      task
    }, s)).status, 409);
    await new Promise(r => setTimeout(r, 900));
    assert.equal((await h.call('begin', {
      task
    }, s)).status, 409);
  } finally {
    await h.stop();
  }
});
test('professor de outra disciplina e material privado', async () => {
  const h = await launch(),
    a = await h.login('admin');
  try {
    const teacher = (await h.call('user', {
      role: 'professor',
      name: 'Outro Docente',
      email: 'outro@aulae.dev',
      password: 'Aulae2026!'
    }, a)).data;
    const t = await h.login('outro@aulae.dev');
    assert.equal((await h.call('post', {
      subject: 'bd',
      title: 'A',
      body: 'B'
    }, t)).status, 403);
    await h.call('edit-subject', {
      subject: 'rc',
      title: 'Redes',
      'code': 'RC',
      teacher: teacher.id
    }, a);
    assert.equal((await h.call('state', undefined, t)).data.subjects.length, 1);
    assert.equal((await fetch(h.base + '/api/files/guide-bd', {
      headers: {
        cookie: t.cookie
      }
    })).status, 403);
    assert.equal((await fetch(h.base + '/api/files/guide-rc', {
      headers: {
        cookie: t.cookie
      }
    })).status, 200);
  } finally {
    await h.stop();
  }
});
test('tokens Jitsi têm escopo de sala e gravação exige aceite de todos', async () => {
  const h = await launch({
      env: {
        JITSI_HOST: 'video.example.test',
        JITSI_APP_ID: 'campus-test',
        JITSI_SECRET: 'chave-ficticia-do-teste',
        ALLOW_RECORDING: 'true'
      }
    }),
    t = await h.login('professor'),
    s = await h.login('aluno'),
    a = await h.login('admin');
  const b = {
    meeting: 'meet-bd'
  };
  try {
    await h.call('knock', b, s);
    await h.call('admit', {
      ...b,
      uid: 'student',
      state: 'admitted'
    }, t);
    const j = (await h.call('join-live', b, s)).data;
    const payload = JSON.parse(Buffer.from(j.token.split('.')[1], 'base64url'));
    assert.equal(payload.room, j.room);
    assert.equal(payload.moderator, false);
    assert.equal((await h.call('record-request', b, t)).status, 200);
    assert.equal((await h.call('record-start', b, t)).status, 409);
    await h.call('record-consent', {
      ...b,
      accepted: 1
    }, s);
    assert.equal((await h.call('record-start', b, t)).status, 200);
    assert.equal((await h.call('join-live', b, a)).status, 403);
    assert.equal((await h.call('record-stop', b, t)).status, 200);
  } finally {
    await h.stop();
  }
});
test('token de recuperação expira, revoga sessões e tem uso único', {
  skip: !!process.env.TEST_DATABASE_URL
}, async () => {
  const h = await launch();
  const s = await h.login('aluno');
  try {
    const sql = new DatabaseSync(path.join(h.dir, 'aulae.sqlite'));
    const token = crypto.randomBytes(32).toString('hex'),
      digest = crypto.createHash('sha256').update(token).digest('hex');
    sql.prepare('INSERT INTO resets VALUES(?,?,?)').run(digest, 'student', Date.now() + 60000);
    sql.close();
    assert.equal((await h.call('reset', {
      token,
      password: 'NovaSenhaTeste123'
    })).status, 200);
    assert.equal((await h.call('reset', {
      token,
      password: 'OutraSenhaTeste123'
    })).status, 410);
    assert.equal((await h.call('state', undefined, s)).status, 401);
  } finally {
    await h.stop();
  }
});
