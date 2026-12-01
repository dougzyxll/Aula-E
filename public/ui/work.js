import { app, esc, ic, tag, empty, out, action, link, date, time, title, section, course, staff, canEdit, opt, listrow, status, field, form, subjectField, api } from './base.js';
import { newBtn, taskRow } from './campus.js';
export function tasks() {
  return title('Atividades', 'Trabalhos e avaliações das suas disciplinas.', staff() ? newBtn('task', 'Criar atividade') : '') + `<div class="filters"><select id="task-filter" aria-label="Filtrar atividades"><option value="">Todas as atividades</option><option value="individual">Individuais</option><option value="grupo">Em grupo</option><option value="prova">Avaliações</option></select></div><div class="list" id="task-list">${out(app.s.tasks, taskRow)}</div>`;
}
export function task(id) {
  const s = app.s,
    t = s.tasks.find(x => x.id === id);
  if (!t) return empty('Atividade indisponível.');
  const attempts = s.attempts.filter(a => a.task === t.id),
    active = attempts.find(a => !a.finished && Date.parse(a.expires) > Date.now()),
    open = Date.parse(t.due) > Date.now();
  const qs = s.questions.filter(q => q.task === t.id),
    history = out(attempts, a => `<article class="post"><div class="inline"><b>${esc(a.student)}</b>${tag(a.finished ? a.score == null ? 'A corrigir' : a.score + '/100' : Date.parse(a.expires) > Date.now() ? 'Em andamento' : 'Expirada')}</div><small>Tentativa ${a.seq} · ${date(a.started)} às ${time(a.started)}</small>${a.body ? `<p>${esc(a.body)}</p>` : ''}${a.feedback ? `<p><b>Feedback</b> · ${esc(a.feedback)}</p>` : ''}<div class="tools">${a.file ? `<a href="/api/files/${a.file}" class="text-link">Baixar anexo</a>` : ''}${a.finished && qs.length ? action('answers', 'Ver respostas', {
      attempt: a.id
    }, 'mini') : ''}${a.finished && canEdit(t.subject) ? newBtn('grade', 'Corrigir', {
      task: id,
      attempt: a.id,
      score: a.score,
      feedback: a.feedback
    }) : ''}</div></article>`, 'Nenhuma tentativa registrada.');
  let work = '';
  if (!staff()) {
    if (active) {
      let fields = qs.map((q, i) => `<fieldset class="question"><legend>${i + 1}. ${esc(q.prompt)}</legend>${q.kind === 'discursiva' ? field('answer-' + q.id, 'Sua resposta', 'textarea') : JSON.parse(q.options).map((v, j) => `<label class="checklabel"><input required type="radio" name="answer-${q.id}" value="${j}">${esc(v)}</label>`).join('')}</fieldset>`).join('');
      if (t.kind !== 'prova') fields = field('body', 'Resposta ou descrição da entrega', 'textarea', {
        required: false
      }) + field('attachment', 'Anexo (até 8 MB)', 'file', {
        required: false
      });
      work = `<div class="info">Tentativa em andamento até ${date(active.expires)} às ${time(active.expires)}.${t.kind === 'grupo' ? `<p>Código do grupo <b class="code">${esc(active.id)}</b></p>` : ''}</div>` + (active.uid === s.user.id ? form('submit', fields, 'Enviar entrega', {
        task: id,
        attempt: active.id,
        subject: t.subject
      }) : '<p>O responsável pelo grupo enviará o trabalho. A correção aparecerá para os integrantes.</p>');
    } else if (open && attempts.length < t.tries) work = action('begin', 'Iniciar tentativa', {
      task: id
    }, 'btn primary', 'play') + (t.kind === 'grupo' ? newBtn('join-work', 'Entrar em grupo', {
      task: id
    }) : '');else work = tag(open ? 'Limite de tentativas atingido' : 'Prazo encerrado');
  }
  return link('tasks', 'Atividades', 'text-link', 'arrow-left') + title(t.title, course(t.subject).title) + `<div class="board"><div><section class="editor">${section('Orientações')}<p class="prose">${esc(t.body)}</p><div class="stack-gap">${work}</div></section><section>${section(staff() ? 'Entregas da turma' : 'Histórico de entregas')}<div class="panel">${history}</div></section></div><aside class="panel">${section('Detalhes')}<p>Entrega até <b>${date(t.due)} às ${time(t.due)}</b></p><p>${t.tries} tentativa(s) · ${t.minutes ? t.minutes + ' minutos' : 'até o prazo'}</p>${qs.length ? tag(qs.length + ' questões') : ''}</aside></div>`;
}
export function adminPage() {
  const s = app.s,
    admin = s.user.role === 'admin';
  if (!admin && !s.permissions.some(p => p.uid === s.user.id)) return empty('Acesso restrito.');
  const operations = [['user', 'Pessoa'], ['program', 'Curso'], ['class', 'Turma'], ['subject', 'Disciplina'], ['enroll', 'Matrícula'], ['permission', 'Permissões'], ['institution', 'Instituição']];
  return title('Painel administrativo', s.institution.name, admin ? action('report-csv', 'Exportar relatório', {}, 'btn', 'download') : '') + `<div class="stack-gap">${admin ? `<div class="metrics">${[[s.people.length, 'Pessoas'], [s.classes.length, 'Turmas'], [s.enrollment.length, 'Matrículas'], [s.attempts.filter(x => x.finished).length, 'Entregas']].map(([v, l]) => `<div class="metric"><b>${v}</b><small>${l}</small></div>`).join('')}</div>` : ''}<section class="panel">${section('Gestão acadêmica')}<div class="tools">${operations.filter(([k]) => admin || k === 'enroll').map(([k, l]) => newBtn(k, l)).join('')}${admin ? action('new', 'Renomear instituição', {
    name: 'rename-institution'
  }, 'btn') : ''}</div></section><section class="panel">${section('Matrículas ativas')}<div class="table-wrap"><table class="data-table"><thead><tr><th>Estudante</th><th>Disciplina</th><th>Ação</th></tr></thead><tbody>${s.enrollment.map(e => `<tr><td>${esc(e.name)}</td><td>${esc(course(e.subject).title)}</td><td>${action('withdraw', 'Remover', {
    uid: e.uid,
    subject: e.subject
  }, 'mini')}</td></tr>`).join('')}</tbody></table></div></section>${admin ? `<section class="panel">${section('Pessoas e permissões')}${out(s.people, p => `<div class="row"><b class="grow">${esc(p.name)}</b>${tag(p.locked ? 'Suspensa' : p.role)}${action('new', 'Editar', {
    name: 'edit-user',
    uid: p.id
  }, 'mini')}${p.id !== s.user.id ? action('new', p.locked ? 'Reativar' : 'Suspender', {
    name: 'lock-user',
    uid: p.id,
    locked: p.locked ? 0 : 1
  }, 'mini') : ''}${s.permissions.some(x => x.uid === p.id) ? tag('Gerencia matrículas') : ''}</div>`)}</section><section class="panel">${section('Disciplinas')}${out(s.subjects, c => `<div class="row"><span class="grow">${esc(c.title)} · ${esc(c.code)}</span>${action('new', 'Editar', {
    name: 'edit-subject',
    subject: c.id
  }, 'mini')}</div>`)}</section><section class="panel">${section('Auditoria')}${out(s.audit, a => `<div class="row"><span class="grow"><strong>${esc(a.action)}</strong><small>${esc(a.name)} · ${esc(a.target)}</small></span><small>${date(a.stamp)} ${time(a.stamp)}</small></div>`, 'Nenhuma alteração administrativa registrada.')}</section>` : ''}</div>`;
}
export function settings() {
  const s = app.s,
    u = s.user;
  return title('Configurações', 'Preferências de leitura, de aprendizagem e segurança.') + `<div class="board"><section class="editor">${section('Preferências')}${form('settings', field('theme', 'Aparência', 'select', {
    value: u.theme,
    items: [['system', 'Acompanhar o sistema'], ['light', 'Tema claro'], ['dark', 'Tema escuro']]
  }) + field('gamify', 'Conquistas e pontos pessoais', 'select', {
    value: u.gamify,
    items: [[1, 'Exibir'], [0, 'Ocultar']]
  }) + field('goal', 'Meta individual de aulas', 'number', {
    min: 1,
    max: 30,
    value: u.goal
  }), 'Salvar preferências')}</section><section class="panel">${section('Minha conta')}<b>${esc(u.name)}</b><p class="muted">${esc(u.email)}</p><div class="stack-gap">${action('new', u.mfa ? 'Desativar autenticador' : 'Ativar dois fatores', {
    name: u.mfa ? 'mfa-disable' : 'mfa-start'
  }, 'btn', 'key-round')} ${action('logout', 'Sair da conta', {}, 'btn', 'log-out')}</div></section></div>`;
}
export function notices() {
  const s = app.s;
  return title('Notificações', 'Avisos e atualizações das suas disciplinas.', s.notices.some(n => !n.seen) ? action('read-notices', 'Marcar todas como lidas', {}, 'btn', 'check-check') : '') + `<div class="list">${out(s.notices, n => listrow('bell', n.title, date(n.created) + ' às ' + time(n.created), n.target, n.seen ? '' : tag('Nova')), 'Você está em dia.')}</div>` + (staff() ? `<section class="panel stack-gap">${section('Denúncias para moderação')}${out(s.reports, r => `<article class="post"><b>${esc(r.reason)}</b><p>${esc(r.body)}</p><div class="tools">${action('moderate', 'Ocultar mensagem', {
    report: r.id,
    hide: 1
  }, 'btn')}${action('moderate', 'Manter mensagem', {
    report: r.id,
    hide: 0
  }, 'btn')}</div></article>`, 'Nenhuma denúncia pendente.')}</section>` : '');
}
export function tutorPage(id) {
  const s = app.s,
    selected = id || s.subjects[0]?.id;
  if (!selected) return title('Tutor de estudos') + empty('Você precisa ter acesso a uma disciplina.');
  const modes = ['Explicar', 'Resumir', 'Questões de estudo', 'Flashcards', 'Plano de estudo', 'Dificuldades', ...(staff() ? ['Preparar aula'] : [])];
  return title('Tutor de estudos', 'Estude com base no conteúdo publicado na disciplina.') + `<div class="board"><div class="editor">${s.services.ai ? form('tutor', subjectField(selected) + field('mode', 'O que você quer estudar?', 'select', {
    items: modes.map(x => [x, x])
  }) + field('file', 'Material PDF ou TXT', 'select', {
    items: [['', 'Usar conteúdo das aulas'], ...opt(s.materials.filter(f => f.subject === selected && ['text/plain', 'application/pdf'].includes(f.mime)))],
    required: false
  }) + field('question', 'Sua pergunta', 'textarea') + '<label class="checklabel"><input type="checkbox" name="consent" value="yes" required>Autorizo o envio desta pergunta e dos materiais selecionados ao provedor de IA.</label>', 'Consultar tutor') : '<div class="info">A instituição ainda não conectou o provedor de IA. As aulas e os materiais seguem disponíveis para estudo.</div>'}<div id="tutor-answer" class="prose" aria-live="polite"></div></div><aside class="panel">${section('Materiais da disciplina')}${out(s.materials.filter(f => f.subject === selected), f => action('preview', f.name, {
    id: f.id
  }, 'text-link'), 'Nenhum material publicado.')}</aside></div>`;
}
