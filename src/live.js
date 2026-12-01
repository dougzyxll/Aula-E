import crypto from 'node:crypto';
import { all, one, run, postgres } from './db.js';
import { id, now, fail, num, allowed } from './util.js';
import { subject } from './access.js';
export async function live(op, b, u) {
  const m = await one('SELECT * FROM meetings WHERE id=?' + (postgres ? ' FOR UPDATE' : ''), b.meeting);
  if (!m) fail(404, 'Reunião indisponível.');
  const s = await subject(u, m.subject),
    host = u.role === 'admin' || s.teacher === u.id;
  const admission = await one('SELECT state FROM admittances WHERE meeting=? AND uid=?', m.id, u.id);
  const rec = await one('SELECT * FROM recording_requests WHERE meeting=?', m.id);
  const collector = rec?.owner === u.id;
  if (op === 'record-request') {
    if (!host) fail(403, 'Apenas o responsável pode solicitar gravação.');
    if (rec) fail(409, 'Já existe uma solicitação de gravação.');
    if (!process.env.ALLOW_RECORDING?.match(/^true$/)) fail(403, 'Gravações estão desativadas pela instituição.');
    if (u.minor) fail(403, 'A gravação desta sala requer um responsável adulto.');
    await run("INSERT INTO recording_requests VALUES(?,?,'pending',?)", m.id, u.id, now());
    await run('INSERT INTO recording_consents VALUES(?,?,1,?)', m.id, u.id, now());
    return {};
  }
  if (op === 'record-consent') {
    if (!rec || rec.phase !== 'pending' || !host && admission?.state !== 'admitted') fail(403, 'Solicitação indisponível.');
    if (u.minor) fail(403, 'A plataforma não permite gravação com esta conta de menor de idade.');
    await run('INSERT INTO recording_consents VALUES(?,?,?,?) ON CONFLICT(meeting,uid) DO UPDATE SET accepted=excluded.accepted,stamp=excluded.stamp', m.id, u.id, num(b.accepted, 'consentimento', 0, 1), now());
    return {};
  }
  if (op === 'record-start') {
    if (!collector || rec.phase !== 'pending') fail(403, 'Solicitação indisponível.');
    if (await one("SELECT a.uid FROM admittances a JOIN users u ON u.id=a.uid WHERE a.meeting=? AND a.state='admitted' AND (u.minor=1 OR NOT EXISTS(SELECT 1 FROM recording_consents c WHERE c.meeting=a.meeting AND c.uid=a.uid AND c.accepted=1))", m.id)) fail(409, 'Todos os participantes admitidos precisam autorizar. Contas de menores impedem a gravação.');
    await run("UPDATE recording_requests SET phase='recording' WHERE meeting=?", m.id);
    return {};
  }
  if (op === 'record-stop') {
    if (!collector) fail(403, 'Ação reservada ao responsável.');
    await run('DELETE FROM recording_consents WHERE meeting=?', m.id);
    await run('DELETE FROM recording_requests WHERE meeting=?', m.id);
    return {};
  }
  if (op === 'lobby') {
    const consent = rec ? await one('SELECT accepted FROM recording_consents WHERE meeting=? AND uid=?', m.id, u.id) : null;
    return {
      recording: {
        enabled: process.env.ALLOW_RECORDING === 'true',
        phase: rec?.phase || 'off',
        collector,
        consent: consent?.accepted
      },
      state: host ? 'admitted' : admission?.state || 'outside',
      host,
      waiting: host ? await all("SELECT a.uid,u.name FROM admittances a JOIN users u ON u.id=a.uid WHERE a.meeting=? AND a.state='waiting'", m.id) : [],
      strokes: host || admission?.state === 'admitted' ? await all('SELECT id,points FROM strokes WHERE meeting=? ORDER BY id', m.id) : []
    };
  }
  if (op === 'knock') {
    if (!admission || admission.state === 'denied') await run("INSERT INTO admittances VALUES(?,?,'waiting') ON CONFLICT(meeting,uid) DO UPDATE SET state='waiting'", m.id, u.id);
    return {};
  }
  if (op === 'admit') {
    if (!host) fail(403, 'Ação reservada ao responsável pela sala.');
    if (rec?.phase === 'recording') fail(409, 'Encerre a gravação antes de admitir outra pessoa.');
    const state = allowed(b.state, ['admitted', 'denied']);
    await run("UPDATE admittances SET state=? WHERE meeting=? AND uid=? AND state='waiting'", state, m.id, b.uid);
    return {};
  }
  if (!host && admission?.state !== 'admitted') fail(403, 'Aguarde a admissão.');
  if (op === 'stroke') {
    if (!Array.isArray(b.points) || b.points.length < 2 || b.points.length > 400) fail(422, 'Traço inválido.');
    const points = b.points.map(p => [num(p[0], 'x', 0, 1000), num(p[1], 'y', 0, 500)]);
    await run('INSERT INTO strokes VALUES(?,?,?,?)', id(), m.id, u.id, JSON.stringify(points));
    return {};
  }
  if (op === 'join-live') {
    if (rec?.phase === 'recording' && !(await one('SELECT uid FROM recording_consents WHERE meeting=? AND uid=? AND accepted=1', m.id, u.id))) fail(403, 'Sala em gravação. Aguarde o encerramento.');
    const domain = process.env.JITSI_HOST;
    if (!domain || !process.env.JITSI_SECRET || !process.env.JITSI_APP_ID) fail(503, 'O administrador precisa conectar uma instância Jitsi.');
    await run("INSERT INTO admittances VALUES(?,?,'admitted') ON CONFLICT(meeting,uid) DO UPDATE SET state='admitted'", m.id, u.id);
    const enc = x => Buffer.from(JSON.stringify(x)).toString('base64url');
    const stamp = Math.floor(Date.now() / 1000),
      payload = {
        iss: process.env.JITSI_APP_ID,
        aud: 'jitsi',
        sub: domain,
        room: m.room,
        nbf: stamp - 5,
        exp: stamp + 600,
        moderator: host,
        context: {
          user: {
            id: u.id,
            name: u.name,
            affiliation: host ? 'owner' : 'member',
            moderator: host ? 'true' : 'false'
          },
          features: {
            recording: false,
            livestreaming: false
          }
        }
      };
    const data = enc({
      alg: 'HS256',
      typ: 'JWT'
    }) + '.' + enc(payload);
    return {
      host: domain,
      room: m.room,
      token: data + '.' + crypto.createHmac('sha256', process.env.JITSI_SECRET).update(data).digest('base64url')
    };
  }
  if (op === 'arrived') {
    if (u.role === 'aluno') await run('INSERT INTO attendance VALUES(?,?,?,1) ON CONFLICT(subject,uid,day) DO UPDATE SET present=1', m.subject, u.id, now().slice(0, 10));
    return {};
  }
  fail(404, 'Operação desconhecida.');
}
