import { all, one } from './db.js';
import { subjects, peers, publicUser, canManage } from './access.js';
export async function state(u) {
  const courses = await subjects(u),
    ids = courses.map(x => x.id);
  const marks = ids.map(() => '?').join(',') || 'NULL';
  const within = (sql, ...args) => all(sql.replace('$S', marks), ...ids, ...args);
  const lessons = await all(`SELECT l.*,m.subject,m.title AS module_name,COALESCE(p.seconds,0) AS seconds,COALESCE(p.done,0) AS done,COALESCE(p.note,'') AS note,p.touched FROM lessons l JOIN modules m ON m.id=l.module LEFT JOIN progress p ON p.lesson=l.id AND p.uid=? WHERE m.subject IN (${marks}) ORDER BY m.title,l.position,l.title`, u.id, ...ids);
  const attempts = await within(`SELECT a.*,t.subject,t.title,t.kind,u.name AS student FROM attempts a JOIN tasks t ON t.id=a.task JOIN users u ON u.id=a.uid WHERE t.subject IN ($S) AND (a.uid=? OR EXISTS(SELECT 1 FROM collaborators c WHERE c.attempt=a.id AND c.uid=?) OR ?=1) ORDER BY a.started DESC`, u.id, u.id, canManage(u) ? 1 : 0);
  return {
    user: publicUser(u),
    institution: await one('SELECT * FROM institutions WHERE id=?', u.tenant),
    subjects: courses,
    lessons,
    attempts,
    programs: await all('SELECT * FROM programs WHERE tenant=? ORDER BY name', u.tenant),
    classes: await all('SELECT c.* FROM classes c JOIN programs p ON p.id=c.program WHERE p.tenant=? ORDER BY c.name', u.tenant),
    people: u.role === 'admin' ? await all('SELECT u.id,u.name,u.email,u.role,u.minor,CASE WHEN l.uid IS NULL THEN 0 ELSE 1 END AS locked FROM users u LEFT JOIN access_locks l ON l.uid=u.id WHERE u.tenant=? ORDER BY u.name', u.tenant) : await peers(u),
    enrollmentCandidates: u.role === 'professor' && (await one("SELECT uid FROM permissions WHERE uid=? AND capability='matriculas'", u.id)) ? await all("SELECT id,name FROM users WHERE tenant=? AND role='aluno' ORDER BY name", u.tenant) : [],
    permissions: await all('SELECT p.* FROM permissions p JOIN users v ON v.id=p.uid WHERE v.tenant=? AND (?=1 OR v.id=?)', u.tenant, u.role === 'admin' ? 1 : 0, u.id),
    modules: await within('SELECT * FROM modules WHERE subject IN ($S) ORDER BY title'),
    enrollment: await within('SELECT e.*,u.name FROM enrollments e JOIN users u ON u.id=e.uid WHERE e.subject IN ($S) ORDER BY u.name'),
    tasks: await within('SELECT * FROM tasks WHERE subject IN ($S) ORDER BY due'),
    questions: await within('SELECT q.id,q.task,q.kind,q.prompt,q.options,q.pos FROM questions q JOIN tasks t ON t.id=q.task WHERE t.subject IN ($S) ORDER BY q.pos'),
    posts: await within('SELECT p.*,u.name FROM posts p JOIN users u ON u.id=p.author WHERE p.subject IN ($S) ORDER BY p.created DESC'),
    meetings: await within('SELECT id,subject,title,starts,duration FROM meetings WHERE subject IN ($S) ORDER BY starts'),
    materials: await within("SELECT id,subject,name,mime,folder,created FROM files WHERE subject IN ($S) AND kind='material' ORDER BY folder,name"),
    rooms: await within("SELECT DISTINCT r.id,CASE WHEN r.kind='dm' THEN (SELECT u.name FROM members peer JOIN users u ON u.id=peer.uid WHERE peer.room=r.id AND peer.uid<>m.uid LIMIT 1) ELSE r.title END AS title,r.kind,r.subject FROM rooms r LEFT JOIN members m ON m.room=r.id WHERE (r.subject IN ($S) OR m.uid=?) AND r.tenant=? ORDER BY title", u.id, u.tenant),
    events: await within('SELECT * FROM events WHERE subject IN ($S) OR (subject IS NULL AND uid=?) ORDER BY starts', u.id),
    attendance: await within('SELECT a.*,v.name FROM attendance a JOIN users v ON v.id=a.uid WHERE a.subject IN ($S) AND (a.uid=? OR ?=1) ORDER BY day DESC', u.id, canManage(u) ? 1 : 0),
    certificates: await within('SELECT * FROM certificates WHERE subject IN ($S) AND uid=?', u.id),
    notices: await all('SELECT * FROM notices WHERE uid=? ORDER BY created DESC LIMIT 100', u.id),
    audit: u.role === 'admin' ? await all('SELECT a.*,u.name FROM audit a JOIN users u ON u.id=a.actor WHERE a.tenant=? ORDER BY stamp DESC LIMIT 150', u.tenant) : [],
    reports: canManage(u) ? await within('SELECT r.*,m.body,m.room FROM reports r JOIN messages m ON m.id=r.message JOIN rooms c ON c.id=m.room WHERE (c.subject IN ($S) OR (?=1 AND c.tenant=?)) AND r.resolved=0', u.role === 'admin' ? 1 : 0, u.tenant) : [],
    services: {
      video: !!(process.env.JITSI_HOST && process.env.JITSI_APP_ID && process.env.JITSI_SECRET),
      ai: !!process.env.OPENAI_API_KEY,
      email: !!process.env.SMTP_URL
    }
  };
}
