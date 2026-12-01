import { all, one, run } from './db.js';
import { room, subject, peers, notice, audit } from './access.js';
import { id, now, str, allowed, fail } from './util.js';
export const connections = new Map();
export const heartbeat = uid => run('INSERT INTO presence VALUES(?,?) ON CONFLICT(uid) DO UPDATE SET last_seen=excluded.last_seen', uid, Date.now());
export function wake(tenant, target = 'state') {
  for (const c of connections.values()) if (c.tenant === tenant) c.res.write('event: update\ndata: ' + JSON.stringify({
    target
  }) + '\n\n');
}
export async function chat(op, b, u) {
  if (op === 'room') {
    const kind = allowed(b.kind, ['dm', 'group', 'channel']),
      rid = id();
    let members = [],
      title,
      pair = null;
    if (kind === 'channel') {
      await subject(u, b.subject, true);
      title = str(b.title, 'nome do canal', 80);
    } else {
      const others = Array.isArray(b.members) ? [...new Set(b.members)].filter(i => i !== u.id) : [];
      if (!others.length || others.length > 40 || kind === 'dm' && others.length !== 1) fail(422, 'Selecione os participantes.');
      const candidates = await peers(u);
      if (others.some(uid => !candidates.some(p => p.id === uid))) fail(403, 'Participante indisponível.');
      members = [u.id, ...others];
      title = kind === 'dm' ? 'Conversa direta' : str(b.title, 'grupo', 80);
      if (kind === 'dm') {
        pair = members.slice().sort().join(':');
        const existing = await one('SELECT id FROM rooms WHERE pair=?', pair);
        if (existing) return existing;
      }
    }
    await run('INSERT INTO rooms VALUES(?,?,?,?,?,?)', rid, u.tenant, kind === 'channel' ? b.subject : null, kind, title, pair);
    for (const uid of members) await run('INSERT INTO members VALUES(?,?)', rid, uid);
    return {
      id: rid
    };
  }
  const r = await room(u, b.room);
  if (op === 'thread') {
    const query = str(b.search || '', 'busca', 200, 0);
    const messages = await all(`SELECT m.id,m.uid,u.name,m.body,m.created,m.pinned,m.hidden,m.reply,m.file,f.name AS filename FROM messages m JOIN users u ON u.id=m.uid LEFT JOIN files f ON f.id=m.file WHERE m.room=? AND (m.hidden=0 OR ?='') AND LOWER(m.body) LIKE ? ORDER BY m.created DESC LIMIT 200`, r.id, query, '%' + query.toLowerCase() + '%');
    const participants = r.subject ? await all('SELECT u.id,u.name FROM users u WHERE u.id=(SELECT teacher FROM subjects WHERE id=?) OR EXISTS(SELECT 1 FROM enrollments e WHERE e.uid=u.id AND e.subject=?)', r.subject, r.subject) : await all('SELECT u.id,u.name FROM users u JOIN members m ON m.uid=u.id WHERE m.room=?', r.id);
    const present = new Set((await all('SELECT p.uid FROM presence p JOIN users v ON v.id=p.uid WHERE v.tenant=? AND p.last_seen>?', u.tenant, Date.now() - 35000)).map(x => x.uid));
    const typing = new Set((await all('SELECT uid FROM typing_status WHERE room=? AND expires>?', r.id, Date.now())).map(x => x.uid));
    return {
      messages: messages.reverse().map(m => m.hidden ? {
        ...m,
        body: 'Mensagem removida pela moderação.',
        file: null,
        filename: null
      } : m),
      participants: participants.map(p => ({
        ...p,
        online: present.has(p.id),
        typing: typing.has(p.id)
      })),
      reactions: await all('SELECT x.* FROM reactions x JOIN messages m ON m.id=x.message WHERE m.room=? AND m.hidden=0', r.id),
      reads: await all('SELECT uid,stamp FROM reads WHERE room=?', r.id)
    };
  }
  if (op === 'typing') {
    await run('INSERT INTO typing_status VALUES(?,?,?) ON CONFLICT(uid,room) DO UPDATE SET expires=excluded.expires', u.id, r.id, Date.now() + 4500);
    return {};
  }
  if (op === 'read') {
    await run('INSERT INTO reads VALUES(?,?,?) ON CONFLICT(room,uid) DO UPDATE SET stamp=excluded.stamp', r.id, u.id, now());
    return {};
  }
  if (op === 'message') {
    const body = str(b.body || '', 'mensagem', 8000, b.file ? 0 : 1),
      mid = id();
    if (b.reply && !(await one('SELECT id FROM messages WHERE room=? AND id=? AND hidden=0', r.id, b.reply))) fail(422, 'Resposta indisponível.');
    if (b.file && !(await one("SELECT id FROM files WHERE id=? AND room=? AND owner=? AND kind='chat'", b.file, r.id, u.id))) fail(403, 'Anexo indisponível.');
    await run('INSERT INTO messages(id,room,uid,body,reply,file,created) VALUES(?,?,?,?,?,?,?)', mid, r.id, u.id, body, b.reply || null, b.file || null, now());
    const recipients = r.subject ? (await all('SELECT uid FROM enrollments WHERE subject=? UNION SELECT teacher AS uid FROM subjects WHERE id=?', r.subject, r.subject)).map(x => x.uid) : (await all('SELECT uid FROM members WHERE room=?', r.id)).map(x => x.uid);
    for (const uid of recipients.filter(x => x !== u.id)) {
      const p = await one('SELECT name FROM users WHERE id=?', uid);
      if (!r.subject || body.toLowerCase().includes('@' + p.name.toLowerCase())) await notice(uid, 'Mensagem de ' + u.name, 'chat/' + r.id);
    }
    await run('DELETE FROM typing_status WHERE room=? AND uid=?', r.id, u.id);
    return {
      id: mid
    };
  }
  const m = await one('SELECT * FROM messages WHERE id=? AND room=? AND hidden=0', b.message, r.id);
  if (!m) fail(404, 'Mensagem indisponível.');
  if (op === 'react') {
    const emoji = allowed(b.emoji, ['👍', '💡', '❤️', '✅']);
    if (await one('SELECT uid FROM reactions WHERE message=? AND uid=? AND emoji=?', m.id, u.id, emoji)) await run('DELETE FROM reactions WHERE message=? AND uid=? AND emoji=?', m.id, u.id, emoji);else await run('INSERT INTO reactions VALUES(?,?,?)', m.id, u.id, emoji);
    return {};
  }
  if (op === 'report') {
    await run('INSERT INTO reports VALUES(?,?,?,?,0)', id(), m.id, u.id, str(b.reason, 'motivo', 1500));
    return {};
  }
  if (op === 'pin') {
    if (r.subject) await subject(u, r.subject, true);
    await run('UPDATE messages SET pinned=? WHERE id=?', m.pinned ? 0 : 1, m.id);
    return {};
  }
  fail(404, 'Operação desconhecida.');
}
