import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { launch } from './harness.js';
let h, a, t, s, p;
const call = (op, b, u) => h.call(op, b, u);
const ok = async (op, b, u) => {
  const r = await call(op, b, u);
  assert.equal(r.status, 200, op + ' ' + JSON.stringify(r.data).slice(0, 300));
  return r.data;
};
before(async () => {
  h = await launch();
  [a, t, s, p] = await Promise.all(['admin', 'professor', 'aluno', 'caio'].map(h.login));
});
after(async () => h?.stop());
test('sessão, validação CSRF e autorização do perfil', async () => {
  assert.equal((await call('state')).status, 401);
  assert.equal((await call('settings', {}, {
    cookie: s.cookie
  })).status, 403);
  assert.equal((await call('program', {
    name: 'Curso'
  }, s)).status, 403);
  assert.equal((await ok('state', undefined, s)).subjects.length, 3);
});
test('módulo, progresso, anotação e certificado privado', async () => {
  await ok('progress', {
    lesson: 'lesson-bd',
    done: 1,
    seconds: 12,
    note: 'Chave composta'
  }, s);
  const st = await ok('state', undefined, s);
  assert(st.lessons.some(x => x.id === 'lesson-bd' && x.note === 'Chave composta'));
  const url = h.base + '/api/certificate/' + st.certificates[0].id;
  assert.equal((await fetch(url, {
    headers: {
      cookie: s.cookie
    }
  })).status, 200);
  assert.equal((await fetch(url, {
    headers: {
      cookie: p.cookie
    }
  })).status, 404);
});
test('prova, gabarito privado, correção automática e reenvios', async () => {
  const st = await ok('state', undefined, s);
  assert(st.questions.every(q => !Object.hasOwn(q, 'correct')));
  const {
    id
  } = await ok('begin', {
    task: 'quiz'
  }, s);
  assert.equal((await call('submit', {
    task: 'quiz',
    attempt: id,
    answers: {}
  }, s)).status, 422);
  const result = await ok('submit', {
    task: 'quiz',
    attempt: id,
    answers: {
      q1: 0,
      q2: 0
    }
  }, s);
  assert.equal(result.score, 100);
  assert.equal((await call('submit', {
    task: 'quiz',
    attempt: id,
    answers: {
      q1: 0,
      q2: 0
    }
  }, s)).status, 409);
});
test('trabalho em grupo, envio com anexo e feedback individual', async () => {
  const tk = await ok('task', {
    subject: 'bd',
    title: 'Modelo conjunto',
    body: 'Explique a chave.',
    kind: 'grupo',
    due: new Date(Date.now() + 1000000).toISOString(),
    tries: 1
  }, t);
  const at = await ok('begin', {
    task: tk.id
  }, s);
  await ok('join-work', {
    task: tk.id,
    code: at.id
  }, p);
  const file = await ok('file', {
    kind: 'submission',
    subject: 'bd',
    name: 'modelo.txt',
    mime: 'text/plain',
    base64: Buffer.from('Modelo autoral').toString('base64')
  }, s);
  await ok('submit', {
    task: tk.id,
    attempt: at.id,
    file: file.id,
    body: 'Resultado do grupo'
  }, s);
  await ok('grade', {
    task: tk.id,
    attempt: at.id,
    score: 85,
    feedback: 'Boa justificativa.'
  }, t);
  assert((await ok('state', undefined, p)).attempts.some(x => x.id === at.id && x.score === 85));
});
test('instituição independente e acesso por matrícula', async () => {
  await ok('institution', {
    name: 'Outro campus',
    adminName: 'Outra gestão',
    email: 'outro@escola.test',
    password: 'Aulae2026!'
  }, a);
  const other = await h.login('outro@escola.test');
  assert.equal((await ok('state', undefined, other)).subjects.length, 0);
  assert.equal((await call('thread', {
    room: 'chan-bd'
  }, other)).status, 403);
  assert.equal((await fetch(h.base + '/api/files/guide-bd', {
    headers: {
      cookie: other.cookie
    }
  })).status, 403);
  await ok('unenroll', {
    subject: 'rc',
    uid: 'peer'
  }, a);
  assert.equal((await call('thread', {
    room: 'chan-rc'
  }, p)).status, 403);
  assert.equal((await fetch(h.base + '/api/media/redes.mp4', {
    headers: {
      cookie: p.cookie
    }
  })).status, 403);
  await ok('enroll', {
    subject: 'rc',
    uid: 'peer'
  }, a);
  assert((await ok('state', undefined, p)).subjects.some(x => x.id === 'rc'));
});
test('conversa individual, reação, leitura, denúncia e moderação', async () => {
  const r = await ok('room', {
    kind: 'dm',
    members: ['peer']
  }, s);
  const m = await ok('message', {
    room: r.id,
    body: 'Olá @Caio Lima'
  }, s);
  assert.equal((await call('thread', {
    room: r.id
  }, t)).status, 403);
  await ok('react', {
    room: r.id,
    message: m.id,
    emoji: '👍'
  }, p);
  await ok('read', {
    room: r.id
  }, p);
  const thread = await ok('thread', {
    room: r.id
  }, s);
  assert.equal(thread.reactions.length, 1);
  assert.equal(thread.reads.length, 1);
  await ok('report', {
    room: r.id,
    message: m.id,
    reason: 'Revisar conteúdo'
  }, p);
  const report = (await ok('state', undefined, a)).reports.find(x => x.message === m.id);
  await ok('moderate', {
    report: report.id,
    hide: 1
  }, a);
  assert.equal((await ok('thread', {
    room: r.id
  }, p)).messages[0].hidden, 1);
});
test('sala de espera, quadro branco, chamada e dependências externas', async () => {
  assert.equal((await call('stroke', {
    meeting: 'meet-bd',
    points: [[1, 1], [2, 2]]
  }, s)).status, 403);
  await ok('knock', {
    meeting: 'meet-bd'
  }, s);
  await ok('admit', {
    meeting: 'meet-bd',
    uid: 'student',
    state: 'admitted'
  }, t);
  await ok('stroke', {
    meeting: 'meet-bd',
    points: [[1, 1], [2, 2]]
  }, s);
  assert.equal((await ok('lobby', {
    meeting: 'meet-bd'
  }, t)).strokes.length, 1);
  assert.equal((await call('join-live', {
    meeting: 'meet-bd'
  }, s)).status, 503);
  assert.equal((await call('tutor', {
    subject: 'bd'
  }, s)).status, 503);
  await ok('attendance', {
    subject: 'bd',
    uid: 'student',
    day: '2026-11-25',
    present: 1
  }, t);
  assert((await ok('state', undefined, s)).attendance.length);
});
test('sessão e dados persistem após reiniciar a aplicação', async () => {
  const dir = h.dir;
  await h.stop(false);
  h = await launch({
    dir
  });
  assert((await ok('state', undefined, s)).lessons.some(x => x.note === 'Chave composta'));
});
