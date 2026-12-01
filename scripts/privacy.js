import { removeObject } from '../src/objects.js';
// Rotina administrativa de manutenção. Usa a conexão e os controles do operador.
import { migrate, transaction, run, all, one } from '../src/db.js';
import { now, id, secret, password } from '../src/util.js';
await migrate();
const [mode, email] = process.argv.slice(2);
await transaction(async () => {
  if (mode === 'prune') {
    const days = Number(process.env.NOTICE_RETENTION_DAYS || 180);
    if (!Number.isInteger(days) || days < 1) throw Error('Configure NOTICE_RETENTION_DAYS com um inteiro positivo.');
    const cutoff = new Date(Date.now() - days * 86400000).toISOString();
    await run('DELETE FROM sessions WHERE expires<?', Date.now());
    await run('DELETE FROM resets WHERE expires<?', Date.now());
    await run('DELETE FROM notices WHERE seen=1 AND created<?', cutoff);
    const orphaned = await all("SELECT href FROM files WHERE href LIKE 's3:%' AND kind IN ('chat','submission') AND created<? AND NOT EXISTS(SELECT 1 FROM attempts a WHERE a.file=files.id) AND NOT EXISTS(SELECT 1 FROM messages m WHERE m.file=files.id)", cutoff);
    for (const file of orphaned) await removeObject(file.href);
    await run("DELETE FROM files WHERE kind IN ('chat','submission') AND created<? AND NOT EXISTS(SELECT 1 FROM attempts a WHERE a.file=files.id) AND NOT EXISTS(SELECT 1 FROM messages m WHERE m.file=files.id)", cutoff);
    console.log('Manutenção concluída.');
    return;
  }
  if (mode === 'anonymize' && email && process.argv.includes('--confirm')) {
    const user = await one('SELECT * FROM users WHERE email=?', email.toLowerCase());
    if (!user) throw Error('Conta não encontrada.');
    if (user.role !== 'aluno') throw Error('A anonimização automática atende apenas contas de estudantes.');
    await run('INSERT INTO access_locks VALUES(?,?) ON CONFLICT(uid) DO NOTHING', user.id, now());
    for (const table of ['sessions', 'resets', 'reads', 'progress', 'notices', 'enrollments', 'reactions']) await run('DELETE FROM ' + table + ' WHERE uid=?', user.id);
    await run("UPDATE users SET name='Estudante anonimizado',email=?,password=?,minor=0,totp=NULL,backup=NULL WHERE id=?", id() + '@invalid.local', password(secret()), user.id);
    await run("UPDATE messages SET body='',file=NULL,hidden=1,pinned=0 WHERE uid=?", user.id);
    for (const file of await all("SELECT href FROM files WHERE owner=? AND href LIKE 's3:%'", user.id)) await removeObject(file.href);
    await run("UPDATE files SET body='',href='',name='Arquivo removido' WHERE owner=?", user.id);
    await run("UPDATE attempts SET body='',feedback='',file=NULL WHERE uid=?", user.id);
    await run("DELETE FROM answers WHERE attempt IN (SELECT id FROM attempts WHERE uid=?)", user.id);
    await run("DELETE FROM events WHERE uid=? AND subject IS NULL", user.id);
    await run("DELETE FROM strokes WHERE uid=?", user.id);
    await run("UPDATE reports SET reason='Conteúdo anonimizado' WHERE reporter=?", user.id);
    await run('INSERT INTO audit VALUES(?,?,?,?,?,?)', id(), user.tenant, user.id, 'privacy.anonymized', user.id, now());
    console.log('Conta anonimizada e bloqueada.');
    return;
  }
  throw Error('Use prune ou anonymize EMAIL --confirm, após validar a identidade e a retenção institucional.');
});
process.exit(0);
