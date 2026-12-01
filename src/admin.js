import { one, all, run } from './db.js';
import { id, str, now, email, password, num, allowed, fail } from './util.js';
import { permission, subject, audit, notice } from './access.js';
export async function admin(op, b, u) {
  const key = id();
  if (op === 'settings') {
    await run('UPDATE users SET goal=?,gamify=?,theme=? WHERE id=?', num(b.goal, 'meta', 1, 30), num(b.gamify, 'conquistas', 0, 1), allowed(b.theme, ['light', 'dark', 'system']), u.id);
    return {};
  }
  if (op === 'read-notices') {
    await run('UPDATE notices SET seen=1 WHERE uid=?', u.id);
    return {};
  }
  if (op === 'moderate') {
    const report = await one('SELECT r.*,m.room,c.subject,c.tenant FROM reports r JOIN messages m ON m.id=r.message JOIN rooms c ON c.id=m.room WHERE r.id=?', b.report);
    if (!report || report.tenant !== u.tenant) fail(403, 'Denúncia indisponível.');
    if (report.subject) await subject(u, report.subject, true);else if (u.role !== 'admin') fail(403, 'Acesso restrito à administração.');
    if (num(b.hide, 'ação', 0, 1)) await run("UPDATE messages SET hidden=1,pinned=0 WHERE id=?", report.message);
    await run('UPDATE reports SET resolved=1 WHERE id=?', report.id);
    await audit(u, op, report.id);
    return {};
  }
  if (op === 'enroll' || op === 'unenroll') {
    await permission(u, 'matriculas');
    await subject(u, b.subject, true);
    if (!(await one("SELECT id FROM users WHERE id=? AND tenant=? AND role='aluno'", b.uid, u.tenant))) fail(422, 'Aluno inválido.');
    if (op === 'enroll') await run('INSERT INTO enrollments VALUES(?,?) ON CONFLICT(subject,uid) DO NOTHING', b.subject, b.uid);else await run('DELETE FROM enrollments WHERE subject=? AND uid=?', b.subject, b.uid);
    await audit(u, op, b.uid);
    return {};
  }
  if (u.role !== 'admin') fail(403, 'Acesso administrativo necessário.');
  if (op === 'edit-user' || op === 'lock-user') {
    const target = await one('SELECT * FROM users WHERE id=? AND tenant=?', b.uid, u.tenant);
    if (!target) fail(404, 'Pessoa indisponível.');
    if (op === 'edit-user') await run('UPDATE users SET name=?,email=?,minor=? WHERE id=?', str(b.name, 'nome'), email(b.email), num(b.minor, 'menor de idade', 0, 1), target.id);else {
      if (target.id === u.id) fail(422, 'Não é possível suspender a própria conta.');
      if (num(b.locked, 'suspensão', 0, 1)) {
        await run('INSERT INTO access_locks VALUES(?,?) ON CONFLICT(uid) DO NOTHING', target.id, now());
        await run('DELETE FROM sessions WHERE uid=?', target.id);
        await run('DELETE FROM resets WHERE uid=?', target.id);
      } else await run('DELETE FROM access_locks WHERE uid=?', target.id);
    }
    await audit(u, op, target.id);
    return {};
  } else if (op === 'edit-subject') {
    await subject(u, b.subject, true);
    if (!(await one("SELECT id FROM users WHERE id=? AND tenant=? AND role='professor'", b.teacher, u.tenant))) fail(422, 'Docente inválido.');
    await run('UPDATE subjects SET title=?,code=?,teacher=? WHERE id=?', str(b.title, 'disciplina'), str(b.code, 'código', 20), b.teacher, b.subject);
    await audit(u, op, b.subject);
    return {};
  } else if (op === 'institution') {
    await run('INSERT INTO institutions VALUES(?,?)', key, str(b.name, 'instituição'));
    await run("INSERT INTO users(id,tenant,name,email,role,password) VALUES(?,?,?,?,'admin',?)", id(), key, str(b.adminName, 'administrador'), email(b.email), password(b.password));
  } else if (op === 'rename-institution') {
    await run('UPDATE institutions SET name=? WHERE id=?', str(b.name, 'instituição'), u.tenant);
  } else if (op === 'user') {
    await run('INSERT INTO users(id,tenant,name,email,role,password,minor) VALUES(?,?,?,?,?,?,?)', key, u.tenant, str(b.name, 'nome'), email(b.email), allowed(b.role, ['professor', 'aluno', 'admin']), password(b.password), num(b.minor || 0, 'menor de idade', 0, 1));
  } else if (op === 'program') {
    await run('INSERT INTO programs VALUES(?,?,?)', key, u.tenant, str(b.name, 'curso'));
  } else if (op === 'class') {
    if (!(await one('SELECT id FROM programs WHERE id=? AND tenant=?', b.program, u.tenant))) fail(422, 'Curso inválido.');
    await run('INSERT INTO classes VALUES(?,?,?)', key, b.program, str(b.name, 'turma'));
  } else if (op === 'subject') {
    if (!(await one('SELECT c.id FROM classes c JOIN programs p ON p.id=c.program WHERE c.id=? AND p.tenant=?', b.class, u.tenant)) || !(await one("SELECT id FROM users WHERE id=? AND tenant=? AND role='professor'", b.teacher, u.tenant))) fail(422, 'Confira turma e docente.');
    await run('INSERT INTO subjects VALUES(?,?,?,?,?,?)', key, b.class, str(b.title, 'disciplina'), str(b.code, 'código', 20), b.teacher, 'green');
    await run("INSERT INTO rooms(id,tenant,subject,kind,title) VALUES(?,?,?,'channel','Geral')", id(), u.tenant, key);
  } else if (op === 'permission') {
    if (!(await one("SELECT id FROM users WHERE id=? AND tenant=? AND role='professor'", b.uid, u.tenant))) fail(422, 'Docente inválido.');
    const cap = allowed(b.capability, ['matriculas']);
    if (num(b.enabled, 'permissão', 0, 1)) await run('INSERT INTO permissions VALUES(?,?) ON CONFLICT(uid,capability) DO NOTHING', b.uid, cap);else await run('DELETE FROM permissions WHERE uid=? AND capability=?', b.uid, cap);
  } else fail(404, 'Operação desconhecida.');
  await audit(u, op, key);
  return {
    id: key
  };
}
