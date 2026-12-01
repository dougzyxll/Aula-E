import { all, one, run } from './db.js';
import { id, now, fail } from './util.js';
export const canManage = u => u.role === 'admin' || u.role === 'professor';
export async function subjects(u) {
  return all(`SELECT s.*,c.name AS cohort,p.name AS program,u.name AS teacher_name FROM subjects s JOIN classes c ON c.id=s.class JOIN programs p ON p.id=c.program JOIN users u ON u.id=s.teacher WHERE p.tenant=? AND (?='admin' OR s.teacher=? OR EXISTS(SELECT 1 FROM enrollments e WHERE e.subject=s.id AND e.uid=?)) ORDER BY s.code`, u.tenant, u.role, u.id, u.id);
}
export async function subject(u, s, write = false) {
  const row = (await subjects(u)).find(x => x.id === s);
  if (!row || write && u.role !== 'admin' && row.teacher !== u.id) fail(403, 'Sem acesso a esta disciplina.');
  return row;
}
export async function room(u, r) {
  const row = await one('SELECT * FROM rooms WHERE id=? AND tenant=?', r, u.tenant);
  if (!row) fail(403, 'Conversa indisponível.');
  if (row.subject) await subject(u, row.subject);else if (!(await one('SELECT uid FROM members WHERE room=? AND uid=?', r, u.id))) fail(403, 'Conversa indisponível.');
  return row;
}
export async function peers(u) {
  return all(`SELECT DISTINCT v.id,v.name,v.role FROM users v WHERE v.tenant=? AND (v.id=? OR ?='admin' OR EXISTS(SELECT 1 FROM subjects s WHERE (s.teacher=? OR EXISTS(SELECT 1 FROM enrollments e WHERE e.subject=s.id AND e.uid=?)) AND (s.teacher=v.id OR EXISTS(SELECT 1 FROM enrollments e WHERE e.subject=s.id AND e.uid=v.id)))) ORDER BY v.name`, u.tenant, u.id, u.role, u.id, u.id);
}
export async function enrolled(s, uid) {
  if (!(await one('SELECT uid FROM enrollments WHERE subject=? AND uid=?', s, uid))) fail(422, 'Estudante fora da disciplina.');
}
export const audit = (u, action, target) => run('INSERT INTO audit VALUES(?,?,?,?,?,?)', id(), u.tenant, u.id, action, target, now());
export const notice = (uid, title, target) => run('INSERT INTO notices VALUES(?,?,?,?,0,?)', id(), uid, title, target, now());
export async function notifyClass(s, title, target) {
  for (const e of await all('SELECT uid FROM enrollments WHERE subject=?', s)) await notice(e.uid, title, target);
}
export const publicUser = ({
  id,
  name,
  email,
  role,
  goal,
  gamify,
  theme,
  minor,
  totp
}) => ({
  id,
  name,
  email,
  role,
  goal,
  gamify,
  theme,
  minor,
  mfa: !!totp
});
export async function permission(u, cap) {
  if (u.role !== 'admin' && !(u.role === 'professor' && (await one('SELECT uid FROM permissions WHERE uid=? AND capability=?', u.id, cap)))) fail(403, 'Permissão insuficiente.');
}
