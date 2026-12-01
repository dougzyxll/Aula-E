import { one, run, transaction, postgres, all } from './db.js';
import { demo, password, now, id, email } from './util.js';
export async function seed() {
  await transaction(async () => {
    if (postgres) await all('SELECT pg_advisory_xact_lock(727406)');
    if (await one('SELECT id FROM institutions LIMIT 1')) {
      if (!demo && (await one("SELECT id FROM users WHERE id='admin' AND email='admin@aulae.dev'"))) throw Error('Use um banco separado para produção. Esta instalação contém o seed demonstrativo.');
      return;
    }
    const tenant = 'campus';
    await run('INSERT INTO institutions VALUES(?,?)', tenant, process.env.CAMPUS_NAME || 'Instituto Horizonte');
    if (!demo) {
      if (!process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD) throw Error('Configure ADMIN_EMAIL e ADMIN_PASSWORD para a primeira instalação.');
      await run('INSERT INTO users(id,tenant,name,email,role,password) VALUES(?,?,?,?,?,?)', id(), tenant, 'Administração', email(process.env.ADMIN_EMAIL), 'admin', password(process.env.ADMIN_PASSWORD));
      return;
    }
    const hash = password('Aulae2026!');
    for (const [uid, name, mail, role] of [['student', 'Lia Martins', 'aluno', 'aluno'], ['teacher', 'Marina Costa', 'professor', 'professor'], ['admin', 'Alex Ribeiro', 'admin', 'admin'], ['peer', 'Caio Lima', 'caio', 'aluno']]) await run('INSERT INTO users(id,tenant,name,email,role,password) VALUES(?,?,?,?,?,?)', uid, tenant, name, mail + '@aulae.dev', role, hash);
    await run("INSERT INTO programs VALUES('ads','campus','Análise e Desenvolvimento de Sistemas')");
    await run("INSERT INTO classes VALUES('ads2','ads','ADS · Turma A')");
    const date = days => {
      const d = new Date();
      d.setUTCDate(d.getUTCDate() + days);
      d.setUTCHours(22, 0, 0, 0);
      return d.toISOString();
    };
    const units = [['bd', 'Banco de Dados', 'BD204', 'green', 'modelagem', 'Do requisito ao modelo relacional', 'Entidades, chaves e relacionamentos na matrícula de estudantes.', 'Modele a matrícula', 'Desenhe um modelo com estudantes, disciplinas e matrículas. Justifique a escolha da chave primária.'], ['ux', 'Design de Interfaces', 'DI202', 'violet', 'interfaces', 'Formulários que orientam o usuário', 'Rótulos, validação acessível e feedback em um formulário de inscrição.', 'Revise um formulário', 'Analise os rótulos, o foco e as mensagens de erro de um formulário de inscrição.'], ['rc', 'Redes de Computadores', 'RC201', 'blue', 'redes', 'O caminho de uma requisição', 'DNS, conexões seguras e a resposta HTTP de uma página.', 'Descreva uma requisição', 'Explique o caminho percorrido pelo navegador ao solicitar uma página.']];
    for (const [i, [s, name, code, color, asset, title, body, task, prompt]] of units.entries()) {
      await run('INSERT INTO subjects VALUES(?,?,?,?,?,?)', s, 'ads2', name, code, 'teacher', color);
      for (const uid of ['student', 'peer']) await run('INSERT INTO enrollments VALUES(?,?)', s, uid);
      await run('INSERT INTO modules VALUES(?,?,?)', 'mod-' + s, s, 'Fundamentos');
      await run('INSERT INTO lessons VALUES(?,?,?,?,?,?,?,?)', 'lesson-' + s, 'mod-' + s, title, body, '/api/media/' + asset + '.mp4', '/api/media/' + asset + '.vtt', '/api/media/' + asset + '.jpg', 1);
      await run('INSERT INTO files(id,owner,subject,kind,name,mime,folder,href,created) VALUES(?,?,?,?,?,?,?,?,?)', 'guide-' + s, 'teacher', s, 'material', 'Guia de prática · ' + name + '.pdf', 'application/pdf', 'Guias de prática', 'asset:' + asset + '.pdf', now());
      await run('INSERT INTO rooms(id,tenant,subject,kind,title) VALUES(?,?,?,?,?)', 'chan-' + s, tenant, s, 'channel', 'Geral');
      await run('INSERT INTO messages(id,room,uid,body,created) VALUES(?,?,?,?,?)', id(), 'chan-' + s, 'teacher', 'O guia de prática da aula está na biblioteca. Podem trazer suas dúvidas aqui.', now());
      await run('INSERT INTO tasks VALUES(?,?,?,?,?,?,?,?)', 'task-' + s, s, task, prompt, 'individual', date(i + 2), 0, 2);
      await run('INSERT INTO meetings VALUES(?,?,?,?,?,?)', 'meet-' + s, s, ['Plantão de modelagem', 'Revisão de interfaces', 'Laboratório de redes'][i], date(i + 1), 45, id());
    }
    await run('INSERT INTO tasks VALUES(?,?,?,?,?,?,?,?)', 'quiz', 'bd', 'Chaves e relacionamentos', 'Confira sua compreensão do modelo relacional.', 'prova', date(6), 15, 2);
    await run('INSERT INTO questions VALUES(?,?,?,?,?,?,?)', 'q1', 'quiz', 0, 'objetiva', 'Qual campo identifica uma linha de maneira única?', JSON.stringify(['Chave primária', 'Descrição', 'Nome de exibição']), 0);
    await run('INSERT INTO questions VALUES(?,?,?,?,?,?,?)', 'q2', 'quiz', 1, 'vf', 'Uma matrícula pode relacionar um estudante a uma disciplina.', JSON.stringify(['Verdadeiro', 'Falso']), 0);
    await run('INSERT INTO posts VALUES(?,?,?,?,?,?)', 'welcome', 'bd', 'teacher', 'Guia de modelagem disponível', 'O material da primeira aula já está na biblioteca. Leve suas dúvidas ao plantão desta semana.', now());
    await run('INSERT INTO notices VALUES(?,?,?,?,0,?)', id(), 'student', 'Marina publicou um guia de modelagem.', 'subject/bd/materiais', now());
  });
}
