import { all, one, run, postgres } from './db.js';
import { id, now, fail, str, num, allowed, instant, https } from './util.js';
import { subject, enrolled, audit, notice, notifyClass, permission } from './access.js';
export async function academic(op, b, u) {
  const key = id();
  if (['module', 'lesson', 'post', 'task', 'meeting', 'attendance'].includes(op)) {
    await subject(u, b.subject, true);
    if (op === 'module') await run('INSERT INTO modules VALUES(?,?,?)', key, b.subject, str(b.title, 'módulo'));
    if (op === 'lesson') {
      if (!(await one('SELECT id FROM modules WHERE id=? AND subject=?', b.module, b.subject))) fail(422, 'Confira o módulo.');
      await run('INSERT INTO lessons VALUES(?,?,?,?,?,?,?,?)', key, b.module, str(b.title, 'título'), str(b.body || '', 'conteúdo', 16000, 0), https(b.video), b.captions ? https(b.captions) : '', '', num(b.position || 1, 'ordem', 1, 999));
    }
    if (op === 'post') {
      await run('INSERT INTO posts VALUES(?,?,?,?,?,?)', key, b.subject, u.id, str(b.title, 'título'), str(b.body, 'comunicado', 12000), now());
      await notifyClass(b.subject, b.title, 'subject/' + b.subject + '/publicacoes');
    }
    if (op === 'meeting') {
      await run('INSERT INTO meetings VALUES(?,?,?,?,?,?)', key, b.subject, str(b.title, 'título'), instant(b.starts), num(b.duration, 'duração', 5, 480), id());
      await notifyClass(b.subject, 'Nova aula ao vivo · ' + b.title, 'live/' + key);
    }
    if (op === 'attendance') {
      await enrolled(b.subject, b.uid);
      const day = instant(b.day).slice(0, 10);
      await run('INSERT INTO attendance VALUES(?,?,?,?) ON CONFLICT(subject,uid,day) DO UPDATE SET present=excluded.present', b.subject, b.uid, day, num(b.present, 'presença', 0, 1));
    }
    if (op === 'task') {
      const kind = allowed(b.kind, ['individual', 'grupo', 'prova']),
        due = instant(b.due);
      if (due <= now()) fail(422, 'Escolha um prazo futuro.');
      await run('INSERT INTO tasks VALUES(?,?,?,?,?,?,?,?)', key, b.subject, str(b.title, 'título'), str(b.body, 'orientações', 16000), kind, due, num(b.minutes || 0, 'tempo', 0, 1440), num(b.tries || 1, 'tentativas', 1, 10));
      if (kind === 'prova') {
        if (!Array.isArray(b.questions) || !b.questions.length || b.questions.length > 100) fail(422, 'Inclua entre 1 e 100 questões.');
        for (const [i, q] of b.questions.entries()) {
          const type = allowed(q.kind, ['objetiva', 'vf', 'discursiva']);
          const options = type === 'discursiva' ? [] : type === 'vf' ? ['Verdadeiro', 'Falso'] : q.options;
          if (!Array.isArray(options) || type !== 'discursiva' && (options.length < 2 || options.length > 8)) fail(422, 'Confira as alternativas.');
          await run('INSERT INTO questions VALUES(?,?,?,?,?,?,?)', id(), key, i, type, str(q.prompt, 'enunciado', 4000), JSON.stringify(options.map(o => str(o, 'alternativa', 500))), type === 'discursiva' ? null : num(q.correct, 'gabarito', 0, options.length - 1));
        }
      }
      await notifyClass(b.subject, 'Nova atividade · ' + b.title, 'task/' + key);
    }
    await audit(u, op, key);
    return {
      id: key
    };
  }
  if (op === 'progress') {
    const l = await one('SELECT m.subject FROM lessons l JOIN modules m ON m.id=l.module WHERE l.id=?', b.lesson);
    if (!l) fail(404, 'Aula indisponível.');
    await subject(u, l.subject);
    const previous = await one('SELECT * FROM progress WHERE uid=? AND lesson=?', u.id, b.lesson);
    const done = b.done === undefined ? previous?.done || 0 : num(b.done, 'conclusão', 0, 1);
    await run('INSERT INTO progress VALUES(?,?,?,?,?,?) ON CONFLICT(uid,lesson) DO UPDATE SET seconds=excluded.seconds,done=excluded.done,note=excluded.note,touched=excluded.touched', u.id, b.lesson, num(b.seconds ?? previous?.seconds ?? 0, 'posição', 0, 86400), done, str(b.note ?? previous?.note ?? '', 'anotação', 16000, 0), now());
    if (done && u.role === 'aluno' && !(await one('SELECT l.id FROM lessons l JOIN modules m ON m.id=l.module WHERE m.subject=? AND NOT EXISTS(SELECT 1 FROM progress p WHERE p.lesson=l.id AND p.uid=? AND p.done=1)', l.subject, u.id))) {
      await run('INSERT INTO certificates VALUES(?,?,?,?) ON CONFLICT(subject,uid) DO NOTHING', key, l.subject, u.id, now());
    }
    return {};
  }
  if (op === 'event') {
    if (b.subject) await subject(u, b.subject, true);
    await run('INSERT INTO events VALUES(?,?,?,?,?,?)', key, b.subject || null, u.id, str(b.title, 'título'), instant(b.starts), allowed(b.kind, ['Lembrete', 'Evento', 'Reunião']));
    return {
      id: key
    };
  }
  if (op === 'begin' || op === 'submit' || op === 'join-work' || op === 'grade') {
    const task = await one('SELECT * FROM tasks WHERE id=?' + (postgres ? ' FOR UPDATE' : ''), b.task);
    if (!task) fail(404, 'Atividade indisponível.');
    await subject(u, task.subject, op === 'grade');
    if (op === 'grade') {
      const a = await one('SELECT * FROM attempts WHERE id=? AND task=? AND finished IS NOT NULL', b.attempt, task.id);
      if (!a) fail(404, 'Entrega indisponível.');
      const score = num(b.score, 'nota', 0, 100);
      await run('UPDATE attempts SET score=?,feedback=? WHERE id=?', score, str(b.feedback || '', 'feedback', 8000, 0), a.id);
      for (const {
        uid
      } of [{
        uid: a.uid
      }, ...(await all('SELECT uid FROM collaborators WHERE attempt=?', a.id))]) await notice(uid, 'Correção disponível · ' + task.title, 'task/' + task.id);
      await audit(u, 'grade', a.id);
      return {};
    }
    if (u.role !== 'aluno') fail(403, 'Acesso de estudante necessário.');
    if (task.due <= now()) fail(409, 'Prazo encerrado.');
    const mine = await all('SELECT a.* FROM attempts a WHERE a.task=? AND (a.uid=? OR EXISTS(SELECT 1 FROM collaborators c WHERE c.attempt=a.id AND c.uid=?)) ORDER BY started DESC,seq DESC', task.id, u.id, u.id);
    const active = mine.find(a => !a.finished && a.expires > now());
    if (op === 'begin') {
      if (active) return {
        id: active.id
      };
      if (mine.length >= task.tries) fail(409, 'Limite de tentativas atingido.');
      const expiry = task.minutes ? new Date(Math.min(Date.parse(task.due), Date.now() + task.minutes * 60000)).toISOString() : task.due;
      await run('INSERT INTO attempts(id,task,uid,seq,started,expires) VALUES(?,?,?,?,?,?)', key, task.id, u.id, mine.length + 1, now(), expiry);
      return {
        id: key
      };
    }
    if (op === 'join-work') {
      if (task.kind !== 'grupo' || mine.length >= task.tries || active) fail(409, 'Já existe uma tentativa ou o limite foi atingido.');
      const a = await one('SELECT * FROM attempts WHERE task=? AND id=? AND finished IS NULL AND expires>?', task.id, str(b.code, 'código do grupo'), now());
      if (!a) fail(404, 'Código de grupo indisponível.');
      await run('INSERT INTO collaborators VALUES(?,?)', a.id, u.id);
      return {};
    }
    if (!active || active.id !== b.attempt) fail(409, 'A tentativa expirou ou já foi entregue.');
    if (active.uid !== u.id) fail(403, 'A entrega é enviada pelo responsável do grupo.');
    let score = null;
    if (task.kind === 'prova') {
      const qs = await all('SELECT * FROM questions WHERE task=? ORDER BY pos', task.id);
      let hits = 0;
      for (const q of qs) {
        const val = b.answers?.[q.id];
        const answer = q.kind === 'discursiva' ? str(val, 'resposta', 8000) : String(num(val, 'alternativa', 0, JSON.parse(q.options).length - 1));
        await run('INSERT INTO answers VALUES(?,?,?)', active.id, q.id, answer);
        if (q.kind !== 'discursiva' && Number(answer) === q.correct) hits++;
      }
      if (qs.every(q => q.kind !== 'discursiva')) score = Math.round(100 * hits / qs.length);
    }
    if (b.file && !(await one("SELECT id FROM files WHERE id=? AND subject=? AND owner=? AND kind='submission'", b.file, task.subject, u.id))) fail(403, 'Anexo indisponível.');
    const body = str(b.body || '', 'resposta', 30000, task.kind === 'prova' || b.file ? 0 : 1);
    await run('UPDATE attempts SET finished=?,body=?,file=?,score=? WHERE id=?', now(), body, b.file || null, score, active.id);
    const course = await subject(u, task.subject);
    await notice(course.teacher, 'Nova entrega · ' + task.title, 'task/' + task.id);
    return {
      score
    };
  }
  if (op === 'attempt-detail') {
    const a = await one('SELECT a.*,t.subject FROM attempts a JOIN tasks t ON t.id=a.task WHERE a.id=?', b.attempt);
    if (!a) fail(404, 'Entrega indisponível.');
    await subject(u, a.subject);
    if (u.role === 'aluno' && a.uid !== u.id && !(await one('SELECT uid FROM collaborators WHERE attempt=? AND uid=?', a.id, u.id))) fail(403, 'Entrega privada.');
    return {
      answers: await all('SELECT q.prompt,a.value,q.options,q.kind FROM answers a JOIN questions q ON q.id=a.question WHERE a.attempt=? ORDER BY q.pos', a.id)
    };
  }
  fail(404, 'Operação acadêmica desconhecida.');
}
